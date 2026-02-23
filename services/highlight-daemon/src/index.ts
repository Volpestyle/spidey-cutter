import path from "node:path";
import fs from "node:fs";
import { WebSocketServer } from "ws";
import { loadConfig } from "./config.js";
import { ensureDir, appendJsonl, readJson, writeJson } from "./library/fs.js";
import {
  eventsJsonlPath,
  highlightsJsonPath,
  sessionJsonPath,
  sessionDir
} from "./library/paths.js";
import { newSession, touch } from "./domain/session.js";
import { buildHighlightCandidates } from "./domain/highlights.js";
import { attachOverwolfWs } from "./ws/overwolf.js";
import { buildApi } from "./server/api.js";
import type { IngestedEvent, Session } from "@ghs/shared";
import { startObsClient } from "./obs/obs.js";
import { probeDurationSec } from "./jobs/ffmpeg.js";

/**
 * Runtime:
 * - REST API: http://127.0.0.1:27123
 * - Overwolf WS ingest: ws://127.0.0.1:27123/overwolf
 * - UI web app: http://127.0.0.1:27124
 *
 * Storage:
 * - ./library/sessions/<id>/...
 */

const config = loadConfig();
ensureDir(config.libraryDir);
ensureDir(path.join(config.libraryDir, "sessions"));
ensureDir(path.join(config.libraryDir, "exports"));
ensureDir(path.join(config.libraryDir, "archive"));

let activeSessionId: string | null = null;
let recordingStartEpochMs: number | null = null;

function currentSessionId() {
  return activeSessionId;
}

function offsetProvider(tEpochMs: number) {
  if (!recordingStartEpochMs) return undefined;
  return (tEpochMs - recordingStartEpochMs) / 1000;
}

function loadSession(id: string): Session | null {
  return readJson<Session>(sessionJsonPath(config.libraryDir, id));
}

function saveSession(session: Session) {
  writeJson(sessionJsonPath(config.libraryDir, session.id), session);
}

function ensureActiveSession(trigger: "obs" | "overwolf") {
  if (activeSessionId) return activeSessionId;

  const session = newSession();
  session.status = "recording";
  session.notes = `created_by=${trigger}`;
  ensureDir(sessionDir(config.libraryDir, session.id));
  saveSession(session);

  activeSessionId = session.id;
  // recordingStartEpochMs is assigned by OBS start if available; else first OW event sets it.
  return session.id;
}

function onEvent(ev: IngestedEvent) {
  appendJsonl(eventsJsonlPath(config.libraryDir, ev.sessionId), ev);

  // MVP: recompute highlights on every event (replace with incremental index later)
  const p = eventsJsonlPath(config.libraryDir, ev.sessionId);
  const lines = fs.existsSync(p) ? fs.readFileSync(p, "utf-8").split(/\r?\n/).filter(Boolean) : [];
  const events: IngestedEvent[] = lines.map((l) => JSON.parse(l));

  const highlights = buildHighlightCandidates(ev.sessionId, events, {});
  writeJson(highlightsJsonPath(config.libraryDir, ev.sessionId), highlights);

  const s = loadSession(ev.sessionId);
  if (s) saveSession(touch(s));
}

async function main() {
  const api = buildApi(config);
  await api.ready();

  // WS server piggybacking on fastify's underlying http server
  const wss = new WebSocketServer({ server: api.server });

  attachOverwolfWs(
    wss,
    config.overwolfWsPath,
    (ev) => onEvent(ev),
    () => {
      const sid = ensureActiveSession("overwolf");
      if (!recordingStartEpochMs) recordingStartEpochMs = Date.now(); // fallback
      return sid;
    },
    offsetProvider
  );

  // OBS WebSocket integration (best-effort)
  const obsCfg = config.obs ?? { host: "127.0.0.1", port: 4455 };
  await startObsClient(obsCfg, {
    onRecordStateChanged: ({ outputActive, outputState, outputPath, tEpochMs }) => {
      const sid = ensureActiveSession("obs");
      const nowIso = new Date().toISOString();

      // OBS start -> set our reference time
      if (outputActive && (outputState === "OBS_WEBSOCKET_OUTPUT_STARTED" || /started/i.test(outputState))) {
        recordingStartEpochMs = tEpochMs;
        const s = loadSession(sid);
        if (s) {
          s.status = "recording";
          s.updatedAt = nowIso;
          saveSession(s);
        }
        return;
      }

      // OBS stop -> transition through stopping/postprocess/finalized
      if (!outputActive) {
        const s = loadSession(sid);
        if (s) {
          s.status = "stopping";
          s.updatedAt = nowIso;
          saveSession(s);
        }

        if (s && outputPath) {
          s.status = "postprocess";
          s.rawPath = outputPath;
          s.updatedAt = nowIso;
          saveSession(s);

          // Best-effort metadata enrichment (requires ffprobe on PATH).
          void probeDurationSec(outputPath).then((durationSec) => {
            const current = loadSession(sid);
            if (!current) return;

            current.rawPath = outputPath;
            current.rawDurationSec = durationSec ?? current.rawDurationSec;
            current.status = "finalized";
            current.updatedAt = new Date().toISOString();
            saveSession(current);
          });
        } else if (s) {
          s.status = "error";
          s.notes = [s.notes, "obs_stop_missing_output_path"].filter(Boolean).join(";");
          s.updatedAt = nowIso;
          saveSession(s);
        }

        activeSessionId = null;
        recordingStartEpochMs = null;
      }
    },
    onError: (err) => {
      api.log.warn({ err }, "OBS websocket connection failed (retrying in background).");
    }
  });

  await api.listen({ host: config.host, port: config.port });
  api.log.info(`API listening on http://${config.host}:${config.port}`);
  api.log.info(`Overwolf WS ingest: ws://${config.host}:${config.port}${config.overwolfWsPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
