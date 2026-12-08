/**
 * Bidirectional Server-Sent Events (SSE) Relay connecting the MorphWeb Dashboard
 * to the MorphWeb Chrome Extension for Mode B (Live Chrome Tab Assistance).
 */

const state = {
  lastHeartbeat: 0,
  activeTab: null,
  dashboardClients: new Set(),
  extensionClients: new Set(),
  pendingCommands: [],
};

function sendSseEvent(res, eventName, payload) {
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  } catch {
    // Client disconnected
  }
}

function broadcastDashboard(eventName, payload) {
  for (const client of state.dashboardClients) {
    sendSseEvent(client, eventName, payload);
  }
}

function broadcastExtension(eventName, payload) {
  if (state.extensionClients.size === 0) {
    state.pendingCommands.push({ eventName, payload, ts: Date.now() });
    if (state.pendingCommands.length > 20) state.pendingCommands.shift();
    return false;
  }
  for (const client of state.extensionClients) {
    sendSseEvent(client, eventName, payload);
  }
  return true;
}

export function getExtensionStatus() {
  const connected = Date.now() - state.lastHeartbeat < 25000 || state.extensionClients.size > 0;
  return {
    connected,
    extensionStreams: state.extensionClients.size,
    activeTab: state.activeTab,
  };
}

export function handleDashboardStream(req, res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "Access-Control-Allow-Origin": "*",
  });
  state.dashboardClients.add(res);
  sendSseEvent(res, "status", getExtensionStatus());

  const keepAlive = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(keepAlive);
    }
  }, 15000);

  req.on("close", () => {
    clearInterval(keepAlive);
    state.dashboardClients.delete(res);
  });
}

export function handleExtensionStream(req, res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "Access-Control-Allow-Origin": "*",
  });
  state.lastHeartbeat = Date.now();
  state.extensionClients.add(res);
  broadcastDashboard("status", getExtensionStatus());

  while (state.pendingCommands.length > 0) {
    const cmd = state.pendingCommands.shift();
    if (Date.now() - cmd.ts < 15000) {
      sendSseEvent(res, cmd.eventName, cmd.payload);
    }
  }

  const keepAlive = setInterval(() => {
    state.lastHeartbeat = Date.now();
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(keepAlive);
    }
  }, 12000);

  req.on("close", () => {
    clearInterval(keepAlive);
    state.extensionClients.delete(res);
    broadcastDashboard("status", getExtensionStatus());
  });
}

export function recordExtensionContext(body = {}) {
  state.lastHeartbeat = Date.now();
  state.activeTab = {
    tabId: body.tabId || null,
    url: String(body.context?.url || body.url || ""),
    title: String(body.context?.title || body.title || ""),
    context: body.context || null,
    errors: Array.isArray(body.errors) ? body.errors : [],
    eventType: body.eventType || "context",
    element: body.element || null,
    updatedAt: Date.now(),
  };
  broadcastDashboard("tab-update", {
    connected: true,
    activeTab: state.activeTab,
  });
  return { ok: true };
}

export function recordExtensionHeartbeat() {
  state.lastHeartbeat = Date.now();
  broadcastDashboard("status", getExtensionStatus());
  return getExtensionStatus();
}

export function dispatchDashboardCommand(body = {}) {
  const command = {
    id: `cmd_${Date.now()}`,
    type: String(body.type || "EXECUTE_ACTIONS"),
    url: typeof body.url === "string" ? body.url : "",
    actions: Array.isArray(body.actions) ? body.actions : [],
    enabled: Boolean(body.enabled),
  };
  const delivered = broadcastExtension("command", command);
  return { ok: true, delivered, connected: getExtensionStatus().connected };
}
