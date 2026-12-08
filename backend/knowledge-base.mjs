import {
  PORTAL_PACKS,
  detectPortalFromQuery,
  detectPortalFromUrl,
  getPortalPack,
  queryPortalKnowledge,
} from "./portals/index.mjs";

export { PORTAL_PACKS, detectPortalFromQuery, detectPortalFromUrl, getPortalPack, queryPortalKnowledge };

export const OFFICIAL_KNOWLEDGE = PORTAL_PACKS.map((pack) => ({
  id: pack.portalId,
  domains: pack.officialDomains,
  serviceName: pack.portalName,
  officialUrl: pack.homepageUrl,
  helpline: pack.support.helpline,
  documents: pack.documents,
  sources: pack.sources,
  notes: pack.sources[0]?.updateStatus || "",
}));

export function findRelevantKnowledge(query = "", currentUrl = "", pageTitle = "") {
  const detected = detectPortalFromUrl(currentUrl, pageTitle);
  const pack = detected.portal || detectPortalFromQuery(query);
  if (!pack) return [];
  return [queryPortalKnowledge(pack.portalId, query)];
}
