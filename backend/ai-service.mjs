import { detectPortalFromQuery, detectPortalFromUrl, queryPortalKnowledge } from "./portals/index.mjs";
import { searchOfficialSources } from "./search-service.mjs";
import {
  buildContextIndex,
  buildGuidanceActionSequence,
  sanitizeTarget,
  validateActionPlan,
} from "./action-engine.mjs";
import { getProviderSettings, getServerConfig, recordUsage } from "./provider-config.mjs";

/**
 * Redacts sensitive personal identifiers before any page context or user text reaches Gemini:
 * - Aadhaar-like 12-digit numbers, PAN numbers, emails, phone numbers
 * - Dates of birth (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD)
 * - Passwords, OTPs, cookies, bearer tokens, application reference numbers (ARN/EID/SRN/URN/UAN)
 */
export function redactSensitiveText(text) {
  return String(text || "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED-EMAIL]")
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED-ID]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[REDACTED-PAN]")
    .replace(/\b(?:\d{2}[/-]\d{2}[/-]\d{4}|\d{4}[/-]\d{2}[/-]\d{2})\b/g, "[REDACTED-DATE]")
    .replace(/\b(?:otp|pin|password|cvv|token|cookie|authorization|bearer)[\s:=]*\S+/gi, "[REDACTED-SECRET]")
    .replace(/\b(?:arn|srn|urn|eid|uan|file\s*no|appl\s*no)[\s:#-]*[A-Z0-9/-]{6,}/gi, "[REDACTED-REF]")
    .replace(/\b(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g, (match) =>
      match.replace(/\d/g, "").length <= 4 && match.replace(/\D/g, "").length >= 8 ? "[REDACTED-NUM]" : match
    );
}

function sanitizeElementRef(el, redact) {
  if (!el || typeof el !== "object") return null;
  return {
    id: String(el.id || ""),
    sectionId: String(el.sectionId || ""),
    tag: String(el.tag || ""),
    role: String(el.role || "any"),
    label: redact(el.label || ""),
    text: redact(el.text || ""),
  };
}

export function sanitizePageContext(rawContext = {}, privacyRedaction = true) {
  const redact = (v) => (privacyRedaction ? redactSensitiveText(v) : String(v || ""));
  const headings = Array.isArray(rawContext.headings)
    ? rawContext.headings.slice(0, 20).map((h) => redact(h))
    : [];

  const sections = Array.isArray(rawContext.sections)
    ? rawContext.sections.slice(0, 25).map((s) => ({
        id: String(s.id || ""),
        tag: String(s.tag || ""),
        heading: redact(s.heading),
        textPreview: redact(s.textPreview),
      }))
    : [];

  const forms = Array.isArray(rawContext.forms)
    ? rawContext.forms.slice(0, 35).map((f) => ({
        id: String(f.id || ""),
        sectionId: String(f.sectionId || ""),
        label: redact(f.label),
        altLabels: Array.isArray(f.altLabels) ? f.altLabels.map((a) => redact(a)) : [],
        type: String(f.type || "text"),
        required: Boolean(f.required),
        placeholder: redact(f.placeholder),
        validationMessage: redact(f.validationMessage),
      }))
    : [];

  const buttons = Array.isArray(rawContext.buttons)
    ? rawContext.buttons.slice(0, 35).map((b) => ({
        id: String(b.id || ""),
        sectionId: String(b.sectionId || ""),
        label: redact(b.label),
        kind: String(b.kind || "button"),
        href: String(b.href || ""),
      }))
    : [];

  const visibleErrors = Array.isArray(rawContext.visibleErrors)
    ? rawContext.visibleErrors.slice(0, 10).map((e) => ({
        sectionId: String(e.sectionId || ""),
        elementId: String(e.elementId || ""),
        text: redact(e.text),
      }))
    : [];

  return {
    url: String(rawContext.url || ""),
    title: redact(rawContext.title || "Untitled Page"),
    headings,
    sections,
    forms,
    buttons,
    visibleErrors,
    selectedElement: sanitizeElementRef(rawContext.selectedElement, redact),
    focusedElement: sanitizeElementRef(rawContext.focusedElement, redact),
  };
}

const LIVE_INFO_QUERY_RE = /\b(fee|fees|cost|charge|charges|deadline|last\s*date|notification|circular|latest|current|202\d|update|updated|rule|rules|eligib|validity)\b/i;

function compactPortalKnowledge(kb) {
  if (!kb) return null;
  return {
    portalId: kb.portalId,
    portalName: kb.portalName,
    homepageUrl: kb.homepageUrl,
    serviceUrls: (kb.serviceUrls || []).slice(0, 5),
    navigationMenus: (kb.navigationMenus || []).slice(0, 6),
    relevantWorkflows: kb.relevantWorkflows || [],
    formFields: (kb.formFields || []).slice(0, 12),
    documents: (kb.documents || []).slice(0, 8),
    validationRules: (kb.validationRules || []).slice(0, 8),
    commonErrors: (kb.commonErrors || []).slice(0, 6),
    support: kb.support || null,
  };
}

async function callGeminiSingleShot({ apiKey, model, timeoutMs, systemInstruction, contents }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error?.message || `Gemini HTTP ${res.status}`;
      const err = new Error(msg);
      err.statusCode = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function parseFinalAssistantPayload(rawText, ctx, toolEmittedActions) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  let parsed = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        parsed = null;
      }
    }
  }

  if (parsed && typeof parsed === "object") {
    const ctxIndex = buildContextIndex(ctx);
    const actionsFromJson = validateActionPlan(parsed.actions, ctxIndex);
    const actions = toolEmittedActions.length > 0 ? toolEmittedActions : actionsFromJson;
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps.slice(0, 8).map((st, idx) => {
          const target = sanitizeTarget(
            {
              elementId: st.elementId || st.target?.elementId || "",
              sectionId: st.sectionId || st.target?.sectionId || "",
              accessibleName: st.target?.accessibleName || st.title || "",
              labelHint: st.target?.labelHint || st.title || "",
              role: st.target?.role || "any",
            },
            ctxIndex
          );
          const stActions = validateActionPlan(st.actions, ctxIndex);
          return {
            stepNumber: idx + 1,
            title: String(st.title || `Step ${idx + 1}`),
            detail: String(st.detail || ""),
            actionHint: String(st.actionHint || `Step ${idx + 1}`),
            requiredItems: Array.isArray(st.requiredItems) ? st.requiredItems.map(String).filter(Boolean).slice(0, 5) : [],
            sectionId: target.sectionId,
            elementId: target.elementId,
            target,
            actions:
              stActions.length > 0
                ? stActions
                : buildGuidanceActionSequence({ target, label: `Step ${idx + 1}`, tooltip: st.actionHint || st.title }),
          };
        })
      : [];

    return {
      answer: String(parsed.answer || parsed.message || rawText),
      taskName: parsed.taskName ? String(parsed.taskName) : "",
      errorCategory: parsed.errorCategory ? String(parsed.errorCategory) : "",
      actions,
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist.map(String).filter(Boolean).slice(0, 10) : [],
      steps,
      citations: Array.isArray(parsed.citations) ? parsed.citations.slice(0, 5) : [],
      sourceUrl: parsed.sourceUrl ? String(parsed.sourceUrl) : "",
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions) ? parsed.suggestedQuestions.slice(0, 3) : [],
    };
  }

  return {
    answer: String(rawText || ""),
    taskName: "",
    errorCategory: "",
    actions: toolEmittedActions,
    checklist: [],
    steps: [],
    citations: [],
    sourceUrl: "",
    suggestedQuestions: [],
  };
}

export async function generateCopilotResponse({ body }) {
  const providerCfg = getProviderSettings();
  const { apiKey, model, timeoutMs } = providerCfg.gemini;

  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is missing on the server. Add GEMINI_API_KEY in .env or environment variables to enable the AI assistant.");
    err.statusCode = 503;
    err.code = "GEMINI_API_KEY_MISSING";
    recordUsage({ ok: false, error: err.message });
    throw err;
  }

  const privacyRedaction = body.privacyRedaction !== false;
  const ctx = sanitizePageContext(body.pageContext, privacyRedaction);
  const taskMemory = body.taskMemory || {};
  const mode = typeof body.mode === "string" ? body.mode : "explain";
  const targetLanguage = typeof body.targetLanguage === "string" ? body.targetLanguage : "English";

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages = rawMessages.map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: privacyRedaction ? redactSensitiveText(m.content) : String(m.content || ""),
  }));
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";

  const detected = detectPortalFromUrl(ctx.url, ctx.title);
  const portalPack = detected.portal || detectPortalFromQuery(lastUserMsg);
  const portalKnowledge = portalPack ? queryPortalKnowledge(portalPack.portalId, lastUserMsg) : null;

  const googleKey = getServerConfig("GOOGLE_CSE_API_KEY");
  const googleCx = getServerConfig("GOOGLE_CSE_CX");

  const collectedCitations = [];
  const usedTools = ["pregrounded-context"];
  if (portalKnowledge?.sources) {
    collectedCitations.push(...portalKnowledge.sources);
    usedTools.push("portal-knowledge");
  }

  let liveSearchData = null;
  if (LIVE_INFO_QUERY_RE.test(lastUserMsg)) {
    liveSearchData = await searchOfficialSources({
      query: lastUserMsg,
      portalId: portalPack?.portalId || "",
      googleKey,
      googleCx,
    });
    usedTools.push("search_official_sources");
    if (liveSearchData.officialResults?.length) {
      collectedCitations.push(...liveSearchData.officialResults.slice(0, 3));
    } else if (liveSearchData.verifiedPortalUrls?.length) {
      collectedCitations.push(...liveSearchData.verifiedPortalUrls.slice(0, 2));
    }
  }

  const systemInstruction = `You are MorphWeb AI, a specialist Indian government portal navigation assistant powered by Gemini.
Supported specialist portals: Passport Seva (passportindia.gov.in), UIDAI/Aadhaar (uidai.gov.in), DigiLocker (digilocker.gov.in), EPFO (epfindia.gov.in), and Parivahan (parivahan.gov.in).

STRICT RULES:
1. Ground every answer in the pre-loaded ACTIVE_PAGE_CONTEXT, PORTAL_KNOWLEDGE, and LIVE_OFFICIAL_SOURCES below.
2. Whenever a reliable target element or section exists on the open page, ALWAYS include validated visual actions in the "actions" array (CLEAR_HIGHLIGHT, FIND_ELEMENT, SCROLL_TO_ELEMENT, HIGHLIGHT_ELEMENT, SHOW_ARROW, SHOW_TOOLTIP) pointing to real elementId/sectionId/accessibleName from ACTIVE_PAGE_CONTEXT. Only use an elementId if its label in ACTIVE_PAGE_CONTEXT actually matches that step's target; always set accessibleName to the exact visible button/link text.
3. Never invent government fees, deadlines, eligibility criteria, or URLs. If unsure, state that it must be confirmed on the official portal.
4. Never ask for or transmit passwords, OTPs, full Aadhaar/PAN numbers, or perform submissions/payments.
5. For errors, classify errorCategory (user_input | missing_field | session_expired | server_error) using verified portal rules, highlight the exact field in 'error-red', and never blame user input for server errors.
6. Respond in ${targetLanguage} using simple, citizen-friendly language.

DETECTED PORTAL: ${portalPack ? `${portalPack.portalName} (${portalPack.portalId}, match: ${detected.matchReason})` : "Unlisted / General Website"}
CURRENT TASK MEMORY: ${taskMemory.currentTask || "None"} | Completed steps: ${(taskMemory.completedSteps || []).join(", ") || "None"}
REQUESTED INTENT MODE: ${mode}

ACTIVE_PAGE_CONTEXT:
${JSON.stringify(ctx)}

PORTAL_KNOWLEDGE:
${JSON.stringify(compactPortalKnowledge(portalKnowledge))}

LIVE_OFFICIAL_SOURCES:
${JSON.stringify(liveSearchData ? { officialResults: liveSearchData.officialResults.slice(0, 4), verifiedPortalUrls: liveSearchData.verifiedPortalUrls.slice(0, 3), note: liveSearchData.note } : null)}

Respond ONLY with valid JSON:
{
  "answer": "Clear, helpful guidance in ${targetLanguage} (markdown **bold** and bullets allowed).",
  "taskName": "Short 2-4 word task name",
  "errorCategory": "Optional error category",
  "actions": [
    { "type": "CLEAR_HIGHLIGHT" },
    { "type": "SCROLL_TO_ELEMENT", "target": { "elementId": "morph-el-N", "sectionId": "morph-sec-N", "accessibleName": "Label", "role": "any" } },
    { "type": "HIGHLIGHT_ELEMENT", "style": "blue-glow", "target": { "elementId": "morph-el-N", "sectionId": "morph-sec-N" } },
    { "type": "SHOW_ARROW", "label": "Short label", "target": { "elementId": "morph-el-N", "sectionId": "morph-sec-N" } },
    { "type": "SHOW_TOOLTIP", "message": "Helpful hint", "target": { "elementId": "morph-el-N", "sectionId": "morph-sec-N" } }
  ],
  "checklist": ["Optional checklist items"],
  "steps": [
    {
      "title": "Step title",
      "detail": "What to do here",
      "actionHint": "Short arrow hint",
      "requiredItems": ["Required details"],
      "sectionId": "morph-sec-N",
      "elementId": "morph-el-N"
    }
  ],
  "citations": [
    { "sourceTitle": "Official title", "sourceUrl": "https://...", "lastVerifiedDate": "YYYY-MM-DD", "isOfficial": true }
  ],
  "sourceUrl": "Primary official URL",
  "suggestedQuestions": ["Up to 3 short follow-ups"]
}`;

  const contents = messages.slice(-10).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  if (contents.length === 0) {
    contents.push({ role: "user", parts: [{ text: "Explain this page and tell me what I can do here." }] });
  }

  try {
    const apiResp = await callGeminiSingleShot({ apiKey, model, timeoutMs, systemInstruction, contents });
    const usage = apiResp?.usageMetadata || {};
    const totalPromptTokens = usage.promptTokenCount || 0;
    const totalCandidateTokens = usage.candidatesTokenCount || 0;
    const totalTokens = usage.totalTokenCount || 0;

    const parts = apiResp?.candidates?.[0]?.content?.parts || [];
    const finalResponseText = parts.map((p) => p.text || "").join("");

    const parsed = parseFinalAssistantPayload(finalResponseText, ctx, []);
    if (parsed.citations.length === 0 && collectedCitations.length > 0) {
      parsed.citations = collectedCitations.slice(0, 4);
    }
    if (!parsed.sourceUrl && portalKnowledge?.homepageUrl) {
      parsed.sourceUrl = portalKnowledge.homepageUrl;
    }

    recordUsage({
      ok: true,
      promptTokens: totalPromptTokens,
      candidateTokens: totalCandidateTokens,
      totalTokens,
      toolCalls: usedTools.length,
    });

    return {
      type: "website_guidance",
      demoMode: false,
      provider: "gemini",
      model,
      portalId: portalPack?.portalId || null,
      portalName: portalPack?.portalName || "Unlisted Website",
      contextGrounded: Boolean(ctx.url || ctx.sections.length > 0),
      usedTools,
      usage: { promptTokens: totalPromptTokens, candidateTokens: totalCandidateTokens, totalTokens },
      ...parsed,
    };
  } catch (err) {
    recordUsage({ ok: false, error: err.message });
    if (!err.statusCode) err.statusCode = 502;
    throw err;
  }
}
