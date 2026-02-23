import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { WebSocket } from "ws";

const API_BASE = "http://127.0.0.1:27123";
const OVERWOLF_WS = "ws://127.0.0.1:27123/overwolf";
const LIBRARY_DIR = mkdtempSync(path.join(os.tmpdir(), "ghs-mvp-smoke-"));

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, timeoutMs, label) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await check()) return true;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${label} (${timeoutMs}ms)`);
}

async function fetchJson(route) {
  const res = await fetch(`${API_BASE}${route}`);
  if (!res.ok) throw new Error(`${route} -> ${res.status}`);
  return res.json();
}

async function sendOverwolfKillEvent() {
  await new Promise((resolve, reject) => {
    const ws = new WebSocket(OVERWOLF_WS);
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("Timed out opening Overwolf WS"));
    }, 4000);

    ws.on("open", () => {
      ws.send(
        JSON.stringify({
          t: Date.now(),
          source: "overwolf",
          kind: "event",
          name: "kill",
          data: { smoke: true },
        }),
      );

      setTimeout(() => {
        clearTimeout(timer);
        ws.close();
        resolve(true);
      }, 200);
    });

    ws.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function main() {
  let daemon = null;

  try {
    daemon = spawn(process.execPath, ["services/highlight-daemon/dist/index.js"], {
      cwd: process.cwd(),
      env: { ...process.env, GHS_LIBRARY_DIR: LIBRARY_DIR },
      stdio: ["ignore", "pipe", "pipe"],
    });

    daemon.stdout.on("data", (buf) => process.stdout.write(`[daemon] ${buf.toString()}`));
    daemon.stderr.on("data", (buf) => process.stderr.write(`[daemon] ${buf.toString()}`));

    await waitFor(async () => {
      try {
        const res = await fetch(`${API_BASE}/health`);
        return res.ok;
      } catch {
        return false;
      }
    }, 12_000, "daemon /health");

    await sendOverwolfKillEvent();

    let sessionId = "";
    await waitFor(async () => {
      try {
        const json = await fetchJson("/sessions");
        const sessions = json.sessions ?? [];
        if (sessions.length === 0) return false;
        sessionId = sessions[0].id;
        return true;
      } catch {
        return false;
      }
    }, 8_000, "ingested session");

    const highlightsPath = path.join(
      LIBRARY_DIR,
      "sessions",
      sessionId,
      "highlights.json",
    );
    await waitFor(() => existsSync(highlightsPath), 5_000, "highlights file");

    const highlights = JSON.parse(readFileSync(highlightsPath, "utf-8"));
    if (!Array.isArray(highlights) || highlights.length === 0) {
      throw new Error("No highlight candidates generated from smoke event");
    }

    console.log(
      `MVP smoke passed: session=${sessionId}, highlights=${highlights.length}, library=${LIBRARY_DIR}`,
    );
  } finally {
    if (daemon) {
      daemon.kill("SIGTERM");
      await Promise.race([once(daemon, "exit"), sleep(2000)]);
    }
    rmSync(LIBRARY_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("MVP smoke failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
