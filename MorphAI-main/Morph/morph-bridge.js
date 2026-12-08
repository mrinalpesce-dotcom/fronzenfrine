(function () {
  if (window.__morphBridgeInitialized) return;
  window.__morphBridgeInitialized = true;

  const SEC_ATTR = "data-morph-id";
  const EL_ATTR = "data-morph-el";

  let shadowHost = null;
  let shadowRoot = null;
  let edgeEl = null;
  let edgeLabelEl = null;
  let spotlightLayer = null;
  let pickerBox = null;

  let trackedTargets = [];
  let activeResizeObserver = null;
  let pickerMode = false;
  let liveScreenMode = "active";
  let lastErrorSignature = "";
  let lastContextSignature = "";
  let userTypingUntil = 0;

  let accessibilityState = {
    readingMode: false,
    fontScale: 1,
    privacyShield: true,
  };

  function ensureShadowOverlay() {
    if (shadowHost && shadowHost.isConnected && shadowRoot) return shadowRoot;

    shadowHost = document.createElement("div");
    shadowHost.id = "morphweb-shadow-host";
    shadowHost.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:2147483647;margin:0;padding:0;border:0;";

    shadowRoot = shadowHost.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      @keyframes morphBlueEdgePulse {
        0%, 100% { box-shadow: inset 0 0 18px 3px rgba(56, 189, 248, 0.55), inset 0 0 42px 6px rgba(37, 99, 235, 0.35); }
        50% { box-shadow: inset 0 0 28px 6px rgba(56, 189, 248, 0.9), inset 0 0 64px 10px rgba(37, 99, 235, 0.55); }
      }
      @keyframes morphBlueHighlightPulse {
        0%, 100% { box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.35), 0 0 26px rgba(56, 189, 248, 0.5); }
        50% { box-shadow: 0 0 0 6px rgba(56, 189, 248, 0.55), 0 0 38px rgba(37, 99, 235, 0.7); }
      }
      @keyframes morphArrowBounce {
        0%, 100% { transform: translate(0, 0); }
        50% { transform: translate(5px, 5px); }
      }
      .edge-overlay { position: fixed; inset: 0; pointer-events: none; transition: opacity 0.25s ease; }
      .edge-overlay.is-active { box-shadow: inset 0 0 14px 2px rgba(56, 189, 248, 0.42), inset 0 0 30px 4px rgba(37, 99, 235, 0.22); }
      .edge-overlay.is-screening { animation: morphBlueEdgePulse 1.3s ease-in-out infinite; }
      .edge-overlay.is-off { opacity: 0; }
      .edge-pill {
        position: fixed; top: 10px; right: 12px; display: inline-flex; align-items: center; gap: 6px;
        background: rgba(15, 23, 42, 0.9); color: #e0f2fe; border: 1px solid rgba(56, 189, 248, 0.55);
        padding: 4px 10px; border-radius: 999px; font: bold 11px/1.2 Arial, sans-serif; backdrop-filter: blur(8px);
      }
      .edge-dot { width: 7px; height: 7px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 8px #38bdf8; }
      .spotlight-layer { position: fixed; inset: 0; pointer-events: none; }
      .spotlight-box {
        position: fixed; border: 2.5px solid #2563eb; background: rgba(56, 189, 248, 0.08);
        border-radius: 10px; pointer-events: none;
        transition: top 0.14s ease, left 0.14s ease, width 0.14s ease, height 0.14s ease;
        animation: morphBlueHighlightPulse 2s ease-in-out infinite;
      }
      .spotlight-box.error-red {
        border-color: #dc2626; background: rgba(239, 68, 68, 0.09);
        box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.24); animation: none;
      }
      .spotlight-box.ambiguous {
        border-style: dashed; border-color: #0284c7; animation: none;
      }
      .arrow-callout {
        position: absolute; top: -42px; left: -4px; display: inline-flex; align-items: center; gap: 6px; pointer-events: none;
      }
      .arrow-callout.below { top: calc(100% + 10px); left: 0; }
      .arrow-svg { width: 24px; height: 24px; flex-shrink: 0; filter: drop-shadow(0 3px 8px rgba(37, 99, 235, 0.55)); animation: morphArrowBounce 1.15s ease-in-out infinite; }
      .arrow-badge {
        display: inline-flex; align-items: center; background: linear-gradient(135deg, #1d4ed8, #0284c7);
        color: #ffffff; font: bold 11px/1.2 Arial, sans-serif; padding: 5px 11px; border-radius: 999px;
        white-space: nowrap; box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
      }
      .spotlight-box.error-red .arrow-badge { background: linear-gradient(135deg, #dc2626, #b91c1c); }
      .tooltip-card {
        position: absolute; top: calc(100% + 8px); left: 0; max-width: 280px;
        background: #0f172a; color: #f8fafc; border: 1px solid rgba(56, 189, 248, 0.5);
        border-radius: 10px; padding: 7px 11px; font: 12px/1.4 Arial, sans-serif;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.32); pointer-events: none;
      }
      .tooltip-card.above { top: auto; bottom: calc(100% + 46px); }
      .picker-box { position: fixed; border: 2px dashed #0284c7; background: rgba(14, 165, 233, 0.12); border-radius: 8px; pointer-events: none; }
    `;

    edgeEl = document.createElement("div");
    edgeEl.className = "edge-overlay is-screening";
    const pill = document.createElement("div");
    pill.className = "edge-pill";
    const dot = document.createElement("span");
    dot.className = "edge-dot";
    edgeLabelEl = document.createElement("span");
    edgeLabelEl.textContent = "Analyzing Page…";
    pill.append(dot, edgeLabelEl);
    edgeEl.appendChild(pill);

    spotlightLayer = document.createElement("div");
    spotlightLayer.className = "spotlight-layer";

    shadowRoot.append(style, edgeEl, spotlightLayer);
    (document.body || document.documentElement).appendChild(shadowHost);
    return shadowRoot;
  }

  function injectHostPageHelpers() {
    if (document.getElementById("morphweb-host-styles")) return;
    const style = document.createElement("style");
    style.id = "morphweb-host-styles";
    style.textContent = `
      .morphweb-keyword-mark { background: #dbeafe !important; color: #1e3a8a !important; padding: 1px 4px !important; border-radius: 4px !important; }
      html.morphweb-has-highlight.morphweb-privacy-shield [data-morph-id]:not(.morphweb-active-target) { opacity: 0.85 !important; transition: opacity 0.25s ease !important; }
      html.morphweb-has-highlight.morphweb-privacy-shield [data-morph-id]:not(.morphweb-active-target):hover { opacity: 0.96 !important; }
      html.morphweb-privacy-shield input[type="password"] { filter: blur(4px) !important; }
      html.morphweb-reading-mode body { max-width: 860px !important; margin: 0 auto !important; padding: 24px !important; background: #f8fafc !important; color: #0f172a !important; line-height: 1.75 !important; }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function cleanText(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function isVisibleElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el === shadowHost || el.closest?.("#morphweb-shadow-host")) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 16 || rect.height < 14) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
  }

  function buildLabelMap() {
    const map = new Map();
    document.querySelectorAll("label[for]").forEach((lbl) => {
      const targetId = lbl.getAttribute("for");
      if (targetId && !map.has(targetId)) {
        const txt = cleanText(lbl.textContent);
        if (txt) map.set(targetId, txt);
      }
    });
    return map;
  }

  function setLiveScreenMode(mode, labelText) {
    ensureShadowOverlay();
    liveScreenMode = mode;
    edgeEl.classList.remove("is-off", "is-screening", "is-active");
    if (mode === "off") edgeEl.classList.add("is-off");
    else if (mode === "screening") edgeEl.classList.add("is-screening");
    else edgeEl.classList.add("is-active");
    if (edgeLabelEl) edgeLabelEl.textContent = labelText || (mode === "screening" ? "Analyzing Page…" : "Live Screening Active");
  }

  function getAccessibleLabel(el, labelMap = null) {
    if (!el) return "";
    const aria = el.getAttribute("aria-label");
    if (aria) return cleanText(aria);
    if (el.id) {
      if (labelMap && labelMap.has(el.id)) return labelMap.get(el.id);
      if (!labelMap) {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) return cleanText(lbl.textContent);
      }
    }
    const wrap = el.closest("label");
    if (wrap) return cleanText(wrap.textContent);
    return cleanText(el.textContent || el.getAttribute("placeholder") || el.getAttribute("name") || el.getAttribute("title") || "");
  }

  function ensureElementId(el, counterRef) {
    let eid = el.getAttribute(EL_ATTR);
    if (!eid) {
      eid = "morph-el-" + counterRef.next++;
      el.setAttribute(EL_ATTR, eid);
    }
    return eid;
  }

  function detectVisibleErrors() {
    const errors = [];
    const seen = new Set();
    document
      .querySelectorAll('[role="alert"], .error, .error-banner, .error-message, .invalid-feedback, .field-error, .alert-danger, [aria-invalid="true"]')
      .forEach((node) => {
        if (!isVisibleElement(node)) return;
        const text = cleanText(node.innerText || node.validationMessage || "");
        if (!text || text.length < 3 || seen.has(text)) return;
        seen.add(text);
        const sec = node.closest(`[${SEC_ATTR}]`);
        errors.push({ sectionId: sec ? sec.getAttribute(SEC_ATTR) : "", elementId: node.getAttribute(EL_ATTR) || "", text: text.slice(0, 220) });
      });

    document.querySelectorAll("input, select, textarea").forEach((field) => {
      if (!isVisibleElement(field)) return;
      if (field.validationMessage) {
        const text = `${getAccessibleLabel(field) || field.name || "Field"}: ${field.validationMessage}`;
        if (!seen.has(text)) {
          seen.add(text);
          const sec = field.closest(`[${SEC_ATTR}]`);
          errors.push({ sectionId: sec ? sec.getAttribute(SEC_ATTR) : "", elementId: field.getAttribute(EL_ATTR) || "", text: text.slice(0, 220) });
        }
      }
    });
    return errors.slice(0, 8);
  }

  function extractPageContext() {
    const labelMap = buildLabelMap();
    const headings = [];
    document.querySelectorAll("h1, h2, h3").forEach((h) => {
      if (isVisibleElement(h)) {
        const txt = cleanText(h.textContent);
        if (txt) headings.push(txt.slice(0, 90));
      }
    });

    const candidates = document.querySelectorAll("main section, section, article, form, [role='region'], [role='main'], .card, .service-card, .panel");
    const seen = new Set();
    const sections = [];
    let secCounter = 1;
    const elCounter = { next: 1 };

    function addSection(el) {
      if (!isVisibleElement(el)) return;
      const text = cleanText(el.textContent);
      if (text.length < 20) return;
      if (el.tagName === "MAIN" && el.querySelectorAll("section, article, form").length >= 2) return;
      if (seen.has(el)) return;
      seen.add(el);

      let morphId = el.getAttribute(SEC_ATTR);
      if (!morphId) {
        morphId = "morph-sec-" + secCounter++;
        el.setAttribute(SEC_ATTR, morphId);
      }
      const hEl = el.querySelector("h1, h2, h3, h4, legend, strong, summary");
      const heading = hEl ? cleanText(hEl.textContent).slice(0, 90) : el.getAttribute("aria-label") || el.tagName.toLowerCase();
      sections.push({ id: morphId, tag: el.tagName.toLowerCase(), heading: heading || "Section " + (sections.length + 1), textPreview: text.slice(0, 380) });
    }

    candidates.forEach(addSection);
    if (sections.length < 2) {
      document.querySelectorAll("h1, h2, h3").forEach((h) => {
        const c = h.closest("div, section, article") || h.parentElement;
        if (c && c !== document.body) addSection(c);
      });
    }

    const forms = [];
    const inlineErrors = [];
    const seenErrors = new Set();
    document.querySelectorAll("input, select, textarea").forEach((field) => {
      if (!isVisibleElement(field)) return;
      const type = (field.getAttribute("type") || field.tagName).toLowerCase();
      if (type === "hidden") return;
      const sec = field.closest(`[${SEC_ATTR}]`);
      const sectionId = sec ? sec.getAttribute(SEC_ATTR) : "";
      const eid = ensureElementId(field, elCounter);
      const label = getAccessibleLabel(field, labelMap).slice(0, 80);
      const validationMessage = cleanText(field.validationMessage || "").slice(0, 120);
      forms.push({
        id: eid,
        sectionId,
        label,
        type,
        required: field.required || field.getAttribute("aria-required") === "true",
        placeholder: cleanText(field.getAttribute("placeholder") || "").slice(0, 60),
        validationMessage,
      });
      if (validationMessage) {
        const errText = `${label || field.name || "Field"}: ${validationMessage}`;
        if (!seenErrors.has(errText)) {
          seenErrors.add(errText);
          inlineErrors.push({ sectionId, elementId: eid, text: errText.slice(0, 220) });
        }
      }
    });

    const buttons = [];
    document.querySelectorAll("button, a[href], input[type='submit'], input[type='button']").forEach((btn) => {
      if (!isVisibleElement(btn)) return;
      const label = getAccessibleLabel(btn, labelMap);
      if (!label) return;
      const sec = btn.closest(`[${SEC_ATTR}]`);
      buttons.push({
        id: ensureElementId(btn, elCounter),
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
        label: label.slice(0, 70),
        kind: btn.tagName.toLowerCase() === "a" ? "link" : "button",
        href: btn.tagName.toLowerCase() === "a" ? btn.getAttribute("href") || "" : "",
      });
    });

    document
      .querySelectorAll('[role="alert"], .error, .error-banner, .error-message, .invalid-feedback, .field-error, .alert-danger, [aria-invalid="true"]')
      .forEach((node) => {
        if (!isVisibleElement(node)) return;
        const text = cleanText(node.textContent || node.validationMessage || "");
        if (!text || text.length < 3 || seenErrors.has(text)) return;
        seenErrors.add(text);
        const sec = node.closest(`[${SEC_ATTR}]`);
        inlineErrors.push({ sectionId: sec ? sec.getAttribute(SEC_ATTR) : "", elementId: node.getAttribute(EL_ATTR) || "", text: text.slice(0, 220) });
      });

    const active = document.activeElement;
    let focusedElement = null;
    if (active && active !== document.body && isVisibleElement(active)) {
      const sec = active.closest(`[${SEC_ATTR}]`);
      focusedElement = {
        id: active.getAttribute(EL_ATTR) || "",
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
        tag: active.tagName.toLowerCase(),
        role: active.getAttribute("role") || active.tagName.toLowerCase(),
        label: getAccessibleLabel(active, labelMap),
        text: cleanText(active.textContent || "").slice(0, 140),
      };
    }

    return {
      url: window.__morphOriginalUrl || window.location.href,
      title: document.title || window.location.hostname || "Previewed Page",
      headings: headings.slice(0, 18),
      sections: sections.slice(0, 28),
      forms: forms.slice(0, 35),
      buttons: buttons.slice(0, 35),
      visibleErrors: inlineErrors.slice(0, 8),
      focusedElement,
    };
  }

  function clearHighlights() {
    trackedTargets = [];
    if (activeResizeObserver) {
      activeResizeObserver.disconnect();
      activeResizeObserver = null;
    }
    document.documentElement.classList.remove("morphweb-has-highlight");
    document.querySelectorAll(".morphweb-active-target").forEach((el) => el.classList.remove("morphweb-active-target"));
    if (spotlightLayer) spotlightLayer.innerHTML = "";
  }

  function labelsCompatible(elLabel, nameHint) {
    if (!nameHint) return true;
    const lbl = cleanText(elLabel).toLowerCase();
    if (!lbl) return false;
    if (lbl.includes(nameHint) || nameHint.includes(lbl)) return true;
    const words = nameHint.split(/\s+/).filter((w) => w.length >= 3);
    return words.length === 0 || words.some((w) => lbl.includes(w));
  }

  /**
   * Confidence-scored target resolution.
   * Returns { status: "matched", element, confidence } | { status: "ambiguous", candidates } | { status: "not_found" }
   */
  function resolveTargetWithConfidence(target = {}) {
    if (!target || typeof target !== "object") return { status: "not_found" };

    const nameHint = cleanText(target.accessibleName || target.labelHint || "").toLowerCase();

    if (target.elementId) {
      const byId = document.querySelector(`[${EL_ATTR}="${CSS.escape(target.elementId)}"]`);
      if (byId && isVisibleElement(byId) && labelsCompatible(getAccessibleLabel(byId), nameHint)) {
        return { status: "matched", element: byId, confidence: 1.0 };
      }
    }
    if (nameHint) {
      let query = "button, a[href], input, select, textarea, [role='button'], [role='link']";
      if (target.role === "button") query = "button, input[type='submit'], input[type='button'], [role='button']";
      else if (target.role === "link") query = "a[href], [role='link']";
      else if (target.role === "input" || target.role === "textbox" || target.role === "select") query = "input, select, textarea";

      const scope = target.sectionId
        ? document.querySelector(`[${SEC_ATTR}="${CSS.escape(target.sectionId)}"]`) || document
        : document;

      const hintWords = nameHint.split(/\s+/).filter((w) => w.length >= 3);
      const scored = [];

      scope.querySelectorAll(query).forEach((cand) => {
        if (!isVisibleElement(cand)) return;
        const lbl = getAccessibleLabel(cand).toLowerCase();
        if (!lbl) return;
        let score = 0;
        if (lbl === nameHint) score = 0.96;
        else if (lbl.startsWith(nameHint) || nameHint.startsWith(lbl)) score = 0.85;
        else if (lbl.includes(nameHint) || nameHint.includes(lbl)) score = 0.74;
        else if (hintWords.length > 0) {
          const hits = hintWords.filter((w) => lbl.includes(w)).length;
          if (hits > 0) score = 0.45 + 0.3 * (hits / hintWords.length);
        }
        if (score >= 0.45) {
          const sec = cand.closest(`[${SEC_ATTR}]`);
          scored.push({
            element: cand,
            score,
            id: cand.getAttribute(EL_ATTR) || "",
            sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
            label: getAccessibleLabel(cand),
            tag: cand.tagName.toLowerCase(),
          });
        }
      });

      scored.sort((a, b) => b.score - a.score);
      if (scored.length >= 2 && scored[1].score >= 0.6 && scored[0].score - scored[1].score < 0.12) {
        return { status: "ambiguous", candidates: scored.slice(0, 3) };
      }
      if (scored.length >= 1 && scored[0].score >= 0.5) {
        return { status: "matched", element: scored[0].element, confidence: scored[0].score };
      }
    }

    if (target.sectionId) {
      const sec = document.querySelector(`[${SEC_ATTR}="${CSS.escape(target.sectionId)}"]`);
      if (sec && isVisibleElement(sec)) return { status: "matched", element: sec, confidence: 0.7 };
    }

    return { status: "not_found" };
  }

  function createArrowSvg(isError) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 28 28");
    svg.setAttribute("class", "arrow-svg");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M4 4 L21 21 M21 21 L21 10 M21 21 L10 21");
    path.setAttribute("stroke", isError ? "#ef4444" : "#38bdf8");
    path.setAttribute("stroke-width", "3.2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("fill", "none");
    svg.appendChild(path);
    return svg;
  }

  function positionTrackedBoxes() {
    trackedTargets.forEach(({ el, box, callout, tooltipEl }) => {
      if (!el.isConnected) return;
      const rect = el.getBoundingClientRect();
      const pad = 5;
      const top = rect.top - pad;
      const left = Math.max(4, rect.left - pad);
      const width = Math.min(window.innerWidth - left - 4, rect.width + pad * 2);
      const height = rect.height + pad * 2;

      box.style.top = top + "px";
      box.style.left = left + "px";
      box.style.width = Math.max(24, width) + "px";
      box.style.height = Math.max(18, height) + "px";

      if (callout) callout.classList.toggle("below", top < 48);
      if (tooltipEl) {
        const spaceBelow = window.innerHeight - (top + height);
        tooltipEl.classList.toggle("above", spaceBelow < 88 && top > 96);
      }
    });
  }

  function ensureTrackedBox(targetEl, styleClass = "blue-glow") {
    ensureShadowOverlay();
    let entry = trackedTargets.find((t) => t.el === targetEl);
    if (!entry) {
      const box = document.createElement("div");
      box.className = "spotlight-box" + (styleClass === "error-red" ? " error-red" : styleClass === "ambiguous" ? " ambiguous" : "");
      spotlightLayer.appendChild(box);

      const sec = targetEl.closest(`[${SEC_ATTR}]`) || targetEl;
      sec.classList.add("morphweb-active-target");
      document.documentElement.classList.add("morphweb-has-highlight");

      if (!activeResizeObserver && window.ResizeObserver) activeResizeObserver = new ResizeObserver(positionTrackedBoxes);
      if (activeResizeObserver) activeResizeObserver.observe(targetEl);

      entry = { el: targetEl, box, callout: null, tooltipEl: null };
      trackedTargets.push(entry);
    } else if (styleClass === "error-red") {
      entry.box.classList.add("error-red");
    }
    return entry;
  }

  function executeActionPlan(actions) {
    if (!Array.isArray(actions) || actions.length === 0) return;
    ensureShadowOverlay();
    let lastTargetEl = null;

    for (const act of actions) {
      if (!act || typeof act !== "object") continue;
      if (act.type === "CLEAR_HIGHLIGHT" || act.type === "PAUSE_GUIDANCE") {
        clearHighlights();
        if (act.type === "PAUSE_GUIDANCE") setLiveScreenMode("active", "Guidance Paused");
        continue;
      }
      if (act.type === "RESUME_GUIDANCE") {
        setLiveScreenMode("active", "Live Screening Active");
        continue;
      }

      if (act.target) {
        const res = resolveTargetWithConfidence(act.target);
        if (res.status === "ambiguous") {
          clearHighlights();
          res.candidates.forEach((cand, i) => {
            const entry = ensureTrackedBox(cand.element, "ambiguous");
            const callout = document.createElement("div");
            callout.className = "arrow-callout";
            const badge = document.createElement("div");
            badge.className = "arrow-badge";
            badge.textContent = `Option ${i + 1}: ${cand.label.slice(0, 22)}`;
            callout.appendChild(badge);
            entry.box.appendChild(callout);
            entry.callout = callout;
          });
          positionTrackedBoxes();
          window.parent.postMessage({
            type: "morphweb:target-ambiguous",
            candidates: res.candidates.map((c) => ({ id: c.id, sectionId: c.sectionId, label: c.label, tag: c.tag })),
          }, "*");
          return;
        }
        if (res.status === "not_found") {
          window.parent.postMessage({ type: "morphweb:target-not-found", target: act.target }, "*");
          return;
        }
        lastTargetEl = res.element;
      }

      if (!lastTargetEl) continue;

      if (act.type === "SCROLL_TO_ELEMENT" && Date.now() > userTypingUntil) {
        lastTargetEl.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      } else if (act.type === "HIGHLIGHT_ELEMENT") {
        ensureTrackedBox(lastTargetEl, act.style || "blue-glow");
      } else if (act.type === "SHOW_ARROW") {
        const entry = ensureTrackedBox(lastTargetEl, act.style || "blue-glow");
        if (!entry.callout) {
          const callout = document.createElement("div");
          callout.className = "arrow-callout";
          const badge = document.createElement("div");
          badge.className = "arrow-badge";
          badge.textContent = act.label || "Look here";
          callout.append(createArrowSvg(entry.box.classList.contains("error-red")), badge);
          entry.box.appendChild(callout);
          entry.callout = callout;
        } else {
          const badge = entry.callout.querySelector(".arrow-badge");
          if (badge && act.label) badge.textContent = act.label;
        }
      } else if (act.type === "SHOW_TOOLTIP" && act.message) {
        const entry = ensureTrackedBox(lastTargetEl, act.style || "blue-glow");
        if (!entry.tooltipEl) {
          const tip = document.createElement("div");
          tip.className = "tooltip-card";
          tip.textContent = act.message;
          entry.box.appendChild(tip);
          entry.tooltipEl = tip;
        } else {
          entry.tooltipEl.textContent = act.message;
        }
      }
    }

    positionTrackedBoxes();
    setTimeout(positionTrackedBoxes, 260);
    setTimeout(positionTrackedBoxes, 650);
  }

  function applyAccessibility(settings) {
    accessibilityState = { ...accessibilityState, ...settings };
    document.documentElement.classList.toggle("morphweb-reading-mode", Boolean(accessibilityState.readingMode));
    document.documentElement.classList.toggle("morphweb-privacy-shield", Boolean(accessibilityState.privacyShield));
    const scale = Number(accessibilityState.fontScale) || 1;
    document.documentElement.style.fontSize = Math.round(scale * 100) + "%";
    positionTrackedBoxes();
  }

  function notifyParentReady(force = false) {
    const context = extractPageContext();
    const sig = `${context.url}|${context.sections.length}|${context.forms.length}|${context.buttons.length}`;
    if (!force && sig === lastContextSignature) return;
    lastContextSignature = sig;
    window.parent.postMessage({ type: "morphweb:page-ready", context }, "*");
  }

  function checkAndReportErrors() {
    if (liveScreenMode === "off") return;
    const errors = detectVisibleErrors();
    const signature = errors.map((e) => e.text).join("|");
    if (errors.length > 0 && signature !== lastErrorSignature) {
      lastErrorSignature = signature;
      window.parent.postMessage({ type: "morphweb:error-detected", errors }, "*");
    } else if (errors.length === 0) {
      lastErrorSignature = "";
    }
  }

  function setPickerMode(enabled) {
    ensureShadowOverlay();
    pickerMode = Boolean(enabled);
    document.body.style.cursor = pickerMode ? "crosshair" : "";
    if (!pickerMode && pickerBox) {
      pickerBox.remove();
      pickerBox = null;
    }
  }

  let posRaf = 0;
  function schedulePositionTrackedBoxes() {
    if (trackedTargets.length === 0 || posRaf) return;
    posRaf = requestAnimationFrame(() => {
      posRaf = 0;
      positionTrackedBoxes();
    });
  }

  let pickerRaf = 0;
  document.addEventListener("mousemove", (event) => {
    if (!pickerMode || pickerRaf) return;
    const target = event.target;
    pickerRaf = requestAnimationFrame(() => {
      pickerRaf = 0;
      if (!pickerMode || !target || !isVisibleElement(target)) return;
      ensureShadowOverlay();
      if (!pickerBox) {
        pickerBox = document.createElement("div");
        pickerBox.className = "picker-box";
        shadowRoot.appendChild(pickerBox);
      }
      const r = target.getBoundingClientRect();
      pickerBox.style.top = r.top - 2 + "px";
      pickerBox.style.left = r.left - 2 + "px";
      pickerBox.style.width = r.width + 4 + "px";
      pickerBox.style.height = r.height + 4 + "px";
    });
  }, true);

  document.addEventListener("click", (event) => {
    if (pickerMode) {
      event.preventDefault();
      event.stopPropagation();
      const target = event.target;
      setPickerMode(false);
      const sec = target.closest(`[${SEC_ATTR}]`);
      window.parent.postMessage({
        type: "morphweb:element-picked",
        element: {
          id: target.getAttribute(EL_ATTR) || "",
          sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
          tag: target.tagName ? target.tagName.toLowerCase() : "",
          role: target.getAttribute("role") || target.tagName.toLowerCase(),
          label: getAccessibleLabel(target),
          text: cleanText(target.innerText || "").slice(0, 180),
        },
      }, "*");
      return;
    }

    const link = event.target.closest("a[href]");
    if (link) {
      const rawHref = link.getAttribute("href");
      if (rawHref && !rawHref.startsWith("#") && !rawHref.startsWith("javascript:") && window.__morphOriginalUrl) {
        event.preventDefault();
        try {
          const resolved = new URL(rawHref, window.__morphOriginalUrl).toString();
          window.parent.postMessage({ type: "morphweb:navigate", url: resolved }, "*");
          return;
        } catch {
          // ignore
        }
      }
    }

    const sec = event.target.closest(`[${SEC_ATTR}]`);
    window.parent.postMessage({
      type: "morphweb:user-activity",
      eventType: "click",
      elementId: event.target.getAttribute(EL_ATTR) || "",
      sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
      label: getAccessibleLabel(event.target).slice(0, 60),
    }, "*");
    setTimeout(checkAndReportErrors, 150);
  }, true);

  document.addEventListener("invalid", () => setTimeout(checkAndReportErrors, 80), true);

  document.addEventListener("input", (event) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) {
      userTypingUntil = Date.now() + 2500;
    }
  }, true);

  document.addEventListener("change", (event) => {
    const target = event.target;
    const sec = target.closest(`[${SEC_ATTR}]`);
    window.parent.postMessage({
      type: "morphweb:user-activity",
      eventType: "change",
      elementId: target.getAttribute(EL_ATTR) || "",
      sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
      label: getAccessibleLabel(target).slice(0, 60),
      valid: typeof target.checkValidity === "function" ? target.checkValidity() : true,
    }, "*");
    setTimeout(checkAndReportErrors, 100);
  }, true);

  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (["INPUT", "SELECT", "TEXTAREA", "BUTTON", "A"].includes(target.tagName)) {
      const sec = target.closest(`[${SEC_ATTR}]`);
      window.parent.postMessage({
        type: "morphweb:focus-changed",
        focusedElement: {
          id: target.getAttribute(EL_ATTR) || "",
          sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
          tag: target.tagName.toLowerCase(),
          role: target.getAttribute("role") || target.tagName.toLowerCase(),
          label: getAccessibleLabel(target),
          text: cleanText(target.innerText || "").slice(0, 140),
        },
      }, "*");
    }
  }, true);

  // Capture-phase scroll tracks both window and nested scroll containers!
  window.addEventListener("scroll", schedulePositionTrackedBoxes, { passive: true, capture: true });
  window.addEventListener("resize", schedulePositionTrackedBoxes);
  window.addEventListener("popstate", () => setTimeout(() => notifyParentReady(true), 150));
  window.addEventListener("hashchange", () => setTimeout(() => notifyParentReady(true), 150));

  ["pushState", "replaceState"].forEach((fn) => {
    const orig = history[fn];
    history[fn] = function () {
      const ret = orig.apply(this, arguments);
      setTimeout(() => notifyParentReady(true), 200);
      return ret;
    };
  });

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "morphweb:execute-actions") executeActionPlan(data.actions || []);
    else if (data.type === "morphweb:clear-highlight") clearHighlights();
    else if (data.type === "morphweb:accessibility") applyAccessibility(data.settings || {});
    else if (data.type === "morphweb:screen-state") setLiveScreenMode(data.mode || "active", data.label);
    else if (data.type === "morphweb:pick-element") setPickerMode(data.enabled);
    else if (data.type === "morphweb:rescan") notifyParentReady(true);
  });

  function startObserver() {
    let timer = null;
    const observer = new MutationObserver((mutations) => {
      const relevant = mutations.some((m) => m.target !== shadowHost && !m.target.closest?.("#morphweb-shadow-host"));
      if (!relevant) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        schedulePositionTrackedBoxes();
        const context = extractPageContext();
        if (liveScreenMode !== "off") {
          const errors = context.visibleErrors || [];
          const signature = errors.map((e) => e.text).join("|");
          if (errors.length > 0 && signature !== lastErrorSignature) {
            lastErrorSignature = signature;
            window.parent.postMessage({ type: "morphweb:error-detected", errors }, "*");
          } else if (errors.length === 0) {
            lastErrorSignature = "";
          }
        }
        const sig = `${context.url}|${context.sections.length}|${context.forms.length}|${context.buttons.length}`;
        if (sig !== lastContextSignature) {
          lastContextSignature = sig;
          window.parent.postMessage({ type: "morphweb:page-ready", context }, "*");
        }
      }, 350);
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-invalid"] });
    }
  }

  function init() {
    injectHostPageHelpers();
    ensureShadowOverlay();
    document.documentElement.classList.toggle("morphweb-privacy-shield", Boolean(accessibilityState.privacyShield));
    setLiveScreenMode("screening", "Analyzing Page…");
    notifyParentReady(true);
    startObserver();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
