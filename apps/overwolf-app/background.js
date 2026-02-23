// Overwolf background window script (plain JS to minimize build friction)
// Connects to local daemon and forwards GEP events.

const WS_URL = "ws://127.0.0.1:27123/overwolf";
let ws = null;
let wsReady = false;
let queue = [];

function connectWs() {
  wsReady = false;
  try {
    ws = new WebSocket(WS_URL);
    ws.onopen = () => {
      wsReady = true;
      console.log("[ghs] WS connected");
      while (queue.length) ws.send(queue.shift());
    };
    ws.onclose = () => {
      wsReady = false;
      console.log("[ghs] WS closed, retrying...");
      setTimeout(connectWs, 1000);
    };
    ws.onerror = () => {
      wsReady = false;
      if (ws && ws.readyState === WebSocket.OPEN) ws.close();
    };
  } catch {
    setTimeout(connectWs, 1000);
  }
}

function sendObj(obj) {
  const msg = JSON.stringify(obj);
  if (wsReady) ws.send(msg);
  else queue.push(msg);
}

function nowMs() { return Date.now(); }

function initGep() {
  const features = [
    "roster",
    "kill",
    "death",
    "assist",
    "match_start",
    "match_end",
    "maps",
    "game_mode",
    "revivable_by_ally",
    "ultimate_status"
  ];
  overwolf.games.events.setRequiredFeatures(features, (res) => {
    if (!res || !res.success) {
      console.warn("[ghs] setRequiredFeatures failed:", res && res.error);
      setTimeout(initGep, 3000);
      return;
    }
    console.log("[ghs] GEP subscribed:", res.supportedFeatures);
    sendObj({ t: nowMs(), source: "overwolf", kind: "info", name: "gep_ready", data: res });
  });

  overwolf.games.events.onNewEvents.removeListener(onNewEvents);
  overwolf.games.events.onNewEvents.addListener(onNewEvents);

  overwolf.games.events.onInfoUpdates2.removeListener(onInfoUpdates);
  overwolf.games.events.onInfoUpdates2.addListener(onInfoUpdates);
}

function onNewEvents(payload) {
  const t = nowMs();
  const events = (payload && payload.events) || [];
  for (const ev of events) {
    sendObj({
      t,
      source: "overwolf",
      kind: "event",
      name: ev.name,
      data: ev.data || {}
    });
  }
}

function onInfoUpdates(payload) {
  const t = nowMs();
  sendObj({
    t,
    source: "overwolf",
    kind: "info",
    name: payload && payload.feature ? payload.feature : "info_update",
    data: payload && payload.info ? payload.info : {}
  });
}

connectWs();
initGep();
