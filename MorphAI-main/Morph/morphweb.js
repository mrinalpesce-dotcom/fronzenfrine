(() => {
  const RECENT_STORAGE_KEY = "morphweb_recent_portals_v1";
  const TASK_SESSION_KEY = "morphweb_task_memory_v1";

  const POPULAR_SERVICES = [
    {
      portalId: "passport-seva",
      title: "Passport Seva (India)",
      url: "https://www.passportindia.gov.in/",
      snippet: "Fresh passport, renewal/re-issue, Document Advisor, and PSK appointments.",
      trustTier: "official",
      badge: "✓ Official Gov",
    },
    {
      portalId: "uidai",
      title: "UIDAI / Aadhaar",
      url: "https://uidai.gov.in/",
      snippet: "Aadhaar address update, Download e-Aadhaar, and Aadhaar Seva Kendra appointments.",
      trustTier: "official",
      badge: "✓ Official Gov",
    },
    {
      portalId: "digilocker",
      title: "DigiLocker",
      url: "https://www.digilocker.gov.in/",
      snippet: "Access Issued Documents, search official issuers, and manage verified records.",
      trustTier: "official",
      badge: "✓ Official Gov",
    },
    {
      portalId: "epfo",
      title: "EPFO Member & Passbook",
      url: "https://www.epfindia.gov.in/",
      snippet: "UAN services, Member Passbook, KYC seeding, claims, and claim status.",
      trustTier: "official",
      badge: "✓ Official Gov",
    },
    {
      portalId: "parivahan",
      title: "Parivahan (Sarathi & Vahan)",
      url: "https://parivahan.gov.in/parivahan/",
      snippet: "Learner's & Driving Licence, slot booking, RC services, and e-Challan.",
      trustTier: "official",
      badge: "✓ Official Gov",
    },
    {
      portalId: "passport-seva",
      title: "Controlled Test Suite: Passport",
      url: "/samples/portals/passport.html",
      snippet: "Repeatable test portal with registration, validation errors, and ambiguous targets.",
      trustTier: "test-portal",
      badge: "Controlled Test Portal",
    },
  ];

  const el = {
    homeView: document.getElementById("homeView"),
    workspaceView: document.getElementById("workspaceView"),
    homeSearchForm: document.getElementById("homeSearchForm"),
    homeSearchInput: document.getElementById("homeSearchInput"),
    homeGoogleFallbackBtn: document.getElementById("homeGoogleFallbackBtn"),
    homeResultsBox: document.getElementById("homeResultsBox"),
    homeResultsTitle: document.getElementById("homeResultsTitle"),
    homeResultsGoogleLink: document.getElementById("homeResultsGoogleLink"),
    homeResultsGrid: document.getElementById("homeResultsGrid"),
    clearHomeResultsBtn: document.getElementById("clearHomeResultsBtn"),
    recentSection: document.getElementById("recentSection"),
    recentGrid: document.getElementById("recentGrid"),
    clearRecentBtn: document.getElementById("clearRecentBtn"),
    popularServicesGrid: document.getElementById("popularServicesGrid"),
    homeSettingsBtn: document.getElementById("homeSettingsBtn"),
    backToHomeBtn: document.getElementById("backToHomeBtn"),
    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    searchPopover: document.getElementById("searchPopover"),
    resultsTitle: document.getElementById("resultsTitle"),
    resultsGoogleLink: document.getElementById("resultsGoogleLink"),
    resultsGrid: document.getElementById("resultsGrid"),
    closeResultsBtn: document.getElementById("closeResultsBtn"),
    privacyShieldBtn: document.getElementById("privacyShieldBtn"),
    toggleCopilotBtn: document.getElementById("toggleCopilotBtn"),
    workspaceGrid: document.getElementById("workspaceGrid"),
    workspaceResizer: document.getElementById("workspaceResizer"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    previewFrame: document.getElementById("previewFrame"),
    iframeWrap: document.getElementById("iframeWrap"),
    previewLoader: document.getElementById("previewLoader"),
    loaderStatusText: document.getElementById("loaderStatusText"),
    tabModePanel: document.getElementById("tabModePanel"),
    tabModeUrl: document.getElementById("tabModeUrl"),
    tabModeConn: document.getElementById("tabModeConn"),
    tabModeStats: document.getElementById("tabModeStats"),
    tabModeOpenBtn: document.getElementById("tabModeOpenBtn"),
    tabModeRescanBtn: document.getElementById("tabModeRescanBtn"),
    tabModeRetryEmbedBtn: document.getElementById("tabModeRetryEmbedBtn"),
    extInstallHelp: document.getElementById("extInstallHelp"),
    trustBadge: document.getElementById("trustBadge"),
    currentUrlLabel: document.getElementById("currentUrlLabel"),
    openExternalBtn: document.getElementById("openExternalBtn"),
    liveScreenBtn: document.getElementById("liveScreenBtn"),
    pickElementBtn: document.getElementById("pickElementBtn"),
    sectionsMenuBtn: document.getElementById("sectionsMenuBtn"),
    sectionCount: document.getElementById("sectionCount"),
    sectionsDropdown: document.getElementById("sectionsDropdown"),
    readingModeBtn: document.getElementById("readingModeBtn"),
    clearHighlightBtn: document.getElementById("clearHighlightBtn"),
    aiStatusLabel: document.getElementById("aiStatusLabel"),
    portalBadgeLabel: document.getElementById("portalBadgeLabel"),
    contextSourceBadge: document.getElementById("contextSourceBadge"),
    lastVerifiedBadge: document.getElementById("lastVerifiedBadge"),
    copilotLanguageSelect: document.getElementById("copilotLanguageSelect"),
    voiceOutToggle: document.getElementById("voiceOutToggle"),
    resetChatBtn: document.getElementById("resetChatBtn"),
    currentTaskName: document.getElementById("currentTaskName"),
    liveActivityLabel: document.getElementById("liveActivityLabel"),
    walkthroughControlBar: document.getElementById("walkthroughControlBar"),
    progressStepText: document.getElementById("progressStepText"),
    progressFill: document.getElementById("progressFill"),
    prevStepBtn: document.getElementById("prevStepBtn"),
    nextStepBtn: document.getElementById("nextStepBtn"),
    pauseGuideBtn: document.getElementById("pauseGuideBtn"),
    skipStepBtn: document.getElementById("skipStepBtn"),
    repeatStepBtn: document.getElementById("repeatStepBtn"),
    endWalkthroughBtn: document.getElementById("endWalkthroughBtn"),
    chatMessages: document.getElementById("chatMessages"),
    chatForm: document.getElementById("chatForm"),
    chatInput: document.getElementById("chatInput"),
    voiceInputBtn: document.getElementById("voiceInputBtn"),
    chatSendBtn: document.getElementById("chatSendBtn"),
    settingsModal: document.getElementById("settingsModal"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    modalProviderName: document.getElementById("modalProviderName"),
    modalModelName: document.getElementById("modalModelName"),
    modalProviderStatus: document.getElementById("modalProviderStatus"),
    modalGoogleCseStatus: document.getElementById("modalGoogleCseStatus"),
    modalUsageStats: document.getElementById("modalUsageStats"),
    modalEnvHelp: document.getElementById("modalEnvHelp"),
    refreshConfigBtn: document.getElementById("refreshConfigBtn"),
  };

  let providerStatus = {
    primaryProvider: "gemini",
    connected: false,
    model: "gemini-3.5-flash-lite",
    status: "missing_api_key",
    message: "Checking backend...",
    googleCseConfigured: false,
    usage: { totalRequests: 0, totalTokens: 0 },
  };

  let currentContext = { url: "", title: "", headings: [], sections: [], forms: [], buttons: [], visibleErrors: [], focusedElement: null };
  let a11yState = { readingMode: false, privacyShield: true, fontScale: 1 };
  let liveScreenEnabled = true;
  let browsingMode = "embedded";
  let extensionConnected = false;
  let guidePaused = false;
  let voiceOutEnabled = false;
  let pickerActive = false;
  let lastScreenedUrl = "";
  let lastErrorNotified = "";
  let conversationHistory = [];
  let taskMemory = loadTaskMemory();

  let activeWalkthrough = {
    steps: [],
    currentIndex: 0,
    completed: new Set(),
    syncFn: null,
  };

  function loadTaskMemory() {
    try {
      const raw = sessionStorage.getItem(TASK_SESSION_KEY);
      return raw ? JSON.parse(raw) : { currentTask: "Ready to assist", completedSteps: [] };
    } catch {
      return { currentTask: "Ready to assist", completedSteps: [] };
    }
  }

  function saveTaskMemory() {
    try {
      sessionStorage.setItem(TASK_SESSION_KEY, JSON.stringify(taskMemory));
    } catch {
      // ignore
    }
    el.currentTaskName.textContent = taskMemory.currentTask || "Ready to assist";
  }

  function getRecentPortals() {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function recordRecentPortal(portal) {
    const list = getRecentPortals().filter((p) => p.url !== portal.url);
    list.unshift(portal);
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list.slice(0, 6)));
    } catch {
      // ignore
    }
    renderRecentPortals();
  }

  function classifyUrlTrust(url) {
    if (!url || url.startsWith("/")) return { trustTier: "test-portal", badge: "Controlled Test Portal" };
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (/\.(gov\.in|nic\.in|gov|gov\.uk|gc\.ca|gov\.au)$/i.test(host)) {
        return { trustTier: "official", badge: "✓ Official Gov Source" };
      }
    } catch {
      // ignore
    }
    return { trustTier: "third-party", badge: "Unofficial / Third-Party" };
  }

  function createPortalCard(item, onOpen) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "mw-portal-card";
    const title = document.createElement("strong");
    title.textContent = item.title;
    const snippet = document.createElement("p");
    snippet.textContent = item.snippet || item.url;
    const foot = document.createElement("div");
    foot.className = "mw-portal-card-foot";
    const trust = item.badge ? { trustTier: item.trustTier, badge: item.badge } : classifyUrlTrust(item.url);
    const pill = document.createElement("span");
    pill.className = `mw-trust-pill ${trust.trustTier}`;
    pill.textContent = trust.badge;
    const openLabel = document.createElement("span");
    openLabel.style.cssText = "font-size:11.5px;font-weight:bold;color:#2563eb;";
    openLabel.textContent = "Open →";
    foot.append(pill, openLabel);
    card.append(title, snippet, foot);
    card.addEventListener("click", () => onOpen(item));
    return card;
  }

  function renderPopularPortals() {
    el.popularServicesGrid.innerHTML = "";
    POPULAR_SERVICES.forEach((item) => {
      el.popularServicesGrid.appendChild(createPortalCard(item, (p) => openPortalWorkspace(p)));
    });
  }

  function renderRecentPortals() {
    const recents = getRecentPortals();
    el.recentSection.hidden = recents.length === 0;
    el.recentGrid.innerHTML = "";
    recents.forEach((item) => {
      el.recentGrid.appendChild(createPortalCard(item, (p) => openPortalWorkspace(p)));
    });
  }

  function updateProviderUi() {
    if (providerStatus.connected) {
      el.aiStatusLabel.textContent = `Gemini Connected · ${providerStatus.model}`;
      el.aiStatusLabel.style.background = "#dcfce7";
      el.aiStatusLabel.style.color = "#166534";
    } else {
      el.aiStatusLabel.textContent = "⚠ Gemini Key Missing";
      el.aiStatusLabel.style.background = "#fee2e2";
      el.aiStatusLabel.style.color = "#991b1b";
    }

    if (el.modalProviderName) {
      el.modalProviderName.textContent = "Google Gemini API (Backend Only)";
      el.modalModelName.textContent = providerStatus.model || "gemini-2.5-flash";
      el.modalProviderStatus.textContent = providerStatus.message || providerStatus.status;
      el.modalGoogleCseStatus.textContent = providerStatus.googleCseConfigured ? "Configured (Server .env)" : "Using live web + portal URL fallback";
      el.modalUsageStats.textContent = `${providerStatus.usage?.totalRequests || 0} requests · ${providerStatus.usage?.totalTokens || 0} tokens`;
      el.modalEnvHelp.hidden = Boolean(providerStatus.connected);
    }
  }

  async function fetchServerConfig() {
    try {
      const res = await fetch("/api/config");
      if (res.ok) providerStatus = await res.json();
    } catch {
      providerStatus = { ...providerStatus, connected: false, status: "server_unreachable", message: "Backend unreachable" };
    }
    updateProviderUi();
  }

  let lastDetectedKey = "";
  let lastDetectedInfo = { portalId: null, portalName: "Unlisted Website" };

  async function detectPortalInfo(url, title) {
    const key = `${url || ""}|${title || ""}`;
    if (key === lastDetectedKey) return lastDetectedInfo;
    try {
      const res = await fetch(`/api/portal-detect?url=${encodeURIComponent(url || "")}&title=${encodeURIComponent(title || "")}`);
      if (res.ok) {
        const info = await res.json();
        lastDetectedKey = key;
        lastDetectedInfo = info;
        el.portalBadgeLabel.textContent = info.portalId ? `PORTAL: ${info.portalName.toUpperCase()}` : "PORTAL: GENERAL / UNLISTED";
        return info;
      }
    } catch {
      // ignore
    }
    return { portalId: null, portalName: "Unlisted Website" };
  }

  function showHomeView() {
    el.workspaceView.hidden = true;
    el.homeView.hidden = false;
  }

  function openPortalWorkspace(portal) {
    const url = typeof portal === "string" ? portal : portal.url;
    const title = typeof portal === "string" ? url : portal.title;
    const trust = classifyUrlTrust(url);
    recordRecentPortal({ title, url, snippet: portal.snippet || url, ...trust });
    el.homeView.hidden = true;
    el.workspaceView.hidden = false;
    el.searchPopover.hidden = true;
    loadWebsiteInPreview(url);
  }

  async function executeSearch(query, target) {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (target === "home") {
      el.homeResultsBox.hidden = false;
      el.homeResultsTitle.textContent = data.query ? `Results for "${data.query}"` : "Supported Government Portals";
      el.homeResultsGoogleLink.href = data.googleSearchUrl;
      el.homeResultsGrid.innerHTML = "";
      (data.results || []).forEach((item) => {
        el.homeResultsGrid.appendChild(createPortalCard(item, (p) => openPortalWorkspace(p)));
      });
    } else {
      el.resultsTitle.textContent = data.query ? `Search: "${data.query}"` : "Supported Portals";
      el.resultsGoogleLink.href = data.googleSearchUrl;
      el.resultsGrid.innerHTML = "";
      (data.results || []).forEach((item) => {
        el.resultsGrid.appendChild(createPortalCard(item, (p) => openPortalWorkspace(p)));
      });
      el.searchPopover.hidden = false;
    }
  }

  function postToPreview(payload) {
    if (el.previewFrame.contentWindow) {
      el.previewFrame.contentWindow.postMessage(payload, "*");
    }
  }

  function setConnectionStatus(statusText, mode = "active") {
    el.liveActivityLabel.textContent = statusText;
    if (el.loaderStatusText) el.loaderStatusText.textContent = statusText;
    if (browsingMode === "chrome-tab" && el.tabModeConn) el.tabModeConn.textContent = statusText;
    el.iframeWrap.classList.remove("is-screening", "is-live");
    if (liveScreenEnabled) {
      el.iframeWrap.classList.add(mode === "screening" ? "is-screening" : "is-live");
    }
    if (browsingMode === "embedded") {
      postToPreview({ type: "morphweb:screen-state", mode: liveScreenEnabled ? mode : "off", label: statusText });
    }
  }

  async function sendExtensionCommand(payload) {
    try {
      const res = await fetch("/api/extension/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch {
      return { ok: false, delivered: false };
    }
  }

  function dispatchActionPlan(actions) {
    if (!Array.isArray(actions) || actions.length === 0) return;
    if (browsingMode === "chrome-tab") {
      sendExtensionCommand({ type: "EXECUTE_ACTIONS", actions });
    } else {
      postToPreview({ type: "morphweb:execute-actions", actions });
    }
    const hasClearOnly = actions.length === 1 && actions[0].type === "CLEAR_HIGHLIGHT";
    el.clearHighlightBtn.hidden = hasClearOnly;
  }

  function clearHighlights() {
    dispatchActionPlan([{ type: "CLEAR_HIGHLIGHT" }]);
    el.clearHighlightBtn.hidden = true;
  }

  async function activateTabMode(targetUrl, reason = "") {
    browsingMode = "chrome-tab";
    el.previewLoader.hidden = true;
    el.tabModePanel.hidden = false;
    el.tabModeUrl.textContent = targetUrl;
    el.tabModeOpenBtn.href = targetUrl;
    el.extInstallHelp.hidden = extensionConnected;

    if (extensionConnected) {
      setConnectionStatus("Connecting Live Chrome Tab...", "screening");
      el.tabModeStats.textContent = reason || "Opening official portal in a live Chrome tab…";
      const resp = await sendExtensionCommand({ type: "OPEN_TAB", url: targetUrl });
      setConnectionStatus(resp?.delivered ? "Analyzing live Chrome tab..." : "Reconnecting...", "screening");
    } else {
      setConnectionStatus("Disconnected (Extension not detected)", "screening");
      el.tabModeStats.textContent = reason || "Load the Chrome extension in chrome://extensions and open the official tab.";
    }
  }

  function loadWebsiteInPreview(targetUrl, forceEmbed = false) {
    const isLocal = targetUrl.startsWith("/");
    lastScreenedUrl = "";
    lastErrorNotified = "";
    const trust = classifyUrlTrust(targetUrl);
    el.trustBadge.className = `mw-trust-pill ${trust.trustTier}`;
    el.trustBadge.textContent = trust.badge;
    el.currentUrlLabel.textContent = targetUrl;
    el.openExternalBtn.href = targetUrl;
    el.clearHighlightBtn.hidden = true;
    detectPortalInfo(targetUrl, "");

    if (!isLocal && extensionConnected && !forceEmbed) {
      activateTabMode(targetUrl, "Opening in live Chrome tab via MorphWeb Extension…");
      return;
    }

    browsingMode = "embedded";
    el.tabModePanel.hidden = true;
    el.previewLoader.hidden = false;
    setConnectionStatus("Connecting...", "screening");
    el.previewFrame.src = isLocal ? targetUrl : `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
  }

  function renderSectionsDropdown(sections) {
    el.sectionCount.textContent = String(sections.length);
    el.sectionsDropdown.innerHTML = "";
    sections.forEach((sec) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mw-section-item";
      btn.textContent = sec.heading;
      btn.addEventListener("click", () => {
        el.sectionsDropdown.hidden = true;
        el.sectionsMenuBtn.setAttribute("aria-expanded", "false");
        dispatchActionPlan([
          { type: "CLEAR_HIGHLIGHT" },
          { type: "SCROLL_TO_ELEMENT", target: { sectionId: sec.id } },
          { type: "HIGHLIGHT_ELEMENT", target: { sectionId: sec.id }, style: "blue-glow" },
          { type: "SHOW_ARROW", target: { sectionId: sec.id }, label: sec.heading.slice(0, 26) },
        ]);
      });
      el.sectionsDropdown.appendChild(btn);
    });
  }

  function speakText(text) {
    if (!voiceOutEnabled || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(String(text || "").replace(/\*\*|`/g, ""));
    const lang = el.copilotLanguageSelect.value;
    utter.lang = lang === "Hindi" ? "hi-IN" : lang === "Kannada" ? "kn-IN" : lang === "Tamil" ? "ta-IN" : "en-IN";
    window.speechSynthesis.speak(utter);
  }

  function updateWalkthroughHeader() {
    const total = activeWalkthrough.steps.length;
    if (total === 0) {
      el.walkthroughControlBar.hidden = true;
      return;
    }
    el.walkthroughControlBar.hidden = false;
    const idx = activeWalkthrough.currentIndex;
    el.progressStepText.textContent = guidePaused ? `Paused · Step ${idx + 1} of ${total}` : `Step ${idx + 1} of ${total}`;
    el.progressFill.style.width = `${Math.round(((idx + 1) / total) * 100)}%`;
    el.pauseGuideBtn.textContent = guidePaused ? "▶ Resume" : "⏸ Pause";
  }

  function activateWalkthroughStep(index, shouldHighlight = true) {
    const steps = activeWalkthrough.steps;
    if (!steps.length) return;
    activeWalkthrough.currentIndex = Math.max(0, Math.min(index, steps.length - 1));
    updateWalkthroughHeader();
    if (activeWalkthrough.syncFn) activeWalkthrough.syncFn();
    const step = steps[activeWalkthrough.currentIndex];
    if (shouldHighlight && !guidePaused && Array.isArray(step.actions) && step.actions.length > 0) {
      dispatchActionPlan(step.actions);
      el.liveActivityLabel.textContent = `Step ${activeWalkthrough.currentIndex + 1}: ${step.title}`;
    }
  }

  function renderFormattedBody(container, text) {
    const lines = String(text || "").split(/\r?\n/);
    let currentList = null;
    function appendBold(parent, lineText) {
      lineText.split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          const strong = document.createElement("strong");
          strong.textContent = part.slice(2, -2);
          parent.appendChild(strong);
        } else if (part) {
          parent.appendChild(document.createTextNode(part));
        }
      });
    }
    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { currentList = null; return; }
      if (/^[-*•]\s+/.test(line)) {
        if (!currentList) { currentList = document.createElement("ul"); container.appendChild(currentList); }
        const li = document.createElement("li");
        appendBold(li, line.replace(/^[-*•]\s+/, ""));
        currentList.appendChild(li);
      } else {
        currentList = null;
        const p = document.createElement("p");
        appendBold(p, line);
        container.appendChild(p);
      }
    });
  }

  function renderChecklist(items) {
    const box = document.createElement("div");
    box.className = "mw-checklist";
    items.forEach((text) => {
      const label = document.createElement("label");
      label.className = "mw-check-item";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      const span = document.createElement("span");
      span.textContent = text;
      cb.addEventListener("change", () => label.classList.toggle("done", cb.checked));
      label.append(cb, span);
      box.appendChild(label);
    });
    return box;
  }

  function renderStepsCard(steps) {
    activeWalkthrough = { steps, currentIndex: 0, completed: new Set(), syncFn: null };
    const list = document.createElement("div");
    list.className = "mw-line-guide";
    const cards = steps.map((st, idx) => {
      const card = document.createElement("div");
      card.className = "mw-line-card";
      const head = document.createElement("div");
      head.className = "mw-line-head";
      const title = document.createElement("span");
      title.textContent = st.title;
      const badge = document.createElement("span");
      badge.className = "mw-line-num";
      head.append(title, badge);
      const detail = document.createElement("div");
      detail.className = "mw-line-detail";
      detail.textContent = st.detail;
      card.append(head, detail);
      if (Array.isArray(st.requiredItems) && st.requiredItems.length > 0) {
        const reqs = document.createElement("div");
        reqs.className = "mw-req-list";
        st.requiredItems.forEach((r) => {
          const item = document.createElement("div");
          item.className = "mw-req-item";
          item.textContent = r;
          reqs.appendChild(item);
        });
        card.appendChild(reqs);
      }
      card.addEventListener("click", () => { guidePaused = false; activateWalkthroughStep(idx, true); });
      list.appendChild(card);
      return { card, badge };
    });
    activeWalkthrough.syncFn = () => {
      cards.forEach(({ card, badge }, i) => {
        const isAct = i === activeWalkthrough.currentIndex;
        const isDone = activeWalkthrough.completed.has(i);
        card.classList.toggle("active", isAct);
        card.classList.toggle("done", isDone && !isAct);
        badge.textContent = isDone && !isAct ? "✓ Done" : `Step ${i + 1}`;
      });
    };
    activateWalkthroughStep(0, true);
    return list;
  }

  function appendChatMessage({ role, text, meta, actions = [], checklist = [], steps = [], citations = [], sourceUrl = "", suggestedQuestions = [] }) {
    const wrapper = document.createElement("div");
    wrapper.className = `mw-msg ${role === "user" ? "mw-msg-user" : "mw-msg-assistant"}`;

    const metaEl = document.createElement("div");
    metaEl.className = "mw-msg-meta";
    metaEl.textContent = meta || (role === "user" ? "You" : "MorphWeb AI");

    const bodyEl = document.createElement("div");
    bodyEl.className = "mw-msg-body";
    renderFormattedBody(bodyEl, text);
    wrapper.append(metaEl, bodyEl);

    if (citations.length > 0) {
      citations.slice(0, 3).forEach((c) => {
        if (!c?.sourceUrl) return;
        const src = document.createElement("a");
        src.className = "mw-source-link";
        src.href = c.sourceUrl;
        src.target = "_blank";
        src.rel = "noopener noreferrer";
        const dateNote = c.checkedAt ? ` · Checked ${c.checkedAt.slice(0, 10)}` : c.lastVerifiedDate ? ` · Verified ${c.lastVerifiedDate}` : "";
        src.textContent = `${c.isOfficial === false ? "[Unofficial] " : "✓ "}${c.sourceTitle || c.sourceUrl}${dateNote} ↗`;
        wrapper.appendChild(src);
      });
    } else if (sourceUrl) {
      const src = document.createElement("a");
      src.className = "mw-source-link";
      src.href = sourceUrl;
      src.target = "_blank";
      src.rel = "noopener noreferrer";
      src.textContent = `Official Source: ${sourceUrl} ↗`;
      wrapper.appendChild(src);
    }

    if (checklist.length > 0) wrapper.appendChild(renderChecklist(checklist));
    if (steps.length > 0) wrapper.appendChild(renderStepsCard(steps));

    if (actions.length > 0 && steps.length === 0) {
      const arrowAct = actions.find((a) => a.type === "SHOW_ARROW");
      if (arrowAct) {
        const actDiv = document.createElement("div");
        actDiv.className = "mw-highlight-actions";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mw-highlight-btn";
        btn.textContent = `✦ Point Arrow: ${arrowAct.label || "Show on website"}`;
        btn.addEventListener("click", () => dispatchActionPlan(actions));
        actDiv.appendChild(btn);
        wrapper.appendChild(actDiv);
      }
    }

    if (suggestedQuestions.length > 0) {
      const followups = document.createElement("div");
      followups.className = "mw-followups";
      suggestedQuestions.forEach((q) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mw-followup-btn";
        btn.textContent = q;
        btn.addEventListener("click", () => sendChatRequest(q));
        followups.appendChild(btn);
      });
      wrapper.appendChild(followups);
    }

    el.chatMessages.appendChild(wrapper);
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
    if (role === "assistant") speakText(text);
  }

  function buildPayload(mode, selectedElement = null) {
    return {
      messages: conversationHistory,
      pageContext: selectedElement ? { ...currentContext, selectedElement } : currentContext,
      taskMemory,
      mode: mode || "explain",
      targetLanguage: el.copilotLanguageSelect.value || "English",
      privacyRedaction: a11yState.privacyShield,
    };
  }

  async function screenCurrentPage() {
    if (!liveScreenEnabled) return;
    if (!providerStatus.connected) {
      setConnectionStatus("Website connected · Gemini Key Missing", "active");
      appendChatMessage({
        role: "assistant",
        meta: "Provider Not Configured",
        text: "Connected to the active page, but **GEMINI_API_KEY is not configured on the server**.\n\nSet `GEMINI_API_KEY` in `e:\\MorphAI-main\\.env` and restart `npm run dev` to enable live Gemini AI guidance.",
      });
      return;
    }

    setConnectionStatus("Analyzing page...", "screening");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...buildPayload("screen"),
          messages: [{ role: "user", content: `Analyze ${currentContext.title} and tell me how you can help.` }],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.providerStatus) { providerStatus = data.providerStatus; updateProviderUi(); }
        throw new Error(data.error || "Gemini analysis failed.");
      }

      if (data.taskName) { taskMemory.currentTask = data.taskName; saveTaskMemory(); }
      conversationHistory.push({ role: "assistant", content: data.answer });

      el.contextSourceBadge.textContent = data.contextGrounded ? "Grounded: Live Page + Portal Pack" : "Grounded: Portal Pack";
      el.lastVerifiedBadge.textContent = data.citations?.[0]?.lastVerifiedDate ? `Verified: ${data.citations[0].lastVerifiedDate}` : "";

      appendChatMessage({
        role: "assistant",
        text: data.answer,
        meta: `${data.provider} · ${data.model}${data.usedTools?.length ? ` · Tools: ${data.usedTools.join(", ")}` : ""}`,
        actions: data.actions || [],
        citations: data.citations || [],
        sourceUrl: data.sourceUrl || "",
        suggestedQuestions: data.suggestedQuestions || [],
      });
      if (Array.isArray(data.actions) && data.actions.length > 0 && !guidePaused) {
        dispatchActionPlan(data.actions);
      }
      setConnectionStatus("AI ready.", "active");
    } catch (err) {
      appendChatMessage({ role: "assistant", meta: "Gemini Provider Error", text: err.message });
      setConnectionStatus("Website connected (AI Error)", "active");
    }
  }

  async function sendChatRequest(userText, options = {}) {
    const trimmed = String(userText || "").trim();
    if (!trimmed) return;

    // Handle quick conversational follow-ups locally if a walkthrough is active
    if (!options.mode && activeWalkthrough.steps.length > 0) {
      if (/^(done|next|next step)$/i.test(trimmed)) {
        appendChatMessage({ role: "user", text: trimmed });
        el.chatInput.value = "";
        el.nextStepBtn.click();
        return;
      }
    }

    if (!options.silentUser) {
      el.chatInput.value = "";
      appendChatMessage({ role: "user", text: trimmed });
    }
    conversationHistory.push({ role: "user", content: trimmed });
    el.chatSendBtn.disabled = true;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(options.mode || "explain", options.selectedElement || null)),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.providerStatus) { providerStatus = data.providerStatus; updateProviderUi(); }
        throw new Error(data.error || "AI request failed.");
      }

      if (data.taskName) { taskMemory.currentTask = data.taskName; saveTaskMemory(); }
      conversationHistory.push({ role: "assistant", content: data.answer });

      el.contextSourceBadge.textContent = data.contextGrounded ? "Grounded: Live Page + Portal Pack" : "Grounded: Portal Pack";
      el.lastVerifiedBadge.textContent = data.citations?.[0]?.lastVerifiedDate ? `Verified: ${data.citations[0].lastVerifiedDate}` : "";

      appendChatMessage({
        role: "assistant",
        text: data.answer,
        meta: `${data.provider} · ${data.model}${data.usedTools?.length ? ` · Tools: ${data.usedTools.join(", ")}` : ""}`,
        actions: data.actions || [],
        checklist: data.checklist || [],
        steps: data.steps || [],
        citations: data.citations || [],
        sourceUrl: data.sourceUrl || "",
        suggestedQuestions: data.suggestedQuestions || [],
      });

      if (Array.isArray(data.actions) && data.actions.length > 0 && !guidePaused) {
        dispatchActionPlan(data.actions);
      }
      if (data.usage) {
        providerStatus.usage = providerStatus.usage || { totalRequests: 0, totalTokens: 0 };
        providerStatus.usage.totalRequests = (providerStatus.usage.totalRequests || 0) + 1;
        providerStatus.usage.totalTokens = (providerStatus.usage.totalTokens || 0) + (data.usage.totalTokens || 0);
        updateProviderUi();
      }
      setConnectionStatus("AI ready.", "active");
    } catch (err) {
      appendChatMessage({ role: "assistant", meta: "AI Provider Error", text: err.message });
    } finally {
      el.chatSendBtn.disabled = false;
    }
  }

  // Resizable splitter
  let dragging = false;
  el.workspaceResizer.addEventListener("mousedown", () => {
    dragging = true;
    document.body.style.cursor = "col-resize";
    el.previewFrame.style.pointerEvents = "none";
  });
  window.addEventListener("mousemove", (event) => {
    if (!dragging) return;
    const total = el.workspaceGrid.clientWidth;
    const rightWidth = Math.max(280, Math.min(total * 0.45, total - event.clientX));
    el.workspaceGrid.style.gridTemplateColumns = `minmax(0, 1fr) 6px ${Math.round(rightWidth)}px`;
  });
  window.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    document.body.style.cursor = "";
    el.previewFrame.style.pointerEvents = "";
  });

  el.toggleCopilotBtn.addEventListener("click", () => {
    const collapsed = el.workspaceGrid.classList.toggle("collapsed");
    el.toggleCopilotBtn.textContent = collapsed ? "Show AI" : "Collapse AI";
  });

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  el.voiceInputBtn.addEventListener("click", () => {
    if (!SpeechRec) {
      appendChatMessage({ role: "assistant", text: "Voice input is not supported in this browser." });
      return;
    }
    if (!recognition) {
      recognition = new SpeechRec();
      recognition.interimResults = false;
      recognition.onresult = (evt) => {
        const transcript = evt.results?.[0]?.[0]?.transcript || "";
        el.voiceInputBtn.classList.remove("listening");
        if (transcript) sendChatRequest(transcript);
      };
      recognition.onerror = () => el.voiceInputBtn.classList.remove("listening");
      recognition.onend = () => el.voiceInputBtn.classList.remove("listening");
    }
    const lang = el.copilotLanguageSelect.value;
    recognition.lang = lang === "Hindi" ? "hi-IN" : lang === "Kannada" ? "kn-IN" : lang === "Tamil" ? "ta-IN" : "en-IN";
    el.voiceInputBtn.classList.add("listening");
    recognition.start();
  });

  el.homeSearchForm.addEventListener("submit", (e) => { e.preventDefault(); executeSearch(el.homeSearchInput.value, "home"); });
  el.homeGoogleFallbackBtn.addEventListener("click", () => {
    const q = el.homeSearchInput.value.trim() || "official government services portal India";
    window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, "_blank", "noopener,noreferrer");
  });
  el.clearHomeResultsBtn.addEventListener("click", () => (el.homeResultsBox.hidden = true));
  el.clearRecentBtn.addEventListener("click", () => { localStorage.removeItem(RECENT_STORAGE_KEY); renderRecentPortals(); });

  el.backToHomeBtn.addEventListener("click", showHomeView);
  el.searchForm.addEventListener("submit", (e) => { e.preventDefault(); executeSearch(el.searchInput.value, "workspace"); });
  el.searchInput.addEventListener("focus", () => { if (!el.searchInput.value.trim()) executeSearch("", "workspace"); });
  el.closeResultsBtn.addEventListener("click", () => (el.searchPopover.hidden = true));

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".mw-search-wrap")) el.searchPopover.hidden = true;
    if (!event.target.closest(".mw-sections-menu-wrap")) {
      el.sectionsDropdown.hidden = true;
      el.sectionsMenuBtn.setAttribute("aria-expanded", "false");
    }
  });

  el.sectionsMenuBtn.addEventListener("click", () => {
    const willOpen = el.sectionsDropdown.hidden;
    el.sectionsDropdown.hidden = !willOpen;
    el.sectionsMenuBtn.setAttribute("aria-expanded", String(willOpen));
  });

  el.liveScreenBtn.addEventListener("click", () => {
    liveScreenEnabled = !liveScreenEnabled;
    el.liveScreenBtn.setAttribute("aria-pressed", String(liveScreenEnabled));
    el.liveScreenBtn.textContent = liveScreenEnabled ? "● Live Screen" : "○ Screen Off";
    setConnectionStatus(liveScreenEnabled ? "Website connected." : "Screening paused", liveScreenEnabled ? "active" : "off");
  });

  el.pickElementBtn.addEventListener("click", () => {
    pickerActive = !pickerActive;
    el.pickElementBtn.setAttribute("aria-pressed", String(pickerActive));
    if (browsingMode === "chrome-tab") sendExtensionCommand({ type: "PICK_ELEMENT", enabled: pickerActive });
    else postToPreview({ type: "morphweb:pick-element", enabled: pickerActive });
  });

  el.tabModeRescanBtn?.addEventListener("click", () => {
    setConnectionStatus("Analyzing page...", "screening");
    sendExtensionCommand({ type: "RESCAN" });
  });
  el.tabModeRetryEmbedBtn?.addEventListener("click", () => {
    if (el.tabModeUrl.textContent && el.tabModeUrl.textContent !== "—") loadWebsiteInPreview(el.tabModeUrl.textContent, true);
  });

  el.privacyShieldBtn.addEventListener("click", () => {
    a11yState.privacyShield = !a11yState.privacyShield;
    el.privacyShieldBtn.setAttribute("aria-pressed", String(a11yState.privacyShield));
    el.privacyShieldBtn.querySelector("span").textContent = a11yState.privacyShield ? "Shield On" : "Shield Off";
    postToPreview({ type: "morphweb:accessibility", settings: a11yState });
  });

  el.readingModeBtn.addEventListener("click", () => {
    a11yState.readingMode = !a11yState.readingMode;
    el.readingModeBtn.setAttribute("aria-pressed", String(a11yState.readingMode));
    postToPreview({ type: "morphweb:accessibility", settings: a11yState });
  });

  el.voiceOutToggle.addEventListener("click", () => {
    voiceOutEnabled = !voiceOutEnabled;
    el.voiceOutToggle.setAttribute("aria-pressed", String(voiceOutEnabled));
    if (!voiceOutEnabled && window.speechSynthesis) window.speechSynthesis.cancel();
  });

  el.clearHighlightBtn.addEventListener("click", clearHighlights);

  el.prevStepBtn.addEventListener("click", () => { guidePaused = false; activateWalkthroughStep(activeWalkthrough.currentIndex - 1, true); });
  el.nextStepBtn.addEventListener("click", () => {
    guidePaused = false;
    const idx = activeWalkthrough.currentIndex;
    activeWalkthrough.completed.add(idx);
    const title = activeWalkthrough.steps[idx]?.title;
    if (title && !taskMemory.completedSteps.includes(title)) { taskMemory.completedSteps.push(title); saveTaskMemory(); }
    if (idx < activeWalkthrough.steps.length - 1) activateWalkthroughStep(idx + 1, true);
    else { updateWalkthroughHeader(); if (activeWalkthrough.syncFn) activeWalkthrough.syncFn(); el.liveActivityLabel.textContent = "Walkthrough finished ✓"; }
  });
  el.pauseGuideBtn.addEventListener("click", () => {
    guidePaused = !guidePaused;
    if (guidePaused) clearHighlights();
    else activateWalkthroughStep(activeWalkthrough.currentIndex, true);
    updateWalkthroughHeader();
  });
  el.skipStepBtn.addEventListener("click", () => {
    guidePaused = false;
    if (activeWalkthrough.currentIndex < activeWalkthrough.steps.length - 1) activateWalkthroughStep(activeWalkthrough.currentIndex + 1, true);
  });
  el.repeatStepBtn.addEventListener("click", () => {
    guidePaused = false;
    activateWalkthroughStep(activeWalkthrough.currentIndex, true);
    const step = activeWalkthrough.steps[activeWalkthrough.currentIndex];
    if (step) speakText(`${step.title}. ${step.detail}`);
  });
  el.endWalkthroughBtn.addEventListener("click", () => {
    activeWalkthrough = { steps: [], currentIndex: 0, completed: new Set(), syncFn: null };
    clearHighlights();
    updateWalkthroughHeader();
  });

  document.querySelectorAll(".mw-action-pill").forEach((btn) => {
    btn.addEventListener("click", () => sendChatRequest(btn.dataset.prompt || btn.textContent, { mode: btn.dataset.mode || "explain" }));
  });

  el.chatForm.addEventListener("submit", (e) => { e.preventDefault(); sendChatRequest(el.chatInput.value); });
  el.chatInput.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChatRequest(el.chatInput.value); } });
  el.resetChatBtn.addEventListener("click", () => {
    conversationHistory = [];
    taskMemory = { currentTask: currentContext.title || "Ready to assist", completedSteps: [] };
    saveTaskMemory();
    activeWalkthrough = { steps: [], currentIndex: 0, completed: new Set(), syncFn: null };
    updateWalkthroughHeader();
    clearHighlights();
    el.chatMessages.innerHTML = "";
    screenCurrentPage();
  });

  el.previewFrame.addEventListener("load", () => {
    el.previewLoader.hidden = true;
    postToPreview({ type: "morphweb:accessibility", settings: a11yState });
  });

  function handleIncomingPageContext(context) {
    if (!context) return;
    currentContext = context;
    el.previewLoader.hidden = true;
    el.currentUrlLabel.textContent = currentContext.url;
    el.openExternalBtn.href = currentContext.url;
    renderSectionsDropdown(currentContext.sections || []);
    detectPortalInfo(currentContext.url, currentContext.title);
    el.contextSourceBadge.textContent = `Live Page: ${currentContext.sections.length} sections, ${currentContext.forms.length} fields`;

    if (browsingMode === "chrome-tab" && el.tabModeStats) {
      el.tabModeUrl.textContent = currentContext.url;
      el.tabModeStats.textContent = `${currentContext.title || "Active Tab"} · ${currentContext.sections.length} sections, ${currentContext.forms.length} fields`;
    }

    setConnectionStatus("Website connected.", "active");

    if (liveScreenEnabled && currentContext.url !== lastScreenedUrl) {
      lastScreenedUrl = currentContext.url;
      screenCurrentPage();
    }

    if (currentContext.visibleErrors?.length > 0) {
      const sig = currentContext.visibleErrors.map((e) => e.text).join("|");
      if (sig !== lastErrorNotified) {
        lastErrorNotified = sig;
        sendChatRequest(`Visible error detected: ${currentContext.visibleErrors[0].text}`, { mode: "error_diagnosis", silentUser: true });
      }
    }
  }

  function connectExtensionDashboardStream() {
    if (!window.EventSource) return;
    const sse = new EventSource("/api/extension/dashboard-stream");
    sse.addEventListener("status", (evt) => {
      try {
        const data = JSON.parse(evt.data);
        extensionConnected = Boolean(data.connected);
        if (el.extInstallHelp) el.extInstallHelp.hidden = extensionConnected;
        if (browsingMode === "chrome-tab") {
          setConnectionStatus(extensionConnected ? "Website connected." : "Disconnected / Reconnecting...", extensionConnected ? "active" : "screening");
        }
        if (extensionConnected && data.activeTab?.context && browsingMode === "chrome-tab") {
          handleIncomingPageContext(data.activeTab.context);
        }
      } catch {
        // ignore
      }
    });
    sse.addEventListener("tab-update", (evt) => {
      try {
        const data = JSON.parse(evt.data);
        extensionConnected = true;
        if (el.extInstallHelp) el.extInstallHelp.hidden = true;
        const tab = data.activeTab;
        if (!tab) return;
        if (tab.eventType === "MORPHWEB_ELEMENT_PICKED" && tab.element) {
          pickerActive = false;
          el.pickElementBtn.setAttribute("aria-pressed", "false");
          if (tab.context) currentContext = tab.context;
          sendChatRequest(`What is this element: "${tab.element.label || tab.element.tag}"?`, { mode: "explain_element", selectedElement: tab.element });
          return;
        }
        if (tab.context) handleIncomingPageContext(tab.context);
      } catch {
        // ignore
      }
    });
    sse.onerror = () => {
      if (browsingMode === "chrome-tab") setConnectionStatus("Reconnecting...", "screening");
    };
  }

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "morphweb:frame-blocked") {
      activateTabMode(data.url || el.currentUrlLabel.textContent, data.reason);
      return;
    }
    if (data.type === "morphweb:page-ready" && data.context) {
      browsingMode = "embedded";
      el.tabModePanel.hidden = true;
      handleIncomingPageContext(data.context);
    } else if (data.type === "morphweb:focus-changed" && data.focusedElement) {
      currentContext.focusedElement = data.focusedElement;
    } else if (data.type === "morphweb:target-ambiguous" && Array.isArray(data.candidates)) {
      appendChatMessage({
        role: "assistant",
        meta: "Disambiguation Needed",
        text: "I found multiple matching elements on the page. Which one did you mean?",
        suggestedQuestions: data.candidates.map((c) => `Guide me to "${c.label}"`),
      });
    } else if (data.type === "morphweb:target-not-found") {
      appendChatMessage({
        role: "assistant",
        meta: "Target Not Found",
        text: "I could not find that exact element on the currently visible page. Try **🎯 What is this?** to select it, or navigate to the relevant section first.",
      });
    } else if (data.type === "morphweb:error-detected" && Array.isArray(data.errors) && data.errors.length > 0) {
      currentContext.visibleErrors = data.errors;
      const err = data.errors[0];
      const sig = data.errors.map((e) => e.text).join("|");
      if (sig === lastErrorNotified) return;
      lastErrorNotified = sig;
      dispatchActionPlan([
        { type: "CLEAR_HIGHLIGHT" },
        { type: "HIGHLIGHT_ELEMENT", target: { sectionId: err.sectionId, elementId: err.elementId }, style: "error-red" },
        { type: "SHOW_ARROW", target: { sectionId: err.sectionId, elementId: err.elementId }, label: "Error Detected", style: "error-red" },
      ]);
      sendChatRequest(`Error on page: ${err.text}`, { mode: "error_diagnosis", silentUser: true });
    } else if (data.type === "morphweb:element-picked" && data.element) {
      pickerActive = false;
      el.pickElementBtn.setAttribute("aria-pressed", "false");
      sendChatRequest(`What is this element: "${data.element.label || data.element.tag}"?`, { mode: "explain_element", selectedElement: data.element });
    } else if (data.type === "morphweb:user-activity" && liveScreenEnabled) {
      const currStep = activeWalkthrough.steps[activeWalkthrough.currentIndex];
      if (
        currStep && !guidePaused &&
        ((currStep.elementId && currStep.elementId === data.elementId && (data.eventType === "click" || data.valid !== false)) ||
          (currStep.sectionId && currStep.sectionId === data.sectionId && data.eventType === "change" && data.valid !== false))
      ) {
        activeWalkthrough.completed.add(activeWalkthrough.currentIndex);
        if (activeWalkthrough.currentIndex < activeWalkthrough.steps.length - 1) activateWalkthroughStep(activeWalkthrough.currentIndex + 1, true);
        else { updateWalkthroughHeader(); if (activeWalkthrough.syncFn) activeWalkthrough.syncFn(); }
      }
    } else if (data.type === "morphweb:navigate" && data.url) {
      loadWebsiteInPreview(data.url);
    }
  });

  function openStatusModal() { fetchServerConfig(); el.settingsModal.hidden = false; }
  el.homeSettingsBtn.addEventListener("click", openStatusModal);
  el.openSettingsBtn.addEventListener("click", openStatusModal);
  el.closeSettingsBtn.addEventListener("click", () => (el.settingsModal.hidden = true));
  el.settingsModal.addEventListener("click", (e) => { if (e.target === el.settingsModal) el.settingsModal.hidden = true; });
  el.refreshConfigBtn?.addEventListener("click", fetchServerConfig);

  async function init() {
    await fetchServerConfig();
    connectExtensionDashboardStream();
    renderPopularPortals();
    renderRecentPortals();
    saveTaskMemory();
    const params = new URLSearchParams(window.location.search);
    const initialUrl = params.get("url");
    if (initialUrl) openPortalWorkspace(initialUrl);
    else showHomeView();
  }

  init();
})();
