import { getPortalPack, detectPortalFromQuery, PORTAL_PACKS } from "./portals/index.mjs";

const OFFICIAL_DOMAIN_PATTERNS = [
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /\.ac\.in$/i,
  /\.gov$/i,
  /\.gov\.uk$/i,
  /\.gc\.ca$/i,
  /\.gov\.au$/i,
];

export const CURATED_PORTALS = [
  ...PORTAL_PACKS.map((pack) => ({
    portalId: pack.portalId,
    title: pack.portalName,
    url: pack.homepageUrl,
    snippet: pack.services.slice(0, 3).map((s) => s.name).join(" · "),
    keywords: [pack.portalId, ...pack.workflows.flatMap((w) => w.goalKeywords)],
    category: "Supported Official Portal",
  })),
  {
    portalId: "passport-seva",
    title: "Test Portal: Passport Seva Controlled Suite",
    url: "/samples/portals/passport.html",
    snippet: "Controlled repeatable test portal for Passport Seva workflows, ambiguity resolution, and DD/MM/YYYY validation.",
    keywords: ["test", "passport", "sample"],
    category: "Controlled Test Portal",
  },
  {
    portalId: "uidai",
    title: "Test Portal: UIDAI / Aadhaar Controlled Suite",
    url: "/samples/portals/uidai.html",
    snippet: "Controlled repeatable test portal for Aadhaar update, address update, e-Aadhaar download, and error checks.",
    keywords: ["test", "uidai", "aadhaar", "sample"],
    category: "Controlled Test Portal",
  },
  {
    portalId: "digilocker",
    title: "Test Portal: DigiLocker Controlled Suite",
    url: "/samples/portals/digilocker.html",
    snippet: "Controlled repeatable test portal for DigiLocker sign-in, Issued Documents, issuers, and Drive troubleshooting.",
    keywords: ["test", "digilocker", "sample"],
    category: "Controlled Test Portal",
  },
  {
    portalId: "epfo",
    title: "Test Portal: EPFO Member & Passbook Controlled Suite",
    url: "/samples/portals/epfo.html",
    snippet: "Controlled repeatable test portal for UAN services, Passbook, KYC, claims, and claim status.",
    keywords: ["test", "epfo", "pf", "uan", "sample"],
    category: "Controlled Test Portal",
  },
  {
    portalId: "parivahan",
    title: "Test Portal: Parivahan (Sarathi & Vahan) Controlled Suite",
    url: "/samples/portals/parivahan.html",
    snippet: "Controlled repeatable test portal for Learner's Licence, Driving Licence, slots, Vahan RC, and e-Challan.",
    keywords: ["test", "parivahan", "sarathi", "vahan", "sample"],
    category: "Controlled Test Portal",
  },
];

export function classifyDomain(rawUrl, portalId = "") {
  if (!rawUrl || rawUrl.startsWith("/")) {
    return { isOfficial: false, trustTier: "test-portal", badge: "Controlled Test Portal", sourceDomain: "localhost" };
  }
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    const pack = portalId ? getPortalPack(portalId) : null;
    const matchesPack = pack ? pack.officialDomains.some((d) => host === d || host.endsWith("." + d)) : false;
    const isGovDomain = OFFICIAL_DOMAIN_PATTERNS.some((p) => p.test(host));
    const isOfficial = matchesPack || isGovDomain;
    return {
      isOfficial,
      trustTier: isOfficial ? "official" : "third-party",
      badge: isOfficial ? "✓ Official Gov Source" : "Unofficial / Third-Party",
      sourceDomain: host,
    };
  } catch {
    return { isOfficial: false, trustTier: "third-party", badge: "Unofficial Link", sourceDomain: "" };
  }
}

function looksLikeUrlOrDomain(query) {
  const trimmed = query.trim();
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/i.test(trimmed) && !trimmed.includes(" ")) {
    return "https://" + trimmed;
  }
  return null;
}

function scorePortal(portal, terms) {
  if (terms.length === 0) return 1;
  const hay = `${portal.title} ${portal.snippet} ${portal.url} ${(portal.keywords || []).join(" ")}`.toLowerCase();
  return terms.reduce((acc, term) => acc + (hay.includes(term) ? 3 : 0), 0);
}

async function fetchGoogleCse(query, apiKey, cx, portalId = "") {
  const endpoint = new URL("https://www.googleapis.com/customsearch/v1");
  endpoint.searchParams.set("key", apiKey);
  endpoint.searchParams.set("cx", cx);
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("num", "8");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(endpoint, { signal: controller.signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `Google CSE HTTP ${response.status}`);
    const items = Array.isArray(data.items) ? data.items : [];
    const checkedAt = new Date().toISOString();
    return items.map((item) => ({
      sourceTitle: item.title,
      title: item.title,
      sourceUrl: item.link,
      url: item.link,
      snippet: item.snippet || item.displayLink || "",
      checkedAt,
      ...classifyDomain(item.link, portalId),
    }));
  } finally {
    clearTimeout(timer);
  }
}

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_CACHE_MAX = 200;
const searchCache = new Map();

function getCachedSearch(key) {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > SEARCH_CACHE_TTL_MS) {
    searchCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedSearch(key, value) {
  if (searchCache.size >= SEARCH_CACHE_MAX) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { ts: Date.now(), value });
}

async function fetchDuckDuckGoScoped(query, portalId = "") {
  const endpoint = new URL("https://html.duckduckgo.com/html/");
  endpoint.searchParams.set("q", query);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!response.ok) return { ok: false, results: [] };
    const html = await response.text();
    const results = [];
    const checkedAt = new Date().toISOString();
    const linkRegex = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    const stripTags = (s) =>
      s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

    let match;
    while ((match = linkRegex.exec(html)) !== null && results.length < 8) {
      let href = match[1];
      if (href.includes("uddg=")) {
        try {
          href = new URL(href, "https://duckduckgo.com").searchParams.get("uddg") || href;
        } catch {
          // keep
        }
      }
      if (!/^https?:\/\//i.test(href)) continue;
      const title = stripTags(match[2]);
      if (!title) continue;
      const trust = classifyDomain(href, portalId);
      results.push({
        sourceTitle: title,
        title,
        sourceUrl: href,
        url: href,
        snippet: trust.isOfficial
          ? "Official government source."
          : "Unofficial / third-party website — confirm details on the official portal.",
        checkedAt,
        ...trust,
      });
    }
    return { ok: true, results };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Live official-source search tool callable by Gemini AI and /api/search.
 */
export async function searchOfficialSources({ query, portalId = "", googleKey = "", googleCx = "" }) {
  const cacheKey = `official:${portalId}:${String(query || "").trim().toLowerCase()}`;
  const cached = getCachedSearch(cacheKey);
  if (cached) return cached;

  const pack = getPortalPack(portalId) || detectPortalFromQuery(query);
  const resolvedPortalId = pack?.portalId || portalId || "";
  const primaryDomain = pack?.officialDomains?.[0] || "gov.in";
  const scopedQuery = query ? `site:${primaryDomain} ${query}` : `site:${primaryDomain}`;
  const checkedAt = new Date().toISOString();

  let liveResults = [];
  let liveSearchStatus = "unavailable";
  let sourceMethod = "portal-pack";

  if (googleKey && googleCx) {
    try {
      liveResults = await fetchGoogleCse(scopedQuery, googleKey, googleCx, resolvedPortalId);
      liveSearchStatus = "ok";
      sourceMethod = "google-cse";
    } catch {
      liveSearchStatus = "unavailable";
    }
  }

  if (liveResults.length === 0) {
    const ddg = await fetchDuckDuckGoScoped(scopedQuery, resolvedPortalId);
    if (ddg.ok && ddg.results.length > 0) {
      liveResults = ddg.results;
      liveSearchStatus = "ok";
      sourceMethod = "live-web-scoped";
    }
  }

  const officialResults = liveResults.filter((r) => r.isOfficial);
  const unofficialResults = liveResults.filter((r) => !r.isOfficial);

  // Add verified pack official URLs as fallback reference (explicitly labeled as verified pack URLs, not live-fetched)
  const packUrls = pack
    ? pack.serviceUrls.slice(0, 4).map((s) => ({
        sourceTitle: `${pack.portalName} — ${s.name}`,
        sourceUrl: s.url,
        sourceDomain: classifyDomain(s.url, pack.portalId).sourceDomain,
        isOfficial: true,
        trustTier: "official",
        badge: "✓ Official Portal URL (Pack)",
        lastVerifiedDate: pack.sources[0]?.lastVerifiedDate || checkedAt.slice(0, 10),
        liveFetched: false,
      }))
    : [];

  const payload = {
    query,
    portalId: resolvedPortalId,
    liveSearchStatus,
    sourceMethod,
    checkedAt,
    officialResults,
    unofficialResults,
    verifiedPortalUrls: packUrls,
    note:
      officialResults.length > 0
        ? `Retrieved ${officialResults.length} live official source(s) at ${checkedAt}.`
        : "Live official search returned no external snippets (offline or blocked). Rely on verified portal pack URLs and the currently open page.",
  };
  setCachedSearch(cacheKey, payload);
  return payload;
}

export async function searchGovernmentServices({ query, googleKey, googleCx }) {
  const trimmed = String(query || "").trim();
  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(trimmed || "official government services portal India")}`;

  if (!trimmed) {
    return {
      query: "",
      source: "directory",
      googleSearchUrl,
      results: CURATED_PORTALS.map((p) => ({ ...p, ...classifyDomain(p.url, p.portalId) })),
    };
  }

  const cacheKey = `gov:${trimmed.toLowerCase()}`;
  const cached = getCachedSearch(cacheKey);
  if (cached) return cached;

  const results = [];
  const directUrl = looksLikeUrlOrDomain(trimmed);
  if (directUrl) {
    const trust = classifyDomain(directUrl);
    results.push({
      title: `Open ${directUrl}`,
      url: directUrl,
      snippet: trust.isOfficial ? "Official government domain." : "Unofficial / third-party URL — verify authenticity.",
      ...trust,
    });
  }

  let source = "directory";
  let warning = null;

  if (googleKey && googleCx) {
    try {
      const cse = await fetchGoogleCse(trimmed, googleKey, googleCx);
      results.push(...cse);
      source = "google-cse";
    } catch (err) {
      warning = err.message;
    }
  }

  if (source !== "google-cse") {
    const terms = [...new Set(trimmed.toLowerCase().split(/\s+/).filter(Boolean))];
    const matched = CURATED_PORTALS
      .map((portal) => ({ portal, score: scorePortal(portal, terms) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => ({ ...entry.portal, ...classifyDomain(entry.portal.url, entry.portal.portalId) }));
    results.push(...matched);

    // Only hit external DuckDuckGo HTML scrape when no local/direct match was found
    if (results.length === 0) {
      const ddg = await fetchDuckDuckGoScoped(trimmed);
      if (ddg.ok && ddg.results.length > 0) {
        source = "web+directory";
        const seenUrls = new Set(results.map((r) => r.url));
        for (const item of ddg.results) {
          if (!seenUrls.has(item.url)) {
            seenUrls.add(item.url);
            results.push(item);
          }
        }
      }
    }
  }

  const weight = (item) => (item.isOfficial ? 0 : item.trustTier === "test-portal" ? 1 : 2);
  results.sort((a, b) => weight(a) - weight(b));

  const payload = {
    query: trimmed,
    source,
    warning,
    googleSearchUrl,
    results: results.slice(0, 12),
  };
  setCachedSearch(cacheKey, payload);
  return payload;
}
