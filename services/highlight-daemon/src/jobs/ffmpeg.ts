import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface SpawnResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

export function runCmd(cmd: string, args: string[], cwd?: string): Promise<SpawnResult> {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd, shell: false });
    let stdout = "";
    let stderr = "";
    let settled = false;

    p.stdout.on("data", (d) => (stdout += d.toString()));
    p.stderr.on("data", (d) => (stderr += d.toString()));

    p.on("error", (err) => {
      if (settled) return;
      settled = true;
      resolve({
        code: -1,
        stdout,
        stderr: stderr || String(err)
      });
    });

    p.on("close", (code) => {
      if (settled) return;
      settled = true;
      resolve({ code, stdout, stderr });
    });
  });
}

export interface ProxyOptions {
  scaleHeight: number; // 720 default
  fps: number;         // 30 default
  crf: number;         // 28 default
  preset: string;      // veryfast default
}

export async function generateProxy(rawPath: string, proxyPath: string, opts: Partial<ProxyOptions> = {}) {
  const o: ProxyOptions = {
    scaleHeight: 720,
    fps: 30,
    crf: 28,
    preset: "veryfast",
    ...opts
  };

  const vf = `scale=-2:${o.scaleHeight},fps=${o.fps}`;
  const args = [
    "-y",
    "-i", rawPath,
    "-vf", vf,
    "-c:v", "libx264",
    "-preset", o.preset,
    "-crf", String(o.crf),
    "-g", "60",
    "-keyint_min", "60",
    "-c:a", "aac",
    "-b:a", "128k",
    proxyPath
  ];

  return runCmd("ffmpeg", args);
}

export interface ExportClipOptions {
  mode: "accurate" | "fast";
  format: "mp4" | "mkv";
  crf: number;
  preset: string;
  videoCodec: "h264" | "hevc";
}

export async function exportClip(
  rawPath: string,
  outPath: string,
  startSec: number,
  endSec: number,
  opts: Partial<ExportClipOptions> = {}
) {
  const o: ExportClipOptions = {
    mode: "accurate",
    format: "mp4",
    crf: 18,
    preset: "veryfast",
    videoCodec: "h264",
    ...opts
  };

  const duration = Math.max(0.05, endSec - startSec);

  if (o.mode === "fast") {
    // Keyframe-limited copy; good when your raw is already in a suitable container/codec
    const args = ["-y", "-ss", String(startSec), "-t", String(duration), "-i", rawPath, "-c", "copy", outPath];
    return runCmd("ffmpeg", args);
  }

  const vCodec = o.videoCodec === "hevc" ? "libx265" : "libx264";
  const args = [
    "-y",
    "-ss", String(startSec),
    "-t", String(duration),
    "-i", rawPath,
    "-c:v", vCodec,
    "-preset", o.preset,
    "-crf", String(o.crf),
    "-c:a", "aac",
    "-b:a", "192k",
    outPath
  ];
  return runCmd("ffmpeg", args);
}

export async function archiveTranscode(rawPath: string, outPath: string) {
  // Default: HEVC CRF 23 slow. Adjust to taste / hardware.
  const args = [
    "-y",
    "-i", rawPath,
    "-c:v", "libx265",
    "-preset", "slow",
    "-crf", "23",
    "-c:a", "aac",
    "-b:a", "192k",
    outPath
  ];
  return runCmd("ffmpeg", args);
}

export async function createCompilation(clipPaths: string[], outPath: string) {
  if (clipPaths.length === 0) {
    return <SpawnResult>{ code: 0, stdout: "", stderr: "" };
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ghs-concat-"));
  const filesTxt = path.join(tempDir, "files.txt");

  // ffmpeg concat list format, with single-quote escaping.
  const contents = clipPaths
    .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
    .join("\n");

  fs.writeFileSync(filesTxt, contents, "utf-8");
  const args = ["-y", "-f", "concat", "-safe", "0", "-i", filesTxt, "-c", "copy", outPath];
  const result = await runCmd("ffmpeg", args, tempDir);

  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // best-effort cleanup
  }

  return result;
}

export async function probeDurationSec(mediaPath: string): Promise<number | null> {
  const args = [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    mediaPath
  ];

  const res = await runCmd("ffprobe", args);
  if (res.code !== 0) return null;

  const raw = res.stdout.trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
