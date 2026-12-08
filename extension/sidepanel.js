const BACKEND_URL = "http://localhost:5173";
const messagesEl = document.getElementById("messages");
const tabInfoEl = document.getElementById("tabInfo");
const providerBadgeEl = document.getElementById("providerBadge");
const portalBadgeEl = document.getElementById("portalBadge");
const langSelectEl = document.getElementById("langSelect");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const scanBtn = document.getElementById("scanBtn");
const pickBtn = document.getElementById("pickBtn");
const clearBtn = document.getElementById("clearBtn");
const urlForm = document.getElementById("urlForm");
const urlInput = document.getElementById("urlInput");

const walkthroughBar = document.getElementById("walkthroughBar");
const wtStepText = document.getElementById("wtStepText");
const wtFill = document.getElementById("wtFill");
const wtPrevBtn = document.getElementById("wtPrevBtn");
const wtNextBtn = document.getElementById("wtNextBtn");
const wtPauseBtn = document.getElementById("wtPauseBtn");
const wtRepeatBtn = document.getElementById("wtRepeatBtn");
const wtEndBtn = document.getElementById("wtEndBtn");

let currentContext = { url: "", title: "", headings: [], sections: [], forms: [], buttons: [], visibleErrors: [] };
let history = [];
let lastScreenedUrl = "";
let lastErrorNotified = "";
let statusLoaded = false;
let pickerActive = false;
let guidePaused = false;
let activeWalkthrough = { steps: [], currentIndex: 0, completed: new Set(), syncFn: null };

async function refreshStatus() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/config`);
    const cfg = await res.json();
    providerBadgeEl.textContent = cfg.connected ? `Gemini: ${cfg.model}` : "Gemini: Key Missing";
    providerBadgeEl.style.color = cfg.connected ? "#166534" : "#991b1b";
  } catch {
    providerBadgeEl.textContent = "Server Disconnected";
    providerBadgeEl.style.color = "#991b1b";
  }
}

function executeOnTab(actions) {
  if (!Array.isArray(actions) || actions.length === 0) return;
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "EXECUTE_ACTIONS", actions } });
}

function updateWalkthroughBar() {
  const total = activeWalkthrough.steps.length;
  if (total === 0) {
    walkthroughBar.hidden = true;
    return;
  }
  walkthroughBar.hidden = false;
  const idx = activeWalkthrough.currentIndex;
  wtStepText.textContent = guidePaused ? `Paused · Step ${idx + 1} of ${total}` : `Step ${idx + 1} of ${total}`;
  wtFill.style.width = `${Math.round(((idx + 1) / total) * 100)}%`;
  wtPauseBtn.textContent = guidePaused ? "▶ Resume" : "⏸ Pause";
}

function activateWalkthroughStep(index, shouldHighlight = true) {
  const steps = activeWalkthrough.steps;
  if (!steps.length) return;
  activeWalkthrough.currentIndex = Math.max(0, Math.min(index, steps.length - 1));
  updateWalkthroughBar();
  if (activeWalkthrough.syncFn) activeWalkthrough.syncFn();
  const step = steps[activeWalkthrough.currentIndex];
  if (shouldHighlight && !guidePaused && Array.isArray(step.actions) && step.actions.length > 0) {
    executeOnTab(step.actions);
  }
}

function renderStepsCard(steps) {
  activeWalkthrough = { steps, currentIndex: 0, completed: new Set(), syncFn: null };
  const list = document.createElement("div");
  list.className = "steps-list";

  const cards = steps.map((st, idx) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "step-card";
    const head = document.createElement("div");
    head.className = "step-head";
    const title = document.createElement("span");
    title.textContent = st.title || `Step ${idx + 1}`;
    const num = document.createElement("span");
    num.className = "step-num";
    head.append(title, num);

    const detail = document.createElement("div");
    detail.className = "step-detail";
    detail.textContent = st.detail || "";

    card.append(head, detail);
    card.addEventListener("click", () => {
      guidePaused = false;
      activateWalkthroughStep(idx, true);
    });
    list.appendChild(card);
    return { card, num };
  });

  activeWalkthrough.syncFn = () => {
    cards.forEach(({ card, num }, i) => {
      const isAct = i === activeWalkthrough.currentIndex;
      const isDone = activeWalkthrough.completed.has(i);
      card.classList.toggle("active", isAct);
      card.classList.toggle("done", isDone && !isAct);
      num.textContent = isDone && !isAct ? "✓ Done" : `Step ${i + 1}`;
    });
  };
  activateWalkthroughStep(0, true);
  return list;
}

function buildLocalSectionSteps(ctx) {
  return (ctx.sections || []).slice(0, 6).map((sec, idx) => ({
    stepNumber: idx + 1,
    title: sec.heading || `Section ${idx + 1}`,
    detail: (sec.textPreview || "").slice(0, 140),
    sectionId: sec.id,
    elementId: "",
    actions: [
      { type: "CLEAR_HIGHLIGHT" },
      { type: "SCROLL_TO_ELEMENT", target: { sectionId: sec.id } },
      { type: "HIGHLIGHT_ELEMENT", target: { sectionId: sec.id }, style: "blue-glow" },
      { type: "SHOW_ARROW", target: { sectionId: sec.id }, label: `Step ${idx + 1}` },
    ],
  }));
}

function addMsg(role, text, { actions = [], steps = [], checklist = [], citations = [], suggestedQuestions = [] } = {}) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;

  citations.slice(0, 2).forEach((c) => {
    if (!c?.sourceUrl) return;
    const a = document.createElement("a");
    a.className = "cite";
    a.href = c.sourceUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = `${c.sourceTitle || c.sourceUrl} ↗`;
    div.appendChild(a);
  });

  if (Array.isArray(checklist) && checklist.length > 0) {
    const ul = document.createElement("div");
    ul.style.cssText = "margin-top:6px;font-size:11.5px;color:#334155;";
    checklist.forEach((item) => {
      const row = document.createElement("div");
      row.textContent = `☐ ${item}`;
      ul.appendChild(row);
    });
    div.appendChild(ul);
  }

  if (Array.isArray(steps) && steps.length > 0) {
    div.appendChild(renderStepsCard(steps));
  } else if (Array.isArray(actions) && actions.length > 0) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hl-btn";
    const arrow = actions.find((a) => a.type === "SHOW_ARROW");
    btn.textContent = `➜ ${arrow?.label || "Highlight on tab"}`;
    btn.addEventListener("click", () => executeOnTab(actions));
    div.appendChild(document.createElement("br"));
    div.appendChild(btn);
  }

  if (Array.isArray(suggestedQuestions) && suggestedQuestions.length > 0) {
    const chips = document.createElement("div");
    chips.className = "chips";
    suggestedQuestions.forEach((q) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip-btn";
      b.textContent = q;
      b.addEventListener("click", () => askCopilot(q));
      chips.appendChild(b);
    });
    div.appendChild(chips);
  }

  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function updateContextMetadata(ctx) {
  currentContext = ctx;
  if (urlInput && ctx.url) urlInput.value = ctx.url;
  tabInfoEl.textContent = `${ctx.title || ctx.url} (${ctx.sections.length} sections, ${ctx.forms.length} fields)`;
  try {
    const pRes = await fetch(`${BACKEND_URL}/api/portal-detect?url=${encodeURIComponent(ctx.url)}&title=${encodeURIComponent(ctx.title)}`);
    const p = await pRes.json();
    portalBadgeEl.textContent = p.portalId ? `Portal: ${p.portalId}` : "Portal: General";
  } catch {
    portalBadgeEl.textContent = "Portal: —";
  }
}

function scanActiveTab(autoGreet = false) {
  if (!statusLoaded) {
    statusLoaded = true;
    refreshStatus();
  }
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "GET_CONTEXT" } }, async (resp) => {
    if (!resp?.ok || !resp.data?.context) {
      tabInfoEl.textContent = "Open any http/https tab and click Scan.";
      portalBadgeEl.textContent = "Portal: —";
      return;
    }
    await updateContextMetadata(resp.data.context);
    if (autoGreet && currentContext.url !== lastScreenedUrl) {
      lastScreenedUrl = currentContext.url;
      await askCopilot("Analyze this tab and give me a step-by-step walkthrough of what I can do here.", "screen", true);
    }
  });
}

async function askCopilot(text, mode = "explain", silentUser = false) {
  if (!silentUser) addMsg("user", text);
  history.push({ role: "user", content: text });
  try {
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: history,
        pageContext: currentContext,
        mode,
        targetLanguage: langSelectEl.value || "English",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const localSteps = buildLocalSectionSteps(currentContext);
      addMsg("bot", `AI Error: ${data.error || "Failed to reach Gemini"}\n\nShowing crawled page sections for local walkthrough:`, {
        steps: localSteps,
      });
      return;
    }
    history.push({ role: "assistant", content: data.answer });
    addMsg("bot", data.answer, {
      actions: data.actions || [],
      steps: data.steps || [],
      checklist: data.checklist || [],
      citations: data.citations || [],
      suggestedQuestions: data.suggestedQuestions || [],
    });
    if ((!data.steps || data.steps.length === 0) && data.actions?.length) {
      executeOnTab(data.actions);
    }
  } catch (err) {
    const localSteps = buildLocalSectionSteps(currentContext);
    addMsg("bot", `Could not connect to MorphWeb server at ${BACKEND_URL}: ${err.message}\n\nShowing crawled page sections:`, {
      steps: localSteps,
    });
  }
}

urlForm.addEventListener("submit", (e) => {
  e.preventDefault();
  let target = urlInput.value.trim();
  if (!target) return;
  if (!/^https?:\/\//i.test(target)) {
    target = target.includes(".") && !target.includes(" ")
      ? `https://${target}`
      : `https://www.google.com/search?q=${encodeURIComponent(target)}`;
  }
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "NAVIGATE_TAB", url: target } }, () => {
    tabInfoEl.textContent = `Loading ${target}…`;
  });
});

pickBtn.addEventListener("click", () => {
  pickerActive = !pickerActive;
  pickBtn.setAttribute("aria-pressed", String(pickerActive));
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "PICK_ELEMENT", enabled: pickerActive } });
});

clearBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "CLEAR_HIGHLIGHT" } });
});

wtPrevBtn.addEventListener("click", () => {
  guidePaused = false;
  activateWalkthroughStep(activeWalkthrough.currentIndex - 1, true);
});
wtNextBtn.addEventListener("click", () => {
  guidePaused = false;
  const idx = activeWalkthrough.currentIndex;
  activeWalkthrough.completed.add(idx);
  if (idx < activeWalkthrough.steps.length - 1) activateWalkthroughStep(idx + 1, true);
  else {
    updateWalkthroughBar();
    if (activeWalkthrough.syncFn) activeWalkthrough.syncFn();
  }
});
wtPauseBtn.addEventListener("click", () => {
  guidePaused = !guidePaused;
  if (guidePaused) chrome.runtime.sendMessage({ target: "tab", payload: { type: "CLEAR_HIGHLIGHT" } });
  else activateWalkthroughStep(activeWalkthrough.currentIndex, true);
  updateWalkthroughBar();
});
wtRepeatBtn.addEventListener("click", () => {
  guidePaused = false;
  activateWalkthroughStep(activeWalkthrough.currentIndex, true);
});
wtEndBtn.addEventListener("click", () => {
  activeWalkthrough = { steps: [], currentIndex: 0, completed: new Set(), syncFn: null };
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "CLEAR_HIGHLIGHT" } });
  updateWalkthroughBar();
});

scanBtn.addEventListener("click", () => {
  lastScreenedUrl = "";
  scanActiveTab(true);
});

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = chatInput.value.trim();
  if (!q) return;
  chatInput.value = "";
  if (activeWalkthrough.steps.length > 0 && /^(done|next|next step)$/i.test(q)) {
    wtNextBtn.click();
    return;
  }
  askCopilot(q);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "MORPHWEB_CONTEXT_UPDATE" && msg.context) {
    const newUrl = msg.context.url;
    updateContextMetadata(msg.context);
    if (newUrl && newUrl !== lastScreenedUrl) {
      lastScreenedUrl = newUrl;
      askCopilot("Analyze this tab and give me a step-by-step walkthrough of what I can do here.", "screen", true);
    }
  } else if (msg?.type === "MORPHWEB_ERROR_UPDATE" && msg.errors?.length) {
    const sig = msg.errors.map((e) => e.text).join("|");
    if (sig === lastErrorNotified) return;
    lastErrorNotified = sig;
    currentContext = msg.context || currentContext;
    askCopilot(`Error detected: ${msg.errors[0].text}`, "error_diagnosis", true);
  } else if (msg?.type === "MORPHWEB_ELEMENT_PICKED" && msg.element) {
    pickerActive = false;
    pickBtn.setAttribute("aria-pressed", "false");
    currentContext = msg.context || currentContext;
    askCopilot(`What is this element: ${msg.element.label || msg.element.tag}?`, "explain_element", false);
  } else if (msg?.type === "MORPHWEB_USER_ACTIVITY" && activeWalkthrough.steps.length > 0 && !guidePaused) {
    const curr = activeWalkthrough.steps[activeWalkthrough.currentIndex];
    if (curr && ((curr.elementId && curr.elementId === msg.elementId) || (curr.sectionId && curr.sectionId === msg.sectionId))) {
      wtNextBtn.click();
    }
  }
});

scanActiveTab(true);
