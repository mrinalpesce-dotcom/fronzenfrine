import fs from "node:fs";
import dns from "node:dns/promises";
import net from "node:net";

const MAX_PROXY_BYTES = 8 * 1024 * 1024;
const SAFE_HOST_TTL_MS = 5 * 60 * 1000;
const ASSET_CACHE_TTL_MS = 60 * 1000;
const ASSET_CACHE_MAX = 80;
const safeHostCache = new Map();
const assetCache = new Map();

function isPrivateIp(ip) {
  if (!net.isIP(ip)) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  const normalized = ip.toLowerCase();
  return (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80") ||
    normalized.startsWith("::ffff:127.") ||
    normalized.startsWith("::ffff:10.") ||
    normalized.startsWith("::ffff:192.168.")
  );
}

export async function assertSafeExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Local or private hostnames cannot be proxied.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private IP addresses cannot be proxied.");
    return parsed;
  }

  const cachedSafe = safeHostCache.get(host);
  if (cachedSafe && Date.now() - cachedSafe < SAFE_HOST_TTL_MS) {
    return parsed;
  }

  const addresses = await dns.lookup(host, { all: true });
  if (!addresses || addresses.length === 0) {
    throw new Error("Could not resolve target hostname.");
  }
  for (const entry of addresses) {
    if (isPrivateIp(entry.address)) {
      throw new Error("Target resolves to a private or loopback IP address.");
    }
  }
  if (safeHostCache.size > 500) safeHostCache.clear();
  safeHostCache.set(host, Date.now());
  return parsed;
}

const bridgeCache = new Map();

function getBridgeScript(bridgePath) {
  try {
    const stat = fs.statSync(bridgePath);
    const cached = bridgeCache.get(bridgePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.code;
    }
    const code = fs.readFileSync(bridgePath, "utf8");
    bridgeCache.set(bridgePath, { mtimeMs: stat.mtimeMs, code });
    return code;
  } catch {
    return "";
  }
}

function toProxyUrl(rawUrl, baseUrl) {
  if (!rawUrl || /^(data:|blob:|javascript:|#|mailto:|tel:)/i.test(rawUrl.trim())) return rawUrl;
  try {
    const abs = new URL(rawUrl.trim(), baseUrl).toString();
    if (!/^https?:\/\//i.test(abs)) return rawUrl;
    return `/api/proxy?url=${encodeURIComponent(abs)}`;
  } catch {
    return rawUrl;
  }
}

function rewriteCssUrls(cssText, cssBaseUrl) {
  return cssText.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (match, quote, rawUrl) => {
    const rewritten = toProxyUrl(rawUrl, cssBaseUrl);
    if (rewritten === rawUrl) return match;
    return `url(${quote}${rewritten}${quote})`;
  });
}

function buildHeadProxyShim(finalUrl) {
  return `<script>
(function(){
  var BASE = ${JSON.stringify(finalUrl)};
  var ORIGIN = window.location.origin;
  function rewrite(u) {
    try {
      if (typeof u !== "string" || !u || /^(data:|blob:|javascript:)/i.test(u)) return u;
      var abs = new URL(u, BASE).toString();
      if (!/^https?:\\/\\//i.test(abs) || abs.indexOf(ORIGIN) === 0) return u;
      return ORIGIN + "/api/proxy?url=" + encodeURIComponent(abs);
    } catch (e) { return u; }
  }
  if (window.fetch) {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      var method = (init && init.method) || (input && input.method) || "GET";
      if (String(method).toUpperCase() === "GET") {
        if (typeof input === "string") input = rewrite(input);
        else if (input instanceof Request) {
          var rw = rewrite(input.url);
          if (rw !== input.url) input = new Request(rw, input);
        }
      }
      return origFetch(input, init);
    };
  }
  var origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    if (String(method || "GET").toUpperCase() === "GET" && typeof url === "string") {
      arguments[1] = rewrite(url);
    }
    return origOpen.apply(this, arguments);
  };
})();
</script>`;
}

function transformProxiedHtml(html, finalUrl, bridgePath) {
  let output = html
    .replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, "")
    .replace(/<meta[^>]+http-equiv=["']?X-Frame-Options["']?[^>]*>/gi, "");

  // Route external stylesheet links (regardless of attribute order) through /api/proxy so @font-face fonts load same-origin
  output = output.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/\brel=["']?stylesheet\b/i.test(tag)) return tag;
    return tag.replace(/\bhref=(["'])([^"']+)\1/i, (_m, quote, href) => {
      return `href=${quote}${toProxyUrl(href, finalUrl)}${quote}`;
    });
  });

  const safeBase = finalUrl.replace(/"/g, "&quot;");
  const baseAndShim = `<base href="${safeBase}">${buildHeadProxyShim(finalUrl)}`;
  if (/<head[^>]*>/i.test(output)) {
    output = output.replace(/<head([^>]*)>/i, `<head$1>${baseAndShim}`);
  } else {
    output = `<head>${baseAndShim}</head>` + output;
  }

  const bridgeCode = getBridgeScript(bridgePath);
  const injection = `<script>window.__morphOriginalUrl=${JSON.stringify(finalUrl)};</script><script>${bridgeCode}</script>`;
  if (/<\/body>/i.test(output)) {
    output = output.replace(/<\/body>/i, `${injection}</body>`);
  } else {
    output += injection;
  }
  return output;
}

async function fetchWithValidatedRedirects(initialUrl, maxRedirects = 5) {
  let currentUrl = initialUrl;
  for (let i = 0; i <= maxRedirects; i++) {
    const parsed = await assertSafeExternalUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let response;
    try {
      response = await fetch(parsed.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
      currentUrl = new URL(response.headers.get("location"), parsed).toString();
      continue;
    }
    return { response, finalUrl: parsed.toString() };
  }
  throw new Error("Too many redirects while loading target URL.");
}

async function readResponseWithLimit(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Target page exceeded size limit.");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

function buildExtensionFallbackHtml(targetUrl, reason) {
  const safeUrl = String(targetUrl || "").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safeMsg = String(reason || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Open in Browser Tab with MorphWeb Extension</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f8fafc; color: #1e293b; padding: 40px 24px; max-width: 680px; margin: 0 auto; line-height: 1.6; }
    .card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 16px; padding: 28px; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06); }
    .badge { display: inline-block; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: bold; margin-bottom: 12px; }
    h1 { font-family: Georgia, serif; color: #0f172a; font-size: 24px; margin: 0 0 10px; }
    code { display: block; background: #f1f5f9; padding: 10px 12px; border-radius: 8px; margin: 12px 0; word-break: break-all; font-size: 12px; color: #0f172a; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
    .btn { display: inline-block; background: #2563eb; color: #fff; padding: 10px 18px; border-radius: 10px; text-decoration: none; font-size: 13px; font-weight: bold; }
    .btn-sec { display: inline-block; background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; padding: 10px 16px; border-radius: 10px; text-decoration: none; font-size: 13px; font-weight: bold; }
    .note { margin-top: 16px; padding: 12px 14px; background: #f8fafc; border-left: 3px solid #2563eb; font-size: 12.5px; color: #475569; border-radius: 0 8px 8px 0; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">SECURITY-RESPECTING EXTENSION MODE</span>
    <h1>This portal restricts embedded previews</h1>
    <p>Many official government portals protect sessions with anti-framing, CAPTCHA, or strict TLS rules. MorphWeb never bypasses portal security restrictions.</p>
    <code>${safeUrl}</code>
    <p><strong>Details:</strong> ${safeMsg}</p>
    <div class="actions">
      <a class="btn" href="${safeUrl}" target="_blank" rel="noopener noreferrer">Open Official Portal in Chrome Tab ↗</a>
      <a class="btn-sec" href="/samples/passport-portal/index.html">Try Multi-Page Test Portal</a>
    </div>
    <div class="note">
      <strong>Tip:</strong> Load the included <code>extension/</code> folder in Chrome (<code>chrome://extensions</code> → Developer mode → Load unpacked) to use MorphWeb's live blue arrow highlights and AI side panel directly on any live government tab.
    </div>
  </div>
  <script>
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: "morphweb:frame-blocked",
        url: ${JSON.stringify(targetUrl || "")},
        reason: ${JSON.stringify(reason || "")}
      }, "*");
    }
  </script>
</body>
</html>`;
}

export async function proxyTargetUrl({ targetUrl, bridgePath, res }) {
  try {
    const cachedAsset = assetCache.get(targetUrl);
    if (cachedAsset && Date.now() - cachedAsset.ts < ASSET_CACHE_TTL_MS) {
      res.writeHead(cachedAsset.status, {
        "Content-Type": cachedAsset.contentType,
        "Cache-Control": "public, max-age=300",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(cachedAsset.buffer);
      return;
    }

    const { response, finalUrl } = await fetchWithValidatedRedirects(targetUrl);
    const contentType = response.headers.get("content-type") || "text/html; charset=utf-8";
    const buffer = await readResponseWithLimit(response, MAX_PROXY_BYTES);

    if (response.status === 401 || response.status === 403) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(buildExtensionFallbackHtml(finalUrl, `Portal returned HTTP ${response.status} (access restricted for proxy requests).`));
      return;
    }

    const lowerCt = contentType.toLowerCase();
    if (lowerCt.includes("text/html")) {
      const htmlText = buffer.toString("utf8");
      if (/cf-turnstile|g-recaptcha|hcaptcha|verify you are human/i.test(htmlText)) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(buildExtensionFallbackHtml(finalUrl, "Portal requires human verification / CAPTCHA. Complete it directly in your browser tab."));
        return;
      }
      const transformed = transformProxiedHtml(htmlText, finalUrl, bridgePath);
      res.writeHead(response.status, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(transformed);
      return;
    }

    let outBuffer = buffer;
    if (lowerCt.includes("text/css")) {
      outBuffer = Buffer.from(rewriteCssUrls(buffer.toString("utf8"), finalUrl), "utf8");
    }

    if (response.status === 200 && outBuffer.length <= 512 * 1024) {
      if (assetCache.size >= ASSET_CACHE_MAX) {
        const oldest = assetCache.keys().next().value;
        if (oldest !== undefined) assetCache.delete(oldest);
      }
      assetCache.set(targetUrl, {
        ts: Date.now(),
        status: response.status,
        contentType,
        buffer: outBuffer,
      });
    }

    res.writeHead(response.status, {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    });
    res.end(outBuffer);
  } catch (err) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(buildExtensionFallbackHtml(targetUrl, err.message));
  }
}
