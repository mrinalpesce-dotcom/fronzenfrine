const BACKEND_URL = "http://localhost:5173";
const messagesEl = document.getElementById("messages");
const tabInfoEl = document.getElementById("tabInfo");
const providerBadgeEl = document.getElementById("providerBadge");
const portalBadgeEl = document.getElementById("portalBadge");
const langSelectEl = document.getElementById("langSelect");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const scanBtn = document.getElementById("scanBtn");

let currentContext = { url: "", title: "", headings: [], sections: [], forms: [], buttons: [], visibleErrors: [] };
let history = [];
let lastScreenedUrl = "";
let lastErrorNotified = "";
let statusLoaded = false;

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

function addMsg(role, text, actions = [], citations = []) {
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
  if (Array.isArray(actions) && actions.length > 0) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hl-btn";
    const arrow = actions.find((a) => a.type === "SHOW_ARROW");
    btn.textContent = `➜ ${arrow?.label || "Highlight on tab"}`;
    btn.addEventListener("click", () => {
      chrome.runtime.sendMessage({ target: "tab", payload: { type: "EXECUTE_ACTIONS", actions } });
    });
    div.appendChild(document.createElement("br"));
    div.appendChild(btn);
  }
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function scanActiveTab(autoGreet = false) {
  if (!statusLoaded) {
    statusLoaded = true;
    refreshStatus();
  }
  chrome.runtime.sendMessage({ target: "tab", payload: { type: "GET_CONTEXT" } }, async (resp) => {
    if (!resp?.ok || !resp.data?.context) {
      tabInfoEl.textContent = "Disconnected — reload the government tab.";
      portalBadgeEl.textContent = "Portal: —";
      return;
    }
    currentContext = resp.data.context;
    tabInfoEl.textContent = `${currentContext.title || currentContext.url} (${currentContext.sections.length} sections)`;
    try {
      const pRes = await fetch(`${BACKEND_URL}/api/portal-detect?url=${encodeURIComponent(currentContext.url)}&title=${encodeURIComponent(currentContext.title)}`);
      const p = await pRes.json();
      portalBadgeEl.textContent = p.portalId ? `Portal: ${p.portalId}` : "Portal: General";
    } catch {
      portalBadgeEl.textContent = "Portal: —";
    }
    if (autoGreet && currentContext.url !== lastScreenedUrl) {
      lastScreenedUrl = currentContext.url;
      await askCopilot("Analyze this tab and tell me how you can help.", "screen", true);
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
      addMsg("bot", `AI Error: ${data.error || "Failed to reach Gemini"}`);
      return;
    }
    history.push({ role: "assistant", content: data.answer });
    addMsg("bot", data.answer, data.actions || [], data.citations || []);
    if (data.actions?.length) {
      chrome.runtime.sendMessage({ target: "tab", payload: { type: "EXECUTE_ACTIONS", actions: data.actions } });
    }
  } catch (err) {
    addMsg("bot", `Could not connect to MorphWeb server at ${BACKEND_URL}: ${err.message}`);
  }
}

scanBtn.addEventListener("click", () => scanActiveTab(true));
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = chatInput.value.trim();
  if (!q) return;
  chatInput.value = "";
  askCopilot(q);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "MORPHWEB_ERROR_UPDATE" && msg.errors?.length) {
    const sig = msg.errors.map((e) => e.text).join("|");
    if (sig === lastErrorNotified) return;
    lastErrorNotified = sig;
    currentContext = msg.context || currentContext;
    askCopilot(`Error detected: ${msg.errors[0].text}`, "error_diagnosis", true);
  } else if (msg?.type === "MORPHWEB_ELEMENT_PICKED" && msg.element) {
    currentContext = msg.context || currentContext;
    askCopilot(`What is this element: ${msg.element.label || msg.element.tag}?`, "explain_element", false);
  }
});

scanActiveTab(true);
