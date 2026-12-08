import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { searchGovernmentServices, searchOfficialSources } from "./backend/search-service.mjs";
import { proxyTargetUrl } from "./backend/proxy-service.mjs";
import { generateCopilotResponse } from "./backend/ai-service.mjs";
import { OFFICIAL_KNOWLEDGE, detectPortalFromUrl, findRelevantKnowledge } from "./backend/knowledge-base.mjs";
import {
  checkRateLimit,
  getPublicProviderStatus,
  getServerConfig,
  initProviderConfig,
} from "./backend/provider-config.mjs";
import {
  dispatchDashboardCommand,
  getExtensionStatus,
  handleDashboardStream,
  handleExtensionStream,
  recordExtensionContext,
  recordExtensionHeartbeat,
} from "./backend/extension-relay.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "MorphAI-main", "Morph");
const BRIDGE_PATH = path.join(PUBLIC_DIR, "morph-bridge.js");

initProviderConfig(__dirname);

const PORT = Number(getServerConfig("PORT", "5173")) || 5173;
const MAX_CHAT_BYTES = 512 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, statusCode, message, extra = {}) {
  sendJson(res, statusCode, { error: message, ...extra });
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Request body too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("Invalid JSON payload."));
      }
    });
    req.on("error", reject);
  });
}

function serveStaticFile(reqPath, res) {
  let cleanPath = decodeURIComponent(reqPath.split("?")[0]);
  if (cleanPath === "/") cleanPath = "/index.html";
  if (cleanPath === "/morphweb") cleanPath = "/morphweb.html";

  const resolvedPath = path.resolve(PUBLIC_DIR, "." + cleanPath);
  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(resolvedPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    fs.createReadStream(resolvedPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && reqUrl.pathname === "/api/health") {
    return sendJson(res, 200, { status: "ok", port: PORT, provider: getPublicProviderStatus() });
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/config") {
    return sendJson(res, 200, getPublicProviderStatus());
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/portal-detect") {
    const url = reqUrl.searchParams.get("url") || "";
    const title = reqUrl.searchParams.get("title") || "";
    const detected = detectPortalFromUrl(url, title);
    return sendJson(res, 200, {
      portalId: detected.portal?.portalId || null,
      portalName: detected.portal?.portalName || "Unlisted Website",
      isOfficialDomain: detected.isOfficialDomain,
      matchReason: detected.matchReason,
    });
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/knowledge") {
    const q = reqUrl.searchParams.get("q") || "";
    const url = reqUrl.searchParams.get("url") || "";
    const title = reqUrl.searchParams.get("title") || "";
    const matches = q || url || title ? findRelevantKnowledge(q, url, title) : OFFICIAL_KNOWLEDGE;
    return sendJson(res, 200, { entries: matches });
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/official-search") {
    const query = reqUrl.searchParams.get("q") || "";
    const portalId = reqUrl.searchParams.get("portalId") || "";
    const result = await searchOfficialSources({
      query,
      portalId,
      googleKey: getServerConfig("GOOGLE_CSE_API_KEY"),
      googleCx: getServerConfig("GOOGLE_CSE_CX"),
    });
    return sendJson(res, 200, result);
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/search") {
    const query = reqUrl.searchParams.get("q") || "";
    const result = await searchGovernmentServices({
      query,
      googleKey: getServerConfig("GOOGLE_CSE_API_KEY"),
      googleCx: getServerConfig("GOOGLE_CSE_CX"),
    });
    return sendJson(res, 200, result);
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/proxy") {
    const targetUrl = reqUrl.searchParams.get("url");
    if (!targetUrl) return sendError(res, 400, "Missing url query parameter.");
    return proxyTargetUrl({ targetUrl, bridgePath: BRIDGE_PATH, res });
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/chat") {
    const clientIp = req.socket.remoteAddress || "local";
    const limit = checkRateLimit(clientIp);
    if (!limit.allowed) {
      return sendError(res, 429, `Rate limit exceeded. Retry in ${limit.retryAfterSec}s.`, {
        code: "RATE_LIMIT_EXCEEDED",
        retryAfterSec: limit.retryAfterSec,
      });
    }

    let body;
    try {
      body = await readJsonBody(req, MAX_CHAT_BYTES);
    } catch (err) {
      return sendError(res, 400, err.message);
    }

    try {
      const responsePayload = await generateCopilotResponse({ body });
      return sendJson(res, 200, responsePayload);
    } catch (err) {
      return sendError(res, err.statusCode || 502, err.message, {
        code: err.code || "GEMINI_PROVIDER_ERROR",
        providerStatus: getPublicProviderStatus(),
      });
    }
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/extension/status") {
    return sendJson(res, 200, getExtensionStatus());
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/extension/dashboard-stream") {
    return handleDashboardStream(req, res);
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/extension/command-stream") {
    return handleExtensionStream(req, res);
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/extension/heartbeat") {
    try {
      await readJsonBody(req, 32 * 1024);
    } catch {
      // ignore empty body
    }
    return sendJson(res, 200, recordExtensionHeartbeat());
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/extension/context") {
    let body;
    try {
      body = await readJsonBody(req, MAX_CHAT_BYTES);
    } catch (err) {
      return sendError(res, 400, err.message);
    }
    return sendJson(res, 200, recordExtensionContext(body));
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/extension/command") {
    let body;
    try {
      body = await readJsonBody(req, 128 * 1024);
    } catch (err) {
      return sendError(res, 400, err.message);
    }
    return sendJson(res, 200, dispatchDashboardCommand(body));
  }

  if (req.method === "GET") {
    return serveStaticFile(reqUrl.pathname, res);
  }

  sendError(res, 405, "Method not allowed.");
});

server.listen(PORT, () => {
  console.log(`Morph AI server running at http://localhost:${PORT}`);
});
