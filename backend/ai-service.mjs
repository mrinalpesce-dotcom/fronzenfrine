import { detectPortalFromQuery, detectPortalFromUrl, queryPortalKnowledge } from "./portals/index.mjs";
import { searchOfficialSources } from "./search-service.mjs";
import { buildGuidanceActionSequence, classifyPortalError, sanitizeTarget, validateActionPlan } from "./action-engine.mjs";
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

const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: "get_portal_knowledge",
    description: "Retrieve verified official portal workflows, menu navigation paths, form field aliases, document rules, validation errors, and official support links for one of the 5 supported Indian government portals (passport-seva, uidai, digilocker, epfo, parivahan).",
    parameters: {
      type: "OBJECT",
      properties: {
        portalId: { type: "STRING", description: "One of: passport-seva, uidai, digilocker, epfo, parivahan" },
        topic: { type: "STRING", description: "User topic, workflow, or error phrase" },
      },
      required: ["portalId"],
    },
  },
  {
    name: "search_official_sources",
    description: "Search live official government sources (.gov.in / portal official domains) when the user asks about current fees, notifications, deadlines, or up-to-date official rules.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: { type: "STRING", description: "Search query for official government portal pages" },
        portalId: { type: "STRING", description: "Optional portalId to scope official domain search" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_active_page_context",
    description: "Inspect the currently open Chrome tab or embedded webpage headings, sections, buttons, links, form fields, visible errors, and focused/selected element.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "emit_website_actions",
    description: "Emit validated visual guidance actions to execute on the active webpage (scroll, highlight in blue/red, draw animated arrow, show tooltip, or ask user to disambiguate).",
    parameters: {
      type: "OBJECT",
      properties: {
        actions: {
          type: "ARRAY",
          description: "Ordered list of safe actions (CLEAR_HIGHLIGHT, FIND_ELEMENT, SCROLL_TO_ELEMENT, HIGHLIGHT_ELEMENT, SHOW_ARROW, SHOW_TOOLTIP, ASK_USER_TO_SELECT_ELEMENT, EXPLAIN_PAGE, DETECT_ERROR)",
          items: {
            type: "OBJECT",
            properties: {
              type: { type: "STRING" },
              style: { type: "STRING" },
              label: { type: "STRING" },
              message: { type: "STRING" },
              target: {
                type: "OBJECT",
                properties: {
                  elementId: { type: "STRING" },
                  sectionId: { type: "STRING" },
                  accessibleName: { type: "STRING" },
                  labelHint: { type: "STRING" },
                  role: { type: "STRING" },
                },
              },
            },
            required: ["type"],
          },
        },
        confidence: { type: "NUMBER", description: "0.0 to 1.0 confidence in target match" },
      },
      required: ["actions"],
    },
  },
];

async function callGeminiTurn({ apiKey, model, timeoutMs, systemInstruction, contents }) {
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
        tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
        generationConfig: { temperature: 0.2 },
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
    const actionsFromJson = validateActionPlan(parsed.actions, ctx);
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
            ctx
          );
          const stActions = validateActionPlan(st.actions, ctx);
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

  const systemInstruction = `You are MorphWeb AI, a specialist Indian government portal navigation assistant powered by Gemini.
Supported specialist portals: Passport Seva (passportindia.gov.in), UIDAI/Aadhaar (uidai.gov.in), DigiLocker (digilocker.gov.in), EPFO (epfindia.gov.in), and Parivahan (parivahan.gov.in).

STRICT RULES:
1. Ground every answer in:
   - the active webpage context (call get_active_page_context when needed),
   - the verified portal pack (call get_portal_knowledge), and
   - live official sources (call search_official_sources whenever the user asks about current fees, deadlines, rules, or updates).
2. Whenever a reliable target element or section exists on the open page, ALWAYS call emit_website_actions with CLEAR_HIGHLIGHT, FIND_ELEMENT, SCROLL_TO_ELEMENT, HIGHLIGHT_ELEMENT, SHOW_ARROW, and SHOW_TOOLTIP pointing to the real elementId/sectionId/accessibleName! Do not just return links or say "click the button" without emitting actions.
3. Never invent government fees, deadlines, eligibility criteria, or URLs. If unsure, state that it must be confirmed on the official portal.
4. Never ask for or transmit passwords, OTPs, full Aadhaar/PAN numbers, or perform submissions/payments.
5. For errors, classify errorCategory (user_input | missing_field | session_expired | server_error) using verified portal rules, highlight the exact field in 'error-red', and never blame user input for server errors.
6. Respond in ${targetLanguage} using simple, citizen-friendly language.

DETECTED PORTAL: ${portalPack ? `${portalPack.portalName} (${portalPack.portalId}, match: ${detected.matchReason})` : "Unlisted / General Website"}
CURRENT TASK MEMORY: ${taskMemory.currentTask || "None"} | Completed steps: ${(taskMemory.completedSteps || []).join(", ") || "None"}
REQUESTED INTENT MODE: ${mode}

After calling any needed tools, respond with valid JSON:
{
  "answer": "Clear, helpful guidance in ${targetLanguage} (markdown **bold** and bullets allowed).",
  "taskName": "Short 2-4 word task name",
  "errorCategory": "Optional error category",
  "actions": [ ...optional same validated actions if not already emitted... ],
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

  let toolEmittedActions = [];
  let collectedCitations = [];
  let usedTools = [];
  let totalPromptTokens = 0;
  let totalCandidateTokens = 0;
  let totalTokens = 0;
  let toolCallCount = 0;

  try {
    let finalResponseText = "";

    for (let round = 0; round < 4; round++) {
      const apiResp = await callGeminiTurn({ apiKey, model, timeoutMs, systemInstruction, contents });

      const usage = apiResp?.usageMetadata || {};
      totalPromptTokens += usage.promptTokenCount || 0;
      totalCandidateTokens += usage.candidatesTokenCount || 0;
      totalTokens += usage.totalTokenCount || 0;

      const candidate = apiResp?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const fnCalls = parts.filter((p) => p.functionCall);

      if (fnCalls.length === 0) {
        finalResponseText = parts.map((p) => p.text || "").join("");
        break;
      }

      contents.push({ role: "model", parts });

      const fnResponseParts = [];
      for (const part of fnCalls) {
        toolCallCount += 1;
        const { name, args = {} } = part.functionCall;
        usedTools.push(name);
        let resultObj = {};

        if (name === "get_portal_knowledge") {
          resultObj = queryPortalKnowledge(args.portalId || portalPack?.portalId, args.topic || lastUserMsg) || {
            found: false,
            message: "Portal is outside the 5 supported specialist portals.",
          };
          if (resultObj.sources) collectedCitations.push(...resultObj.sources);
        } else if (name === "search_official_sources") {
          resultObj = await searchOfficialSources({
            query: args.query || lastUserMsg,
            portalId: args.portalId || portalPack?.portalId || "",
            googleKey,
            googleCx,
          });
          if (resultObj.officialResults?.length) {
            collectedCitations.push(...resultObj.officialResults.slice(0, 3));
          } else if (resultObj.verifiedPortalUrls?.length) {
            collectedCitations.push(...resultObj.verifiedPortalUrls.slice(0, 2));
          }
        } else if (name === "get_active_page_context") {
          resultObj = ctx;
        } else if (name === "emit_website_actions") {
          const valid = validateActionPlan(args.actions || [], ctx);
          toolEmittedActions = valid;
          resultObj = { accepted: true, actionCount: valid.length, confidence: args.confidence ?? null };
        } else {
          resultObj = { error: `Unknown tool: ${name}` };
        }

        fnResponseParts.push({
          functionResponse: {
            name,
            response: resultObj,
          },
        });
      }

      contents.push({ role: "user", parts: fnResponseParts });
    }

    const parsed = parseFinalAssistantPayload(finalResponseText, ctx, toolEmittedActions);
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
      toolCalls: toolCallCount,
    });

    return {
      type: "website_guidance",
      demoMode: false,
      provider: "gemini",
      model,
      portalId: portalPack?.portalId || null,
      portalName: portalPack?.portalName || "Unlisted Website",
      contextGrounded: Boolean(ctx.url || ctx.sections.length > 0),
      usedTools: [...new Set(usedTools)],
      usage: { promptTokens: totalPromptTokens, candidateTokens: totalCandidateTokens, totalTokens },
      ...parsed,
    };
  } catch (err) {
    recordUsage({ ok: false, error: err.message });
    if (!err.statusCode) err.statusCode = 502;
    throw err;
  }
}
