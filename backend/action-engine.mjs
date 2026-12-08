/**
 * Validated Chat-to-Website Action Engine.
 * Only allowlisted, declarative action types are permitted.
 * Arbitrary JavaScript or raw CSS selectors from AI output are never accepted.
 */

export const ALLOWED_ACTION_TYPES = new Set([
  "FIND_ELEMENT",
  "HIGHLIGHT_ELEMENT",
  "SCROLL_TO_ELEMENT",
  "SHOW_ARROW",
  "SHOW_TOOLTIP",
  "EXPLAIN_ELEMENT",
  "EXPLAIN_PAGE",
  "DETECT_ERROR",
  "GUIDE_NEXT_STEP",
  "CLEAR_HIGHLIGHT",
  "PAUSE_GUIDANCE",
  "RESUME_GUIDANCE",
  "REQUEST_USER_CONFIRMATION",
  "ASK_USER_TO_SELECT_ELEMENT",
]);

const ALLOWED_STYLES = new Set(["blue-glow", "error-red", "soft-focus"]);
const ALLOWED_ROLES = new Set(["button", "link", "input", "textbox", "select", "combobox", "checkbox", "section", "alert", "any"]);

export function buildContextIndex(ctx = {}) {
  const validSections = new Set((ctx.sections || []).map((s) => s.id));
  const validElements = new Set([
    ...(ctx.forms || []).map((f) => f.id),
    ...(ctx.buttons || []).map((b) => b.id),
  ]);
  if (ctx.selectedElement?.id) validElements.add(ctx.selectedElement.id);
  return { validSections, validElements };
}

export function sanitizeTarget(rawTarget = {}, ctxOrIndex = {}) {
  const { validSections, validElements } =
    ctxOrIndex.validSections && ctxOrIndex.validElements ? ctxOrIndex : buildContextIndex(ctxOrIndex);

  const elementId = validElements.has(rawTarget.elementId) ? String(rawTarget.elementId) : "";
  const sectionId = validSections.has(rawTarget.sectionId) ? String(rawTarget.sectionId) : "";
  const accessibleName = typeof rawTarget.accessibleName === "string" ? rawTarget.accessibleName.trim().slice(0, 90) : "";
  const labelHint = typeof rawTarget.labelHint === "string" ? rawTarget.labelHint.trim().slice(0, 90) : "";
  const rawRole = typeof rawTarget.role === "string" ? rawTarget.role.toLowerCase().trim() : "any";
  const role = ALLOWED_ROLES.has(rawRole) ? rawRole : "any";

  return { elementId, sectionId, accessibleName, labelHint, role };
}

export function validateActionPlan(rawActions, ctxOrIndex = {}) {
  if (!Array.isArray(rawActions)) return [];
  const ctxIndex =
    ctxOrIndex.validSections && ctxOrIndex.validElements ? ctxOrIndex : buildContextIndex(ctxOrIndex);
  const validated = [];

  for (const act of rawActions.slice(0, 12)) {
    if (!act || typeof act !== "object") continue;
    const type = String(act.type || "").toUpperCase().trim();
    if (!ALLOWED_ACTION_TYPES.has(type)) continue;

    const clean = { type };
    if (act.target && typeof act.target === "object") {
      clean.target = sanitizeTarget(act.target, ctxIndex);
    }
    if (typeof act.style === "string" && ALLOWED_STYLES.has(act.style)) {
      clean.style = act.style;
    }
    if (typeof act.label === "string") {
      clean.label = act.label.trim().slice(0, 60);
    }
    if (typeof act.message === "string") {
      clean.message = act.message.trim().slice(0, 220);
    }
    if (Array.isArray(act.keywords)) {
      clean.keywords = act.keywords.map((k) => String(k).trim()).filter((k) => k.length >= 2).slice(0, 5);
    }
    validated.push(clean);
  }

  return validated;
}

export function buildGuidanceActionSequence({ target, label, tooltip, style = "blue-glow", keywords = [], includeClear = true }) {
  const actions = [];
  if (includeClear) {
    actions.push({ type: "CLEAR_HIGHLIGHT" });
  }
  actions.push({ type: "FIND_ELEMENT", target });
  actions.push({ type: "SCROLL_TO_ELEMENT", target });
  actions.push({ type: "HIGHLIGHT_ELEMENT", target, style, keywords });
  actions.push({ type: "SHOW_ARROW", target, label: label || "Look here" });
  if (tooltip) {
    actions.push({ type: "SHOW_TOOLTIP", target, message: tooltip });
  }
  return actions;
}

export function classifyPortalError(rawErrorText) {
  const text = String(rawErrorText || "");
  if (/\b(500|502|503|504)\b|server\s*(error|busy|unavailable|timeout|down)|internal\s*error|gateway|service\s*unavailable|try\s*again\s*later/i.test(text)) {
    return {
      category: "server_error",
      label: "Portal Server Error",
      summary: "This appears to be a temporary government portal server issue, NOT a mistake in your entered details.",
      recoveryHint: "Wait a moment and retry, or check the portal status. Do not re-submit payments twice without checking status.",
    };
  }
  if (/session\s*(has\s*)?expired|timed?\s*out|login\s*again|re-?authenticate|token\s*expired/i.test(text)) {
    return {
      category: "session_expired",
      label: "Session Expired",
      summary: "Your portal session timed out for security. You will need to sign in again.",
      recoveryHint: "Sign in again; do not assume unsaved form inputs were preserved unless confirmed by the portal.",
    };
  }
  if (/required|missing|please\s*(enter|select|choose|provide|fill)|cannot\s*be\s*(empty|blank)/i.test(text)) {
    return {
      category: "missing_field",
      label: "Missing Required Information",
      summary: "A required field on this form is empty or unselected.",
      recoveryHint: "Fill in the highlighted field with valid details, then continue.",
    };
  }
  return {
    category: "user_input",
    label: "Input Format / Validation Error",
    summary: "The portal rejected the format or value entered in this field.",
    recoveryHint: /dd\/mm\/yyyy|date/i.test(text)
      ? "Enter the date in DD/MM/YYYY format (for example: 15/08/1998)."
      : /pdf|jpeg|jpg|png|size|kb|mb|format/i.test(text)
      ? "Check the allowed file format (such as PDF) and file-size limit next to the upload button."
      : "Check the highlighted field against the format instructions shown on the portal.",
  };
}
