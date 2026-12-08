(() => {
  if (window.__morphExtInjected) return;
  window.__morphExtInjected = true;

  const SEC_ATTR = "data-morph-id";
  const EL_ATTR = "data-morph-el";

  let shadowHost = null;
  let shadowRoot = null;
  let spotlightLayer = null;
  let pickerBox = null;
  let pickerMode = false;
  let tracked = [];
  let resizeObserver = null;
  let lastErrSig = "";
  let lastCtxSig = "";
  let userTypingUntil = 0;

  function cleanText(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el === shadowHost || el.closest?.("#morphweb-ext-shadow-host")) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 16 || r.height < 14) return false;
    const st = window.getComputedStyle(el);
    return st.display !== "none" && st.visibility !== "hidden" && st.opacity !== "0";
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

  function getLabel(el, labelMap = null) {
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

  function ensureShadow() {
    if (shadowHost && shadowHost.isConnected && shadowRoot) return shadowRoot;
    shadowHost = document.createElement("div");
    shadowHost.id = "morphweb-ext-shadow-host";
    shadowHost.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647;margin:0;padding:0;border:0;";
    shadowRoot = shadowHost.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      @keyframes morphArrowBounce { 0%,100%{transform:translate(0,0)} 50%{transform:translate(5px,5px)} }
      @keyframes morphBlueGlow { 0%,100%{box-shadow:0 0 0 3px rgba(59,130,246,0.32),0 0 24px rgba(56,189,248,0.45)} 50%{box-shadow:0 0 0 6px rgba(56,189,248,0.55),0 0 36px rgba(37,99,235,0.68)} }
      .edge { position:fixed; inset:0; pointer-events:none; box-shadow:inset 0 0 12px 2px rgba(56,189,248,0.38); }
      .layer { position:fixed; inset:0; pointer-events:none; }
      .box { position:fixed; border:2.5px solid #2563eb; background:rgba(56,189,248,0.08); border-radius:10px; animation:morphBlueGlow 2s ease-in-out infinite; transition:top .14s ease,left .14s ease,width .14s ease,height .14s ease; }
      .box.error-red { border-color:#dc2626; background:rgba(239,68,68,0.09); box-shadow:0 0 0 4px rgba(239,68,68,0.24); animation:none; }
      .box.ambiguous { border-style:dashed; border-color:#0284c7; animation:none; }
      .callout { position:absolute; top:-40px; left:-4px; display:inline-flex; align-items:center; gap:6px; pointer-events:none; }
      .callout.below { top:calc(100% + 10px); left:0; }
      .arrow { width:24px; height:24px; animation:morphArrowBounce 1.15s ease-in-out infinite; }
      .badge { background:linear-gradient(135deg,#1d4ed8,#0284c7); color:#fff; font:bold 11px/1.2 Arial,sans-serif; padding:5px 11px; border-radius:999px; white-space:nowrap; box-shadow:0 6px 18px rgba(37,99,235,0.35); }
      .box.error-red .badge { background:linear-gradient(135deg,#dc2626,#b91c1c); }
      .tip { position:absolute; top:calc(100% + 8px); left:0; max-width:270px; background:#0f172a; color:#f8fafc; border:1px solid rgba(56,189,248,0.5); border-radius:10px; padding:7px 11px; font:12px/1.4 Arial,sans-serif; pointer-events:none; }
      .picker { position:fixed; border:2px dashed #0284c7; background:rgba(14,165,233,0.12); border-radius:8px; pointer-events:none; }
    `;
    const edgeEl = document.createElement("div");
    edgeEl.className = "edge";
    spotlightLayer = document.createElement("div");
    spotlightLayer.className = "layer";
    shadowRoot.append(style, edgeEl, spotlightLayer);
    (document.body || document.documentElement).appendChild(shadowHost);
    return shadowRoot;
  }

  function extractContext() {
    const labelMap = buildLabelMap();
    const headings = [];
    document.querySelectorAll("h1, h2, h3").forEach((h) => {
      if (isVisible(h)) {
        const txt = cleanText(h.textContent);
        if (txt) headings.push(txt.slice(0, 90));
      }
    });

    const sections = [];
    const seenSecs = new Set();
    let sCount = 1;
    let eCount = 1;

    function addSection(el) {
      if (!isVisible(el) || seenSecs.has(el)) return;
      const text = cleanText(el.textContent);
      if (text.length < 20) return;
      if (el.tagName === "MAIN" && el.querySelectorAll("section, article, form").length >= 2) return;
      seenSecs.add(el);
      let id = el.getAttribute(SEC_ATTR);
      if (!id) {
        id = "morph-sec-" + sCount++;
        el.setAttribute(SEC_ATTR, id);
      }
      const h = el.querySelector("h1, h2, h3, h4, legend, strong, summary");
      sections.push({
        id,
        tag: el.tagName.toLowerCase(),
        heading: h ? cleanText(h.textContent).slice(0, 90) : el.getAttribute("aria-label") || el.tagName.toLowerCase(),
        textPreview: text.slice(0, 360),
      });
    }

    document
      .querySelectorAll("main section, section, article, form, [role='region'], [role='main'], .card, .service-card, .panel")
      .forEach(addSection);

    if (sections.length < 2) {
      document.querySelectorAll("h1, h2, h3").forEach((h) => {
        const container = h.closest("div, section, article, main") || h.parentElement;
        if (container && container !== document.body && container !== document.documentElement) {
          addSection(container);
        }
      });
    }
    if (sections.length === 0 && document.body) {
      const mainEl = document.querySelector("main") || document.body;
      const text = cleanText(mainEl.textContent);
      if (text.length >= 20) {
        let id = mainEl.getAttribute(SEC_ATTR);
        if (!id) {
          id = "morph-sec-" + sCount++;
          mainEl.setAttribute(SEC_ATTR, id);
        }
        sections.push({
          id,
          tag: mainEl.tagName.toLowerCase(),
          heading: document.title || "Main Content",
          textPreview: text.slice(0, 360),
        });
      }
    }

    const forms = [];
    document.querySelectorAll("input, select, textarea").forEach((field) => {
      if (!isVisible(field)) return;
      const type = (field.getAttribute("type") || field.tagName).toLowerCase();
      if (type === "hidden") return;
      let id = field.getAttribute(EL_ATTR);
      if (!id) {
        id = "morph-el-" + eCount++;
        field.setAttribute(EL_ATTR, id);
      }
      const sec = field.closest(`[${SEC_ATTR}]`);
      forms.push({
        id,
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
        label: getLabel(field, labelMap).slice(0, 80),
        type,
        required: field.required || field.getAttribute("aria-required") === "true",
        placeholder: cleanText(field.getAttribute("placeholder") || ""),
        validationMessage: cleanText(field.validationMessage || ""),
      });
    });

    const buttons = [];
    document.querySelectorAll("button, a[href], input[type='submit'], input[type='button'], [role='button'], [role='link']").forEach((btn) => {
      if (!isVisible(btn)) return;
      const label = getLabel(btn, labelMap);
      if (!label) return;
      let id = btn.getAttribute(EL_ATTR);
      if (!id) {
        id = "morph-el-" + eCount++;
        btn.setAttribute(EL_ATTR, id);
      }
      const sec = btn.closest(`[${SEC_ATTR}]`);
      buttons.push({
        id,
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
        label: label.slice(0, 70),
        kind: btn.tagName.toLowerCase() === "a" || btn.getAttribute("role") === "link" ? "link" : "button",
        href: btn.tagName.toLowerCase() === "a" ? btn.getAttribute("href") || "" : "",
      });
    });

    const visibleErrors = [];
    document.querySelectorAll('[role="alert"], .error, .error-banner, .invalid-feedback, [aria-invalid="true"]').forEach((node) => {
      if (!isVisible(node)) return;
      const text = cleanText(node.textContent || node.validationMessage || "");
      if (!text) return;
      const sec = node.closest(`[${SEC_ATTR}]`);
      visibleErrors.push({ sectionId: sec ? sec.getAttribute(SEC_ATTR) : "", elementId: node.getAttribute(EL_ATTR) || "", text });
    });

    const active = document.activeElement;
    let focusedElement = null;
    if (active && active !== document.body && isVisible(active)) {
      const sec = active.closest(`[${SEC_ATTR}]`);
      focusedElement = {
        id: active.getAttribute(EL_ATTR) || "",
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
        tag: active.tagName.toLowerCase(),
        role: active.getAttribute("role") || active.tagName.toLowerCase(),
        label: getLabel(active, labelMap),
      };
    }

    return {
      url: window.location.href,
      title: document.title,
      headings: headings.slice(0, 18),
      sections: sections.slice(0, 25),
      forms: forms.slice(0, 35),
      buttons: buttons.slice(0, 35),
      visibleErrors: visibleErrors.slice(0, 6),
      focusedElement,
    };
  }

  function clearHighlights() {
    tracked = [];
    if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
    if (spotlightLayer) spotlightLayer.innerHTML = "";
  }

  function labelsCompatible(elLabel, hint) {
    if (!hint) return true;
    const lbl = cleanText(elLabel).toLowerCase();
    if (!lbl) return false;
    if (lbl.includes(hint) || hint.includes(lbl)) return true;
    const words = hint.split(/\s+/).filter((w) => w.length >= 3);
    return words.length === 0 || words.some((w) => lbl.includes(w));
  }

  function resolveTargetWithConfidence(target = {}) {
    if (!target || typeof target !== "object") return { status: "not_found" };
    const hint = cleanText(target.accessibleName || target.labelHint || "").toLowerCase();
    if (target.elementId) {
      const el = document.querySelector(`[${EL_ATTR}="${CSS.escape(target.elementId)}"]`);
      if (el && isVisible(el) && labelsCompatible(getLabel(el), hint)) {
        return { status: "matched", element: el, confidence: 1.0 };
      }
    }
    if (hint) {
      const words = hint.split(/\s+/).filter((w) => w.length >= 3);
      const scored = [];
      document.querySelectorAll("button, a[href], input, select, textarea, [role='button'], [role='link']").forEach((cand) => {
        if (!isVisible(cand)) return;
        const lbl = getLabel(cand).toLowerCase();
        if (!lbl) return;
        let score = 0;
        if (lbl === hint) score = 0.96;
        else if (lbl.startsWith(hint) || hint.startsWith(lbl)) score = 0.85;
        else if (lbl.includes(hint) || hint.includes(lbl)) score = 0.74;
        else if (words.length > 0) {
          const hits = words.filter((w) => lbl.includes(w)).length;
          if (hits > 0) score = 0.45 + 0.3 * (hits / words.length);
        }
        if (score >= 0.45) {
          const sec = cand.closest(`[${SEC_ATTR}]`);
          scored.push({ element: cand, score, id: cand.getAttribute(EL_ATTR) || "", sectionId: sec ? sec.getAttribute(SEC_ATTR) : "", label: getLabel(cand), tag: cand.tagName.toLowerCase() });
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
      if (sec && isVisible(sec)) return { status: "matched", element: sec, confidence: 0.7 };
    }
    return { status: "not_found" };
  }

  function positionBoxes() {
    tracked.forEach(({ el, box, callout }) => {
      if (!el.isConnected) return;
      const r = el.getBoundingClientRect();
      const top = r.top - 5;
      box.style.top = top + "px";
      box.style.left = Math.max(4, r.left - 5) + "px";
      box.style.width = Math.max(24, r.width + 10) + "px";
      box.style.height = Math.max(18, r.height + 10) + "px";
      if (callout) callout.classList.toggle("below", top < 46);
    });
  }

  function createArrowSvg(isErr) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 28 28");
    svg.setAttribute("class", "arrow");
    const p = document.createElementNS(svgNS, "path");
    p.setAttribute("d", "M4 4 L21 21 M21 21 L21 10 M21 21 L10 21");
    p.setAttribute("stroke", isErr ? "#ef4444" : "#38bdf8");
    p.setAttribute("stroke-width", "3.2");
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    p.setAttribute("fill", "none");
    svg.appendChild(p);
    return svg;
  }

  function ensureBox(el, style) {
    ensureShadow();
    let entry = tracked.find((t) => t.el === el);
    if (!entry) {
      const box = document.createElement("div");
      box.className = "box" + (style === "error-red" ? " error-red" : style === "ambiguous" ? " ambiguous" : "");
      spotlightLayer.appendChild(box);
      if (!resizeObserver && window.ResizeObserver) resizeObserver = new ResizeObserver(positionBoxes);
      if (resizeObserver) resizeObserver.observe(el);
      entry = { el, box, callout: null, tip: null };
      tracked.push(entry);
    }
    return entry;
  }

  function executeActionPlan(actions) {
    if (!Array.isArray(actions)) return { ok: true };
    ensureShadow();
    let lastEl = null;

    for (const act of actions) {
      if (!act) continue;
      if (act.type === "CLEAR_HIGHLIGHT" || act.type === "PAUSE_GUIDANCE") {
        clearHighlights();
        continue;
      }
      if (act.target) {
        const res = resolveTargetWithConfidence(act.target);
        if (res.status === "ambiguous") {
          clearHighlights();
          res.candidates.forEach((cand, i) => {
            const entry = ensureBox(cand.element, "ambiguous");
            const callout = document.createElement("div");
            callout.className = "callout";
            const badge = document.createElement("div");
            badge.className = "badge";
            badge.textContent = `Option ${i + 1}: ${cand.label.slice(0, 22)}`;
            callout.appendChild(badge);
            entry.box.appendChild(callout);
            entry.callout = callout;
          });
          positionBoxes();
          return { ok: false, status: "ambiguous", candidates: res.candidates.map((c) => ({ id: c.id, sectionId: c.sectionId, label: c.label })) };
        }
        if (res.status === "not_found") {
          return { ok: false, status: "not_found" };
        }
        lastEl = res.element;
      }
      if (!lastEl) continue;

      if (act.type === "SCROLL_TO_ELEMENT" && Date.now() > userTypingUntil) {
        lastEl.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      } else if (act.type === "HIGHLIGHT_ELEMENT") {
        ensureBox(lastEl, act.style);
      } else if (act.type === "SHOW_ARROW") {
        const entry = ensureBox(lastEl, act.style);
        if (!entry.callout) {
          const callout = document.createElement("div");
          callout.className = "callout";
          const badge = document.createElement("div");
          badge.className = "badge";
          badge.textContent = act.label || "Here";
          callout.append(createArrowSvg(entry.box.classList.contains("error-red")), badge);
          entry.box.appendChild(callout);
          entry.callout = callout;
        }
      } else if (act.type === "SHOW_TOOLTIP" && act.message) {
        const entry = ensureBox(lastEl, act.style);
        if (!entry.tip) {
          const tip = document.createElement("div");
          tip.className = "tip";
          tip.textContent = act.message;
          entry.box.appendChild(tip);
          entry.tip = tip;
        } else {
          entry.tip.textContent = act.message;
        }
      }
    }
    positionBoxes();
    setTimeout(positionBoxes, 300);
    return { ok: true, status: "matched" };
  }

  let posRaf = 0;
  function schedulePositionBoxes() {
    if (tracked.length === 0 || posRaf) return;
    posRaf = requestAnimationFrame(() => {
      posRaf = 0;
      positionBoxes();
    });
  }

  function pushContextIfChanged(force = false, preExtractedCtx = null) {
    const ctx = preExtractedCtx || extractContext();
    const sig = `${ctx.url}|${ctx.sections.length}|${ctx.forms.length}|${ctx.buttons.length}`;
    if (!force && sig === lastCtxSig) return;
    lastCtxSig = sig;
    chrome.runtime.sendMessage({ type: "MORPHWEB_CONTEXT_UPDATE", context: ctx }).catch(() => {});
  }

  document.addEventListener("input", () => { userTypingUntil = Date.now() + 2500; }, true);
  window.addEventListener("scroll", schedulePositionBoxes, { passive: true, capture: true });
  window.addEventListener("resize", schedulePositionBoxes);
  window.addEventListener("popstate", () => setTimeout(() => pushContextIfChanged(true), 200));
  window.addEventListener("hashchange", () => setTimeout(() => pushContextIfChanged(true), 200));

  ["pushState", "replaceState"].forEach((fn) => {
    const orig = history[fn];
    history[fn] = function () {
      const ret = orig.apply(this, arguments);
      setTimeout(() => pushContextIfChanged(true), 220);
      return ret;
    };
  });

  let pickerRaf = 0;
  document.addEventListener("mousemove", (e) => {
    if (!pickerMode || pickerRaf) return;
    const target = e.target;
    pickerRaf = requestAnimationFrame(() => {
      pickerRaf = 0;
      if (!pickerMode || !isVisible(target)) return;
      ensureShadow();
      if (!pickerBox) {
        pickerBox = document.createElement("div");
        pickerBox.className = "picker";
        shadowRoot.appendChild(pickerBox);
      }
      const r = target.getBoundingClientRect();
      pickerBox.style.top = r.top - 2 + "px";
      pickerBox.style.left = r.left - 2 + "px";
      pickerBox.style.width = r.width + 4 + "px";
      pickerBox.style.height = r.height + 4 + "px";
    });
  }, true);

  document.addEventListener("click", (e) => {
    if (!pickerMode) {
      const sec = e.target.closest?.(`[${SEC_ATTR}]`);
      chrome.runtime.sendMessage({
        type: "MORPHWEB_USER_ACTIVITY",
        eventType: "click",
        elementId: e.target.getAttribute?.(EL_ATTR) || "",
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
      }).catch(() => {});
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    pickerMode = false;
    document.body.style.cursor = "";
    if (pickerBox) { pickerBox.remove(); pickerBox = null; }
    const sec = e.target.closest(`[${SEC_ATTR}]`);
    chrome.runtime.sendMessage({
      type: "MORPHWEB_ELEMENT_PICKED",
      element: {
        id: e.target.getAttribute(EL_ATTR) || "",
        sectionId: sec ? sec.getAttribute(SEC_ATTR) : "",
        tag: e.target.tagName.toLowerCase(),
        label: getLabel(e.target),
        text: cleanText(e.target.innerText || "").slice(0, 160),
      },
      context: extractContext(),
    }).catch(() => { });
  }, true);

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return;
    if (msg.type === "GET_CONTEXT") {
      ensureShadow();
      sendResponse({ context: extractContext() });
    } else if (msg.type === "EXECUTE_ACTIONS") {
      sendResponse(executeActionPlan(msg.actions || []));
    } else if (msg.type === "PICK_ELEMENT") {
      pickerMode = Boolean(msg.enabled);
      document.body.style.cursor = pickerMode ? "crosshair" : "";
      if (!pickerMode && pickerBox) { pickerBox.remove(); pickerBox = null; }
      sendResponse({ ok: true });
    } else if (msg.type === "CLEAR_HIGHLIGHT") {
      clearHighlights();
      sendResponse({ ok: true });
    }
  });

  let mutationTimer = null;
  const observer = new MutationObserver((mutations) => {
    const relevant = mutations.some((m) => m.target !== shadowHost && !m.target.closest?.("#morphweb-ext-shadow-host"));
    if (!relevant) return;
    clearTimeout(mutationTimer);
    mutationTimer = setTimeout(() => {
      schedulePositionBoxes();
      const ctx = extractContext();
      const sig = ctx.visibleErrors.map((e) => e.text).join("|");
      if (ctx.visibleErrors.length > 0 && sig !== lastErrSig) {
        lastErrSig = sig;
        chrome.runtime.sendMessage({ type: "MORPHWEB_ERROR_UPDATE", errors: ctx.visibleErrors, context: ctx }).catch(() => { });
      } else if (ctx.visibleErrors.length === 0) {
        lastErrSig = "";
      }
      pushContextIfChanged(false, ctx);
    }, 300);
  });
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-invalid"] });
  }
})();
