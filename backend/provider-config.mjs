import fs from "node:fs";
import path from "node:path";

/**
 * Central Server-Side AI Provider Configuration, Usage Logging, and Rate Limiting.
 * API keys live ONLY on the backend and are never sent to browser JS or extensions.
 */

function loadEnvFile(envPath) {
  const loaded = {};
  if (!fs.existsSync(envPath)) return loaded;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key) loaded[key] = val;
  }
  return loaded;
}

let cachedRootDir = process.cwd();
let cachedFileEnv = {};

export function initProviderConfig(rootDir) {
  cachedRootDir = rootDir;
  cachedFileEnv = loadEnvFile(path.join(rootDir, ".env"));
}

export function getServerConfig(key, fallback = "") {
  return process.env[key] || cachedFileEnv[key] || fallback;
}

export function getProviderSettings() {
  const geminiApiKey = getServerConfig("GEMINI_API_KEY").trim();
  const geminiModel = getServerConfig("GEMINI_MODEL", "gemini-3.5-flash-lite").trim();
  const timeoutMs = Number(getServerConfig("GEMINI_TIMEOUT_MS", "25000")) || 25000;
  const rateLimitRpm = Number(getServerConfig("RATE_LIMIT_RPM", "30")) || 30;
  const openAiApiKey = getServerConfig("OPENAI_API_KEY").trim();
  const openAiModel = getServerConfig("OPENAI_MODEL", "gpt-4.1-mini").trim();

  return {
    primaryProvider: "gemini",
    gemini: {
      configured: Boolean(geminiApiKey),
      apiKey: geminiApiKey,
      model: geminiModel,
      timeoutMs,
      endpointBase: "https://generativelanguage.googleapis.com/v1beta",
    },
    openaiResponsesReady: {
      configured: Boolean(openAiApiKey),
      model: openAiModel,
    },
    rateLimitRpm,
  };
}

const usageStats = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  toolCallsExecuted: 0,
  promptTokens: 0,
  candidateTokens: 0,
  totalTokens: 0,
  lastSuccessAt: null,
  lastError: null,
};

export function recordUsage({ ok, promptTokens = 0, candidateTokens = 0, totalTokens = 0, toolCalls = 0, error = null }) {
  usageStats.totalRequests += 1;
  usageStats.toolCallsExecuted += toolCalls;
  if (ok) {
    usageStats.successfulRequests += 1;
    usageStats.promptTokens += Number(promptTokens) || 0;
    usageStats.candidateTokens += Number(candidateTokens) || 0;
    usageStats.totalTokens += Number(totalTokens) || 0;
    usageStats.lastSuccessAt = new Date().toISOString();
    usageStats.lastError = null;
  } else {
    usageStats.failedRequests += 1;
    usageStats.lastError = error ? String(error) : "Unknown error";
  }
}

const rateBuckets = new Map();

export function checkRateLimit(clientKey = "local") {
  const rateLimitRpm = Number(getServerConfig("RATE_LIMIT_RPM", "30")) || 30;
  const now = Date.now();
  const windowMs = 60_000;

  if (rateBuckets.size > 500) {
    for (const [key, list] of rateBuckets) {
      if (list.length === 0 || now - list[list.length - 1] >= windowMs) {
        rateBuckets.delete(key);
      }
    }
  }

  const existing = rateBuckets.get(clientKey) || [];
  let startIdx = 0;
  while (startIdx < existing.length && now - existing[startIdx] >= windowMs) {
    startIdx++;
  }
  const timestamps = startIdx > 0 ? existing.slice(startIdx) : existing;

  if (timestamps.length >= rateLimitRpm) {
    rateBuckets.set(clientKey, timestamps);
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - timestamps[0])) / 1000) };
  }
  timestamps.push(now);
  rateBuckets.set(clientKey, timestamps);
  return { allowed: true, remaining: rateLimitRpm - timestamps.length };
}

export function getPublicProviderStatus() {
  const cfg = getProviderSettings();
  return {
    primaryProvider: "gemini",
    connected: cfg.gemini.configured,
    model: cfg.gemini.model,
    status: cfg.gemini.configured
      ? usageStats.lastError
        ? "degraded"
        : "ready"
      : "missing_api_key",
    message: cfg.gemini.configured
      ? `Gemini API configured (${cfg.gemini.model})`
      : "GEMINI_API_KEY is not set in server environment or .env",
    googleCseConfigured: Boolean(getServerConfig("GOOGLE_CSE_API_KEY") && getServerConfig("GOOGLE_CSE_CX")),
    usage: { ...usageStats },
  };
}
