import { passportSevaPack } from "./passport-seva.mjs";
import { uidaiPack } from "./uidai.mjs";
import { digiLockerPack } from "./digilocker.mjs";
import { epfoPack } from "./epfo.mjs";
import { parivahanPack } from "./parivahan.mjs";

export const PORTAL_PACKS = [
  passportSevaPack,
  uidaiPack,
  digiLockerPack,
  epfoPack,
  parivahanPack,
];

const PACK_BY_ID = new Map(PORTAL_PACKS.map((p) => [p.portalId, p]));
const WORKFLOW_HAY_MAP = new WeakMap();
const ERROR_HAY_MAP = new WeakMap();

for (const pack of PORTAL_PACKS) {
  for (const wf of pack.workflows) {
    WORKFLOW_HAY_MAP.set(
      wf,
      `${wf.title} ${wf.goalKeywords.join(" ")} ${wf.steps.map((s) => `${s.title} ${s.instruction}`).join(" ")}`.toLowerCase()
    );
  }
  for (const err of pack.commonErrors) {
    ERROR_HAY_MAP.set(err, `${err.errorPattern} ${err.cause} ${err.solution}`.toLowerCase());
  }
}

export function getPortalPack(portalId) {
  return PACK_BY_ID.get(portalId) || null;
}

export function detectPortalFromUrl(rawUrl = "", pageTitle = "") {
  const u = String(rawUrl || "").toLowerCase();
  const t = String(pageTitle || "").toLowerCase();

  // Check official domains first
  for (const pack of PORTAL_PACKS) {
    if (pack.officialDomains.some((dom) => u.includes(dom))) {
      return { portal: pack, isOfficialDomain: true, matchReason: "official-domain" };
    }
  }

  // Check controlled local test portals (/samples/portals/<id>.html or /samples/passport-portal/)
  if (u.includes("/samples/portals/passport") || u.includes("/samples/passport")) {
    return { portal: passportSevaPack, isOfficialDomain: false, matchReason: "test-portal" };
  }
  if (u.includes("/samples/portals/uidai") || t.includes("uidai") || t.includes("aadhaar")) {
    return { portal: uidaiPack, isOfficialDomain: false, matchReason: "test-portal-or-title" };
  }
  if (u.includes("/samples/portals/digilocker") || t.includes("digilocker")) {
    return { portal: digiLockerPack, isOfficialDomain: false, matchReason: "test-portal-or-title" };
  }
  if (u.includes("/samples/portals/epfo") || t.includes("epfo") || t.includes("provident fund")) {
    return { portal: epfoPack, isOfficialDomain: false, matchReason: "test-portal-or-title" };
  }
  if (u.includes("/samples/portals/parivahan") || t.includes("parivahan") || t.includes("sarathi") || t.includes("vahan")) {
    return { portal: parivahanPack, isOfficialDomain: false, matchReason: "test-portal-or-title" };
  }

  return { portal: null, isOfficialDomain: false, matchReason: "unlisted" };
}

export function detectPortalFromQuery(query = "") {
  const q = String(query || "").toLowerCase();
  if (/passport|psk|tatkaal|re-issue/.test(q)) return passportSevaPack;
  if (/aadhaar|uidai|e-aadhaar|seva kendra/.test(q)) return uidaiPack;
  if (/digilocker|issued document|issuer/.test(q)) return digiLockerPack;
  if (/epfo|pf |uan|passbook|provident/.test(q)) return epfoPack;
  if (/parivahan|sarathi|vahan|driving|learner|challan|\brc\b/.test(q)) return parivahanPack;
  return null;
}

export function queryPortalKnowledge(portalId, topic = "") {
  const pack = getPortalPack(portalId) || detectPortalFromQuery(topic);
  if (!pack) return null;

  const q = String(topic || "").toLowerCase();
  const terms = [...new Set(q.split(/\s+/).filter((w) => w.length >= 2))];

  const scoredWorkflows = pack.workflows
    .map((wf) => {
      const hay = WORKFLOW_HAY_MAP.get(wf) || "";
      let score = 0;
      for (const t of terms) {
        if (hay.includes(t)) score += 2;
      }
      return { wf, score };
    })
    .sort((a, b) => b.score - a.score);

  const relevantWorkflows =
    scoredWorkflows[0]?.score > 0
      ? scoredWorkflows.filter((w) => w.score > 0).slice(0, 2).map((w) => w.wf)
      : pack.workflows.slice(0, 2);

  const relevantErrors = pack.commonErrors.filter((err) => {
    const hay = ERROR_HAY_MAP.get(err) || "";
    return terms.some((t) => hay.includes(t));
  });

  return {
    portalId: pack.portalId,
    portalName: pack.portalName,
    officialDomains: pack.officialDomains,
    homepageUrl: pack.homepageUrl,
    serviceUrls: pack.serviceUrls,
    navigationMenus: pack.navigationMenus,
    relevantWorkflows,
    formFields: pack.formFields,
    documents: pack.documents,
    validationRules: pack.validationRules,
    commonErrors: relevantErrors.length > 0 ? relevantErrors : pack.commonErrors,
    commonProblems: pack.commonProblems,
    support: pack.support,
    sources: pack.sources,
  };
}
