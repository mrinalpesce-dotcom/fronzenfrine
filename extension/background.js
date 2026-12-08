const BACKEND_URL = "http://localhost:5173";
let targetTabId = null;

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

async function postToRelay(endpoint, body) {
  try {
    await fetch(`${BACKEND_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // Backend may not be running yet
  }
}

async function sendToTab(tabId, payload) {
  const attempt = () =>
    new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, payload, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
          return;
        }
        resolve({ ok: true, data: resp });
      });
    });

  let res = await attempt();
  if (!res.ok && /Receiving end does not exist|Could not establish connection/i.test(res.error || "")) {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
      res = await attempt();
    } catch {
      // Tab may be a restricted chrome:// or edge:// page
    }
  }
  return res;
}

async function resolveTargetTabId() {
  if (targetTabId !== null) {
    try {
      const t = await chrome.tabs.get(targetTabId);
      if (t && !t.url?.startsWith(BACKEND_URL)) return targetTabId;
    } catch {
      targetTabId = null;
    }
  }
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const active = tabs?.[0];
  if (active && active.id && !active.url?.startsWith(BACKEND_URL)) {
    targetTabId = active.id;
    return active.id;
  }
  const allTabs = await chrome.tabs.query({});
  const extTab = allTabs.find((t) => t.url && /^https?:\/\//i.test(t.url) && !t.url.startsWith(BACKEND_URL));
  if (extTab?.id) {
    targetTabId = extTab.id;
    return extTab.id;
  }
  return active?.id || null;
}

async function syncTabContext(tabId) {
  if (!tabId) return;
  const resp = await sendToTab(tabId, { type: "GET_CONTEXT" });
  if (resp.ok && resp.data?.context) {
    await postToRelay("/api/extension/context", {
      tabId,
      eventType: "context",
      context: resp.data.context,
    });
  }
}

async function connectCommandStream() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/extension/command-stream`);
    if (!res.ok || !res.body) throw new Error("Stream unavailable");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() || "";

      for (const block of blocks) {
        const dataLine = block.split("\n").find((l) => l.startsWith("data:"));
        if (!dataLine) continue;
        try {
          const cmd = JSON.parse(dataLine.slice(5).trim());
          await handleRelayCommand(cmd);
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
  } catch {
    // Reconnect quietly
  }
  setTimeout(connectCommandStream, 4000);
}

async function handleRelayCommand(cmd) {
  if (!cmd || !cmd.type) return;
  if (cmd.type === "OPEN_TAB" && cmd.url) {
    const tab = await chrome.tabs.create({ url: cmd.url, active: true });
    targetTabId = tab.id;
    return;
  }
  const tabId = await resolveTargetTabId();
  if (!tabId) return;
  if (cmd.type === "EXECUTE_ACTIONS") {
    await sendToTab(tabId, { type: "EXECUTE_ACTIONS", actions: cmd.actions || [] });
  } else if (cmd.type === "PICK_ELEMENT") {
    await sendToTab(tabId, { type: "PICK_ELEMENT", enabled: Boolean(cmd.enabled) });
  } else if (cmd.type === "RESCAN") {
    await syncTabContext(tabId);
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url && /^https?:\/\//i.test(tab.url) && !tab.url.startsWith(BACKEND_URL)) {
    targetTabId = tabId;
    setTimeout(() => syncTabContext(tabId), 350);
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, (tab) => {
    if (tab?.url && /^https?:\/\//i.test(tab.url) && !tab.url.startsWith(BACKEND_URL)) {
      targetTabId = tabId;
      syncTabContext(tabId);
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object") return;

  if (message.target === "tab") {
    resolveTargetTabId().then(async (tabId) => {
      if (message.payload?.type === "NAVIGATE_TAB" && message.payload.url) {
        try {
          if (tabId) {
            const updated = await chrome.tabs.update(tabId, { url: message.payload.url, active: true });
            targetTabId = updated.id;
            sendResponse({ ok: true, tabId: updated.id });
          } else {
            const created = await chrome.tabs.create({ url: message.payload.url, active: true });
            targetTabId = created.id;
            sendResponse({ ok: true, tabId: created.id });
          }
        } catch (err) {
          sendResponse({ ok: false, error: err.message });
        }
        return;
      }
      if (!tabId) {
        sendResponse({ ok: false, error: "No active website tab." });
        return;
      }
      sendToTab(tabId, message.payload).then(sendResponse);
    });
    return true;
  }

  if (
    message.type === "MORPHWEB_CONTEXT_UPDATE" ||
    message.type === "MORPHWEB_ERROR_UPDATE" ||
    message.type === "MORPHWEB_ELEMENT_PICKED" ||
    message.type === "MORPHWEB_USER_ACTIVITY"
  ) {
    if (sender.tab?.id && sender.tab.url && !sender.tab.url.startsWith(BACKEND_URL)) {
      targetTabId = sender.tab.id;
      postToRelay("/api/extension/context", {
        tabId: sender.tab.id,
        eventType: message.type,
        context: message.context || null,
        errors: message.errors || [],
        element: message.element || null,
      });
    }
    chrome.runtime.sendMessage(message).catch(() => {});
  }
});

setInterval(() => postToRelay("/api/extension/heartbeat", {}), 15000);
postToRelay("/api/extension/heartbeat", {});
connectCommandStream();
