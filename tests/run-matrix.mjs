import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { detectPortalFromUrl, queryPortalKnowledge, PORTAL_PACKS } from "../backend/portals/index.mjs";
import { redactSensitiveText } from "../backend/ai-service.mjs";
import { classifyPortalError, validateActionPlan } from "../backend/action-engine.mjs";
import { searchOfficialSources } from "../backend/search-service.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const TEST_PORT = 5299;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

const results = [];

function record(id, portal, scenario, expected, actual, passed) {
  results.push({ id, portal, scenario, expected, actual, status: passed ? "PASS" : "FAIL" });
}

async function runTests() {
  const serverProc = spawn(process.execPath, ["server.mjs"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Server startup timeout")), 6000);
    serverProc.stdout.on("data", (chunk) => {
      if (chunk.toString().includes(String(TEST_PORT))) {
        clearTimeout(timer);
        resolve();
      }
    });
    serverProc.stderr.on("data", (chunk) => {
      console.error("[server stderr]", chunk.toString());
    });
  });

  try {
    // 1. Verify all 5 Portal Intelligence Packs & >= 5 workflows each (Scenarios 1-25)
    const portalScenarios = [
      // Passport Seva (5 scenarios)
      { id: "PS-01", portalId: "passport-seva", url: "https://www.passportindia.gov.in/", testPage: "/samples/portals/passport.html", q: "fresh passport", err: null },
      { id: "PS-02", portalId: "passport-seva", url: "https://portal2.passportindia.gov.in/AppOnlineProject/user/UserLogin", testPage: "/samples/portals/passport.html", q: "renewal reissue", err: null },
      { id: "PS-03", portalId: "passport-seva", url: "https://www.passportindia.gov.in/AppOnlineProject/fee/feeInput", testPage: "/samples/portals/passport.html", q: "appointment slot psk", err: null },
      { id: "PS-04", portalId: "passport-seva", url: "https://www.passportindia.gov.in/AppOnlineProject/docAdvisor/attachmentAdvisorInp", testPage: "/samples/portals/passport.html", q: "document checklist", err: null },
      { id: "PS-05", portalId: "passport-seva", url: "https://portal2.passportindia.gov.in/AppOnlineProject/user/RegistrationBaseAction", testPage: "/samples/portals/passport.html", q: "validation error date", err: "Invalid date format. Expected DD/MM/YYYY." },

      // UIDAI / Aadhaar (5 scenarios)
      { id: "UID-01", portalId: "uidai", url: "https://uidai.gov.in/", testPage: "/samples/portals/uidai.html", q: "update aadhaar", err: null },
      { id: "UID-02", portalId: "uidai", url: "https://myaadhaar.uidai.gov.in/", testPage: "/samples/portals/uidai.html", q: "address update poa", err: null },
      { id: "UID-03", portalId: "uidai", url: "https://myaadhaar.uidai.gov.in/genrateDownloadAadhaar", testPage: "/samples/portals/uidai.html", q: "download appointment", err: null },
      { id: "UID-04", portalId: "uidai", url: "https://appointments.uidai.gov.in/", testPage: "/samples/portals/uidai.html", q: "status check srn", err: null },
      { id: "UID-05", portalId: "uidai", url: "https://myaadhaar.uidai.gov.in/", testPage: "/samples/portals/uidai.html", q: "error mobile otp", err: "Please enter your EID / SRN / URN." },

      // DigiLocker (5 scenarios)
      { id: "DL-01", portalId: "digilocker", url: "https://accounts.digilocker.gov.in/signin/smart_v2", testPage: "/samples/portals/digilocker.html", q: "sign in register", err: null },
      { id: "DL-02", portalId: "digilocker", url: "https://www.digilocker.gov.in/", testPage: "/samples/portals/digilocker.html", q: "issued documents download", err: null },
      { id: "DL-03", portalId: "digilocker", url: "https://www.digilocker.gov.in/web/dashboard/issuers", testPage: "/samples/portals/digilocker.html", q: "search issuer category", err: null },
      { id: "DL-04", portalId: "digilocker", url: "https://www.digilocker.gov.in/", testPage: "/samples/portals/digilocker.html", q: "fetch document consent", err: null },
      { id: "DL-05", portalId: "digilocker", url: "https://www.digilocker.gov.in/web/faq", testPage: "/samples/portals/digilocker.html", q: "no record visibility error", err: "No record found. Please enter exact registration or roll number." },

      // EPFO (5 scenarios)
      { id: "EPF-01", portalId: "epfo", url: "https://www.epfindia.gov.in/", testPage: "/samples/portals/epfo.html", q: "uan activate", err: null },
      { id: "EPF-02", portalId: "epfo", url: "https://passbook.epfindia.gov.in/MemberPassBook/login", testPage: "/samples/portals/epfo.html", q: "passbook balance", err: null },
      { id: "EPF-03", portalId: "epfo", url: "https://unifiedportal-mem.epfindia.gov.in/memberinterface/", testPage: "/samples/portals/epfo.html", q: "kyc bank pan aadhaar", err: null },
      { id: "EPF-04", portalId: "epfo", url: "https://unifiedportal-mem.epfindia.gov.in/memberinterface/", testPage: "/samples/portals/epfo.html", q: "claim withdrawal form 31", err: null },
      { id: "EPF-05", portalId: "epfo", url: "https://passbook.epfindia.gov.in/MemberPassBook/login", testPage: "/samples/portals/epfo.html", q: "claim status error", err: "HTTP 503 Service Unavailable: Passbook portal busy, please try again later." },

      // Parivahan (5 scenarios)
      { id: "PAR-01", portalId: "parivahan", url: "https://parivahan.gov.in/parivahan/", testPage: "/samples/portals/parivahan.html", q: "learner licence ll", err: null },
      { id: "PAR-02", portalId: "parivahan", url: "https://sarathi.parivahan.gov.in/", testPage: "/samples/portals/parivahan.html", q: "driving licence dl", err: null },
      { id: "PAR-03", portalId: "parivahan", url: "https://sarathi.parivahan.gov.in/", testPage: "/samples/portals/parivahan.html", q: "appointment slot booking", err: null },
      { id: "PAR-04", portalId: "parivahan", url: "https://vahan.parivahan.gov.in/", testPage: "/samples/portals/parivahan.html", q: "vehicle rc vahan", err: null },
      { id: "PAR-05", portalId: "parivahan", url: "https://echallan.parivahan.gov.in/", testPage: "/samples/portals/parivahan.html", q: "challan application status", err: "Please enter your Application Number." },
    ];

    for (const sc of portalScenarios) {
      const det = await fetch(`${BASE_URL}/api/portal-detect?url=${encodeURIComponent(sc.url)}`).then((r) => r.json());
      const kb = queryPortalKnowledge(sc.portalId, sc.q);
      const pageRes = await fetch(`${BASE_URL}${sc.testPage}`);
      const pageHtml = await pageRes.text();
      const hasBridge = pageRes.status === 200 && pageHtml.includes("morph-bridge.js");
      const wfMatched = kb && kb.relevantWorkflows.length > 0;
      const errClassified = sc.err ? classifyPortalError(sc.err) : null;
      const errOk = !sc.err || (errClassified && Boolean(errClassified.category) && Boolean(errClassified.recoveryHint));

      const passed =
        det.portalId === sc.portalId &&
        det.isOfficialDomain === true &&
        wfMatched &&
        hasBridge &&
        errOk;

      record(
        sc.id,
        sc.portalId,
        sc.q,
        `Detect ${sc.portalId}, match workflow, serve test portal + bridge`,
        `portal=${det.portalId}, wf=${kb?.relevantWorkflows?.[0]?.id || "none"}, page=${pageRes.status}${errClassified ? `, err=${errClassified.category}` : ""}`,
        passed
      );
    }

    // 26. Verify all 5 packs have >= 5 workflows & official source citations
    const packsOk = PORTAL_PACKS.every((p) => p.workflows.length >= 5 && p.sources.length >= 1 && p.officialDomains.length >= 1);
    record("SYS-26", "all", "5 portal packs >= 5 workflows + citations", "5 packs x >=5 workflows", `packs=${PORTAL_PACKS.length}, minWorkflows=${Math.min(...PORTAL_PACKS.map((p) => p.workflows.length))}`, packsOk);

    // 27. Verify PII Redaction strips Aadhaar, PAN, Email, Phone, DOB, OTP/Password, Ref numbers
    const samplePii = "Aadhaar 1234 5678 9012 PAN ABCDE1234F Email user@example.com Phone +91 9876543210 DOB 15/08/1998 OTP=442190 ARN:ARN123456789";
    const redacted = redactSensitiveText(samplePii);
    const piiClean =
      !redacted.includes("1234 5678 9012") &&
      !redacted.includes("ABCDE1234F") &&
      !redacted.includes("user@example.com") &&
      !redacted.includes("9876543210") &&
      !redacted.includes("15/08/1998") &&
      !redacted.includes("442190") &&
      !redacted.includes("ARN123456789");
    record("SYS-27", "security", "PII redaction before AI call", "All PII tokens redacted", redacted, piiClean);

    // 28. Verify Action Engine rejects unsafe actions / arbitrary scripts & selectors
    const filteredActions = validateActionPlan(
      [
        { type: "EXEC_JS", script: "alert(1)" },
        { type: "SHOW_ARROW", target: { elementId: "morph-el-1", accessibleName: "Register" }, label: "Start", rawSelector: "body > div" },
      ],
      { sections: [{ id: "morph-sec-1" }], buttons: [{ id: "morph-el-1" }], forms: [] }
    );
    const actionSecOk = filteredActions.length === 1 && filteredActions[0].type === "SHOW_ARROW" && !filteredActions[0].rawSelector;
    record("SYS-28", "security", "Action engine allowlist & selector stripping", "Reject EXEC_JS, keep SHOW_ARROW without rawSelector", JSON.stringify(filteredActions), actionSecOk);

    // 29. Verify honest Gemini status (200 live Gemini if configured, else 503 GEMINI_API_KEY_MISSING — no silent fake AI)
    const cfgCheck = await fetch(`${BASE_URL}/api/config`).then((r) => r.json());
    const chatNoKeyRes = await fetch(`${BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: "Where do I apply?" }],
        pageContext: {
          url: "https://www.passportindia.gov.in/",
          title: "Passport Seva",
          sections: [{ id: "morph-sec-1", heading: "Fresh Passport", textPreview: "Apply online." }],
          buttons: [{ id: "morph-el-1", sectionId: "morph-sec-1", label: "New User Registration", kind: "link" }],
        },
      }),
    });
    const chatNoKeyBody = await chatNoKeyRes.json();
    const honestErrOk = cfgCheck.connected
      ? chatNoKeyRes.status === 200 && chatNoKeyBody.provider === "gemini" && chatNoKeyBody.demoMode === false
      : chatNoKeyRes.status === 503 && chatNoKeyBody.code === "GEMINI_API_KEY_MISSING";
    record("SYS-29", "gemini", "Honest provider status (live Gemini vs explicit error)", cfgCheck.connected ? "200 Live Gemini (demoMode=false)" : "503 GEMINI_API_KEY_MISSING", `status=${chatNoKeyRes.status}, provider=${chatNoKeyBody.provider || chatNoKeyBody.code}`, honestErrOk);

    // 30. Verify Extension relay connect -> context -> command -> disconnect check
    await fetch(`${BASE_URL}/api/extension/heartbeat`, { method: "POST", body: "{}" });
    await fetch(`${BASE_URL}/api/extension/context`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tabId: 42, context: { url: "https://uidai.gov.in/", title: "UIDAI", sections: [{ id: "morph-sec-1", heading: "My Aadhaar", textPreview: "Update" }] } }),
    });
    const st = await fetch(`${BASE_URL}/api/extension/status`).then((r) => r.json());
    const cmd = await fetch(`${BASE_URL}/api/extension/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "EXECUTE_ACTIONS", actions: [{ type: "SHOW_ARROW", target: { sectionId: "morph-sec-1" }, label: "Click here" }] }),
    }).then((r) => r.json());
    record("SYS-30", "extension", "Extension relay heartbeat, context & command", "connected=true, activeTab=uidai, cmd.ok=true", `connected=${st.connected}, url=${st.activeTab?.url}, cmdOk=${cmd.ok}`, st.connected === true && st.activeTab?.url === "https://uidai.gov.in/" && cmd.ok === true);

    // 31. Verify Official-Source Search service across official portals
    const offSearch = await searchOfficialSources({ query: "document advisor", portalId: "passport-seva" });
    const searchOk = offSearch.portalId === "passport-seva" && offSearch.verifiedPortalUrls.every((u) => u.isOfficial === true);
    record("SYS-31", "search", "Official-source search scoping & domain verification", "portalId=passport-seva, official URLs verified", `method=${offSearch.sourceMethod}, status=${offSearch.liveSearchStatus}, officialCount=${offSearch.officialResults.length}, packUrls=${offSearch.verifiedPortalUrls.length}`, searchOk);

    const passedCount = results.filter((r) => r.status === "PASS").length;
    const failedCount = results.length - passedCount;
    console.log(JSON.stringify({ total: results.length, passed: passedCount, failed: failedCount, results }, null, 2));

    if (failedCount > 0) process.exitCode = 1;
  } finally {
    serverProc.kill("SIGTERM");
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
