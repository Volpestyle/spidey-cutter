import path from "node:path";
import fs from "node:fs";
import Fastify from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import type { DaemonConfig } from "../config.js";
import { listDirs, readJson, writeJson } from "../library/fs.js";
import {
  archiveDir,
  archiveManifestPath,
  archiveVideoPath,
  clipsDir,
  compilationPath,
  eventsJsonlPath,
  highlightsJsonPath,
  proxyManifestPath,
  proxyVideoPath,
  sessionJsonPath
} from "../library/paths.js";
import type { ExportRequest, Session } from "@ghs/shared";
import { archiveTranscode, createCompilation, exportClip, generateProxy, probeDurationSec } from "../jobs/ffmpeg.js";

function streamFileWithRange(reply: any, filePath: string, contentType: string) {
  const stat = fs.statSync(filePath);
  const total = stat.size;

  const range = reply.request.headers.range as string | undefined;
  if (!range) {
    reply.header("Content-Type", contentType);
    reply.header("Content-Length", total);
    return reply.send(fs.createReadStream(filePath));
  }

  // Range: bytes=start-end
  const m = /bytes=(\d+)-(\d+)?/.exec(range);
  if (!m) {
    reply.code(416);
    return reply.send();
  }

  const start = Number(m[1]);
  const end = m[2] ? Number(m[2]) : Math.min(start + 2 * 1024 * 1024 - 1, total - 1); // default 2MB window

  if (start >= total || end >= total) {
    reply.code(416);
    reply.header("Content-Range", `bytes */${total}`);
    return reply.send();
  }

  const chunkSize = end - start + 1;
  reply.code(206);
  reply.header("Content-Type", contentType);
  reply.header("Content-Length", chunkSize);
  reply.header("Accept-Ranges", "bytes");
  reply.header("Content-Range", `bytes ${start}-${end}/${total}`);

  return reply.send(fs.createReadStream(filePath, { start, end }));
}

export function buildApi(config: DaemonConfig) {
  const app = Fastify({ logger: true });

  app.register(cors, { origin: true });
  app.register(sensible);

  app.get("/health", async () => ({ ok: true }));

  app.get("/sessions", async () => {
    const ids = listDirs(path.join(config.libraryDir, "sessions"));
    const sessions: Session[] = ids
      .map(id => readJson<Session>(sessionJsonPath(config.libraryDir, id)))
      .filter(Boolean) as Session[];
    sessions.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    return { sessions };
  });

  app.get("/sessions/:id", async (req, reply) => {
    const id = (req.params as any).id as string;
    const session = readJson<Session>(sessionJsonPath(config.libraryDir, id));
    if (!session) return reply.notFound();
    return { session };
  });

  app.get("/sessions/:id/events", async (req) => {
    const id = (req.params as any).id as string;
    const p = eventsJsonlPath(config.libraryDir, id);
    if (!fs.existsSync(p)) return { events: [] };

    const lines = fs.readFileSync(p, "utf-8").split(/\r?\n/).filter(Boolean);
    const events = lines.map(l => JSON.parse(l));
    return { events };
  });

  app.get("/sessions/:id/highlights", async (req) => {
    const id = (req.params as any).id as string;
    const p = highlightsJsonPath(config.libraryDir, id);
    const highlights = readJson<any>(p) ?? [];
    return { highlights };
  });

  // Stream proxy for playback (supports Range requests)
  app.get("/sessions/:id/proxy.mp4", async (req, reply) => {
    const id = (req.params as any).id as string;
    const p = proxyVideoPath(config.libraryDir, id);
    if (!fs.existsSync(p)) return reply.notFound();
    return streamFileWithRange(reply, p, "video/mp4");
  });

  // Allow manual raw path injection (useful if OBS WS isn't wired yet)
  app.post("/sessions/:id/set-raw", async (req, reply) => {
    const id = (req.params as any).id as string;
    const body = req.body as any;
    const rawPath = body?.rawPath as string | undefined;
    if (!rawPath) return reply.badRequest("Missing rawPath");

    const session = readJson<Session>(sessionJsonPath(config.libraryDir, id));
    if (!session) return reply.notFound();

    const rawDurationSec = await probeDurationSec(rawPath);
    const updated: Session = {
      ...session,
      rawPath,
      rawDurationSec: rawDurationSec ?? session.rawDurationSec,
      updatedAt: new Date().toISOString()
    };
    writeJson(sessionJsonPath(config.libraryDir, id), updated);
    return { ok: true };
  });

  app.post("/sessions/:id/proxy", async (req, reply) => {
    const id = (req.params as any).id as string;
    const session = readJson<Session>(sessionJsonPath(config.libraryDir, id));
    if (!session?.rawPath) return reply.badRequest("Missing rawPath on session");

    const out = proxyVideoPath(config.libraryDir, id);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const res = await generateProxy(session.rawPath, out, {});
    if (res.code !== 0) return reply.internalServerError(res.stderr || "Proxy generation failed");

    const rawDurationSec = session.rawDurationSec ?? await probeDurationSec(session.rawPath);
    const proxyDurationSec = await probeDurationSec(out);
    writeJson(proxyManifestPath(config.libraryDir, id), {
      createdAt: new Date().toISOString(),
      rawPath: session.rawPath,
      proxyPath: out,
      recipe: {
        codec: "libx264",
        preset: "veryfast",
        crf: 28,
        scaleHeight: 720,
        fps: 30,
        gop: 60,
        audioCodec: "aac",
        audioBitrate: "128k"
      },
      durationSec: proxyDurationSec
    });

    const updated: Session = {
      ...session,
      rawDurationSec: rawDurationSec ?? session.rawDurationSec,
      proxyPath: out,
      updatedAt: new Date().toISOString()
    };
    writeJson(sessionJsonPath(config.libraryDir, id), updated);
    return { ok: true, proxyPath: out };
  });

  app.post("/export", async (req, reply) => {
    const body = req.body as ExportRequest & { makeCompilation?: boolean };
    const session = readJson<Session>(sessionJsonPath(config.libraryDir, body.sessionId));
    if (!session?.rawPath) return reply.badRequest("Missing rawPath on session");

    const exportRoot = clipsDir(config.libraryDir, body.sessionId);
    fs.mkdirSync(exportRoot, { recursive: true });

    const results: Array<{ itemId: string; outPath: string; code: number | null; stderr: string }> = [];
    for (let i = 0; i < body.items.length; i++) {
      const it = body.items[i];
      const label = (it.label ?? "clip").replace(/[^a-z0-9\-_.]+/gi, "_");
      const outPath = path.join(exportRoot, `${String(i + 1).padStart(4, "0")}-${label}.${body.format}`);
      const pre = body.padding?.preSec ?? 0;
      const post = body.padding?.postSec ?? 0;
      const start = Math.max(0, it.startSec - pre);
      const end = Math.max(start + 0.05, it.endSec + post);

      const r = await exportClip(session.rawPath, outPath, start, end, {
        mode: body.mode,
        format: body.format,
        videoCodec: body.videoCodec ?? "h264",
        crf: body.crf ?? 18,
        preset: body.preset ?? "veryfast"
      });

      results.push({ itemId: it.id, outPath, code: r.code, stderr: r.stderr });
    }

    const failed = results.filter((r) => r.code !== 0);
    if (failed.length > 0) {
      return reply.code(500).send({
        ok: false,
        message: "One or more clips failed to export",
        results
      });
    }

    const shouldCompile = body.makeCompilation !== false && results.length > 1;
    let compilation: { outPath: string; code: number | null; stderr: string } | null = null;

    if (shouldCompile) {
      const outPath = compilationPath(config.libraryDir, body.sessionId, body.format);
      const clipPaths = results.map((r) => r.outPath);
      const r = await createCompilation(clipPaths, outPath);
      compilation = { outPath, code: r.code, stderr: r.stderr };

      if (r.code !== 0) {
        return reply.code(500).send({
          ok: false,
          message: "Compilation generation failed",
          results,
          compilation
        });
      }
    }

    return { ok: true, results, compilation };
  });

  app.post("/archive", async (req, reply) => {
    const { sessionId } = (req.body as any) as { sessionId: string };
    const session = readJson<Session>(sessionJsonPath(config.libraryDir, sessionId));
    if (!session?.rawPath) return reply.badRequest("Missing rawPath on session");

    const outDir = archiveDir(config.libraryDir, sessionId);
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = archiveVideoPath(config.libraryDir, sessionId);

    const res = await archiveTranscode(session.rawPath, outPath);
    if (res.code !== 0) return reply.internalServerError(res.stderr || "Archive failed");

    const rawDurationSec = session.rawDurationSec ?? await probeDurationSec(session.rawPath);
    const archiveDurationSec = await probeDurationSec(outPath);
    writeJson(archiveManifestPath(config.libraryDir, sessionId), {
      createdAt: new Date().toISOString(),
      rawPath: session.rawPath,
      archivePath: outPath,
      recipe: {
        codec: "libx265",
        preset: "slow",
        crf: 23,
        audioCodec: "aac",
        audioBitrate: "192k"
      },
      verify: {
        rawDurationSec,
        archiveDurationSec,
        durationDeltaSec:
          typeof rawDurationSec === "number" && typeof archiveDurationSec === "number"
            ? Math.abs(rawDurationSec - archiveDurationSec)
            : null,
        status:
          typeof rawDurationSec === "number" && typeof archiveDurationSec === "number"
            ? Math.abs(rawDurationSec - archiveDurationSec) <= 1
              ? "duration_match"
              : "duration_mismatch"
            : "unknown"
      }
    });

    const updated: Session = {
      ...session,
      rawDurationSec: rawDurationSec ?? session.rawDurationSec,
      archivePath: outPath,
      updatedAt: new Date().toISOString()
    };
    writeJson(sessionJsonPath(config.libraryDir, sessionId), updated);

    return { ok: true, archivePath: outPath };
  });

  return app;
}
