#!/usr/bin/env python3
"""
spidey_cutter.py
----------------
Auto-detects highlights in raw Spider-Man gameplay footage using:
  - Vision AI (kills, combos, clutch survival moments)
  - ffmpeg audio RMS analysis (voice chat laughter/hype spikes)

Then cuts those moments with ±15s padding into individual clip files.

Usage:
    python spidey_cutter.py "D:/SPIDEY CLIPS/2026-02-13 21-30-25.mkv"
    python spidey_cutter.py --model gemini "D:/SPIDEY CLIPS/2026-02-13 21-30-25.mkv"
    python spidey_cutter.py --all
    python spidey_cutter.py --all --model gemini

Model options (--model):
    ollama-7b  — Qwen2.5-VL 7B  (FREE, local, ~2-3s/frame on 4080 Super)  requires Ollama
    ollama-3b  — Qwen2.5-VL 3B  (FREE, local, ~1s/frame on 4080 Super)    requires Ollama
    gemini     — Gemini 2.0 Flash ($0.10/1M in, ~$0.65/video)             requires GOOGLE_API_KEY
    claude     — Claude Haiku 4.5 ($1.00/1M in, ~$7.50/video)             requires ANTHROPIC_API_KEY

Ollama setup (one-time):
    1. Install Ollama from https://ollama.com
    2. ollama pull qwen2.5vl:7b   (or qwen2.5vl:3b for faster/lighter)
    3. ollama serve   (or it runs automatically after install)

Requirements:
    pip install anthropic google-genai ollama
"""

import os
import sys
import json
import base64
import struct
import wave
import tempfile
import argparse
import subprocess
from pathlib import Path

# ── Paths ─────────────────────────────────────────────────────────────────────
CLIPS_DIR  = r"D:\SPIDEY CLIPS"
FFMPEG     = r"C:\Users\volpe\Downloads\LosslessCut-win-x64 (1)\resources\ffmpeg.exe"
FFPROBE    = r"C:\Users\volpe\Downloads\LosslessCut-win-x64 (1)\resources\ffprobe.exe"
OUTPUT_DIR = os.path.join(CLIPS_DIR, "auto-highlights")
PROCESSED_STATE_FILE = os.path.join(OUTPUT_DIR, "processed_raws.json")

# ── Tuning ────────────────────────────────────────────────────────────────────
FRAME_INTERVAL   = 2    # analyze one frame every N seconds (2s catches the kill ✕ icon)
HIGHLIGHT_THRESH = 6    # vision score threshold (0-10) to count as a highlight
PADDING_SECS     = 15   # seconds of context to keep before/after each hit
MERGE_GAP        = 45   # merge hits within this many seconds into one clip
AUDIO_MULTIPLIER = 2.2  # RMS must be this many × median to count as hype audio
# ──────────────────────────────────────────────────────────────────────────────

FRAME_PROMPT = (
    "This is a frame from a Marvel Rivals gameplay recording. "
    "The player is Spider-Man. Rate it as a highlight from 0 to 10.\n\n"

    "Score 9-10 — KILL CONFIRMED. Look for ANY of these:\n"
    "  • A red circle with an X (✕) icon on screen — this is the elimination marker\n"
    "  • Kill feed (top-right corner) showing character portraits linked by an arrow →, "
    "    especially if the rightmost portrait matches a name visible in the scene\n"
    "  • An enemy name tag disappearing or an enemy ragdolling/collapsing\n"
    "  • 'Elimination' or 'KO' text banner anywhere on screen\n\n"

    "Score 7-8 — HIGH ACTION. Look for:\n"
    "  • Spider-Man mid-air attacking an enemy at close range\n"
    "  • Enemy health bar nearly empty (red, low)\n"
    "  • Multiple enemies on screen being engaged simultaneously\n"
    "  • Ultimate ability animation (large VFX, screen flash, ability bar depleted)\n\n"

    "Score 5-6 — CLUTCH / INTERESTING:\n"
    "  • Player health bar (bottom center, format: NNN/250) below 60 HP\n"
    "  • Spider-Man being hit, stunned, or in a dangerous situation\n"
    "  • Objective zone being contested (payload/point visible)\n\n"

    "Score 0-2 — NOT A HIGHLIGHT:\n"
    "  • Spider-Man swinging through empty air with no enemies nearby\n"
    "  • Menu, scoreboard, loading screen, spawn room, or cutscene\n"
    "  • Spectating another player\n"
    "  • Standing idle, no combat\n\n"

    "Reply ONLY with JSON (no markdown, no explanation): "
    '{"score": <0-10>, "type": "<kill|action|clutch|nothing>", "reason": "<5 words max>"}'
)


def run(cmd: list) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True)


def get_duration(video_path: str) -> float:
    result = run([
        FFPROBE, "-v", "quiet",
        "-print_format", "json",
        "-show_format", video_path
    ])
    if result.returncode != 0:
        err = (result.stderr or result.stdout).strip() or "unknown ffprobe error"
        raise RuntimeError(f"ffprobe failed for '{video_path}': {err}")

    try:
        return float(json.loads(result.stdout)["format"]["duration"])
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
        raise RuntimeError(
            f"Could not read video duration for '{video_path}' from ffprobe output"
        ) from exc


def load_processed_state() -> dict:
    if not os.path.exists(PROCESSED_STATE_FILE):
        return {}
    try:
        with open(PROCESSED_STATE_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save_processed_state(state: dict):
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    with open(PROCESSED_STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, sort_keys=True)


def raw_signature(path: Path) -> dict:
    stat = path.stat()
    return {"size": stat.st_size, "mtime_ns": stat.st_mtime_ns}


def is_processed(path: Path, state: dict) -> bool:
    sig = state.get(str(path.resolve()))
    return isinstance(sig, dict) and sig == raw_signature(path)


def mark_processed(path: Path, state: dict):
    state[str(path.resolve())] = raw_signature(path)


# ── Audio analysis ─────────────────────────────────────────────────────────────

def find_hype_moments(video_path: str, on_progress=None, audio_multiplier=None) -> list:
    """
    Extract audio as 8kHz mono WAV, compute 1-second RMS windows,
    return timestamps that are significantly louder than the median.
    These are voice chat moments — laughter, hype, lots of talking.
    on_progress(phase, current, total, detail) — optional callback.
    """
    print("  Extracting audio for hype detection...")

    if on_progress:
        on_progress("audio", 0, 1, "Extracting audio...")

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name

    try:
        result = run([
            FFMPEG, "-y", "-i", video_path,
            "-vn",
            "-acodec", "pcm_s16le",
            "-ar", "8000",   # 8kHz mono — tiny file, fast to process
            "-ac", "1",
            wav_path
        ])
        if result.returncode != 0 or not os.path.exists(wav_path):
            print("  Warning: audio extraction failed, skipping audio analysis")
            return []

        rms_by_second = []
        with wave.open(wav_path, "rb") as wf:
            sr = wf.getframerate()
            window = sr  # 1 second of samples
            while True:
                raw = wf.readframes(window)
                if len(raw) < window * 2:
                    break
                samples = struct.unpack(f"{len(raw)//2}h", raw)
                rms = (sum(s * s for s in samples) / len(samples)) ** 0.5
                rms_by_second.append(rms)

                # Report progress every ~30 seconds so cancellation can be checked
                if on_progress and len(rms_by_second) % 30 == 0:
                    on_progress("audio", len(rms_by_second), len(rms_by_second),
                                "Analyzing audio...")

        if not rms_by_second:
            return []

        sorted_rms = sorted(rms_by_second)
        median_rms = sorted_rms[len(sorted_rms) // 2]
        _audio_mult = audio_multiplier if audio_multiplier is not None else AUDIO_MULTIPLIER
        threshold  = median_rms * _audio_mult

        # Collect timestamps above threshold, deduplicate within 5s
        hits = []
        for i, rms in enumerate(rms_by_second):
            if rms > threshold:
                ts = float(i)
                if not hits or ts - hits[-1] > 5.0:
                    hits.append(ts)

        print(f"  Found {len(hits)} hype audio moments")
        if on_progress:
            on_progress("audio", len(rms_by_second), len(rms_by_second),
                        f"Found {len(hits)} hype audio moments")
        return hits

    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)


# ── Visual analysis ────────────────────────────────────────────────────────────

def extract_frame(video_path: str, timestamp: float, output_path: str) -> bool:
    """Extract a single downscaled frame as JPEG at the given timestamp."""
    result = run([
        FFMPEG, "-y",
        "-ss", str(timestamp),
        "-i", video_path,
        "-vframes", "1",
        "-vf", "scale=960:-2",   # ~960px wide reduces token cost
        "-q:v", "5",
        output_path
    ])
    return result.returncode == 0 and os.path.exists(output_path)


def extract_sampled_frames_batch(video_path: str, duration: float, tmpdir: str, frame_interval=None) -> list[tuple[float, str]]:
    """
    Extract sampled frames in a single ffmpeg invocation.
    Returns list of (timestamp, frame_path).
    """
    _fi = frame_interval if frame_interval is not None else FRAME_INTERVAL
    pattern = os.path.join(tmpdir, "frame_%06d.jpg")
    result = run([
        FFMPEG, "-y",
        "-i", video_path,
        "-vf", f"fps=1/{_fi},scale=960:-2",
        "-q:v", "5",
        pattern,
    ])
    if result.returncode != 0:
        return []

    frame_paths = sorted(Path(tmpdir).glob("frame_*.jpg"))
    sampled = []
    for i, frame in enumerate(frame_paths):
        ts = float(i * _fi)
        if ts > duration:
            break
        sampled.append((ts, str(frame)))
    return sampled


def _parse_vision_response(text: str) -> dict:
    """Parse JSON from a vision model response, stripping markdown fences."""
    text = text.strip()
    if "```" in text:
        text = text.split("```")[1].lstrip("json").strip()
    return json.loads(text)


def normalize_vision_result(result: dict) -> dict:
    """Normalize model output to stable types."""
    if not isinstance(result, dict):
        result = {}

    try:
        score = float(result.get("score", 0))
    except (TypeError, ValueError):
        score = 0.0
    score = max(0.0, min(10.0, score))

    kind = str(result.get("type", "nothing") or "nothing").strip().lower()
    reason = str(result.get("reason", "") or "").strip()

    return {"score": score, "type": kind or "nothing", "reason": reason or "n/a"}


import time as _time

_FALLBACK_RESULT = {"score": 0, "type": "error", "reason": "api error"}


def _safe_analyze_frame(fn, *args, retries: int = 1) -> dict:
    """Call a frame analysis function with retry on transient errors."""
    for attempt in range(1 + retries):
        try:
            return fn(*args)
        except Exception as exc:
            if attempt < retries:
                _time.sleep(2)
                continue
            return {"score": 0, "type": "error", "reason": f"{type(exc).__name__}: {exc}"}


def _analyze_frame_claude_inner(client, frame_path: str) -> dict:
    with open(frame_path, "rb") as f:
        image_b64 = base64.standard_b64encode(f.read()).decode("utf-8")

    response = client.messages.create(
        model="claude-haiku-4-5",
        max_tokens=200,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {
                    "type": "base64", "media_type": "image/jpeg", "data": image_b64
                }},
                {"type": "text", "text": FRAME_PROMPT}
            ]
        }]
    )
    return _parse_vision_response(response.content[0].text)


def analyze_frame_claude(client, frame_path: str) -> dict:
    """Ask Claude Haiku to rate this frame. Returns {"score", "type", "reason"}."""
    return _safe_analyze_frame(_analyze_frame_claude_inner, client, frame_path)


def _analyze_frame_gemini_inner(client, frame_path: str) -> dict:
    from google.genai import types as gtypes
    with open(frame_path, "rb") as f:
        image_bytes = f.read()

    response = client.models.generate_content(
        model="gemini-2.0-flash",
        contents=[
            gtypes.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"),
            FRAME_PROMPT,
        ]
    )
    return _parse_vision_response(response.text)


def analyze_frame_gemini(client, frame_path: str) -> dict:
    """Ask Gemini 2.0 Flash to rate this frame. Returns {"score", "type", "reason"}."""
    return _safe_analyze_frame(_analyze_frame_gemini_inner, client, frame_path)


def _analyze_frame_ollama_inner(model_tag: str, frame_path: str) -> dict:
    import ollama
    with open(frame_path, "rb") as f:
        image_bytes = f.read()

    response = ollama.chat(
        model=model_tag,
        messages=[{
            "role": "user",
            "content": FRAME_PROMPT,
            "images": [image_bytes],
        }]
    )
    return _parse_vision_response(response["message"]["content"])


def analyze_frame_ollama(model_tag: str, frame_path: str) -> dict:
    """Ask a local Ollama vision model to rate this frame. No API key needed."""
    return _safe_analyze_frame(_analyze_frame_ollama_inner, model_tag, frame_path)


MODEL_LABELS = {
    "gemini":    "Gemini 2.0 Flash",
    "claude":    "Claude Haiku 4.5",
    "ollama-7b": "Qwen2.5-VL 7B (local)",
    "ollama-3b": "Qwen2.5-VL 3B (local)",
}

OLLAMA_TAGS = {
    "ollama-7b": "qwen2.5vl:7b",
    "ollama-3b": "qwen2.5vl:3b",
}


def find_visual_highlights(video_path: str, duration: float, client, model: str,
                           on_progress=None, frame_interval=None, highlight_thresh=None) -> list:
    """
    Sample frames across the video and return timestamps rated as highlights.
    on_progress(phase, current, total, detail) — optional callback.
    """
    _fi = frame_interval if frame_interval is not None else FRAME_INTERVAL
    _ht = highlight_thresh if highlight_thresh is not None else HIGHLIGHT_THRESH
    estimated_frames = int(duration / _fi)
    print(f"  Analyzing ~{estimated_frames} frames with {MODEL_LABELS[model]}...")

    # Build the right callable for this model
    if model == "gemini":
        def analyze_fn(frame_path):
            return analyze_frame_gemini(client, frame_path)
    elif model == "claude":
        def analyze_fn(frame_path):
            return analyze_frame_claude(client, frame_path)
    else:  # ollama-7b / ollama-3b
        tag = OLLAMA_TAGS[model]
        def analyze_fn(frame_path):
            return analyze_frame_ollama(tag, frame_path)

    def process_frame(i: int, total_frames: int, ts: float, frame_path: str):
        result = normalize_vision_result(analyze_fn(frame_path))

        if result["score"] >= _ht:
            hits.append(float(ts))
            hh, mm, ss = int(ts // 3600), int((ts % 3600) // 60), ts % 60
            print(f"    ✓ {hh:02d}:{mm:02d}:{ss:05.2f}  "
                  f"[{result['type']}] {result['score']}/10 — {result['reason']}")

        if on_progress:
            on_progress("visual", i + 1, total_frames, {
                "timestamp": float(ts),
                "result": result,
            })

        if (i + 1) % 100 == 0:
            print(f"    ... {i+1}/{total_frames} frames done")

    hits = []
    with tempfile.TemporaryDirectory() as tmpdir:
        sampled = extract_sampled_frames_batch(video_path, duration, tmpdir, frame_interval=_fi)
        if sampled:
            total_frames = len(sampled)
            print(f"  Extracted {total_frames} sampled frame(s) in one pass")
            for i, (ts, frame_path) in enumerate(sampled):
                process_frame(i, total_frames, ts, frame_path)
        else:
            print("  Warning: batch frame extraction failed, falling back to per-frame mode")
            total_frames = estimated_frames
            for i, ts in enumerate(range(0, int(duration), _fi)):
                frame_path = os.path.join(tmpdir, f"frame_{i:06d}.jpg")
                if not extract_frame(video_path, float(ts), frame_path):
                    continue
                process_frame(i, total_frames, float(ts), frame_path)

    print(f"  Found {len(hits)} visual highlights")
    return hits


# ── Clip assembly ──────────────────────────────────────────────────────────────

def merge_timestamps(timestamps: list, gap: float, padding: float, duration: float) -> list:
    """
    Cluster nearby timestamps, apply padding, merge overlapping padded windows.
    Returns list of (start_sec, end_sec) tuples.
    """
    if not timestamps:
        return []

    ts = sorted(timestamps)
    clusters = []
    cs, ce = ts[0], ts[0]
    for t in ts[1:]:
        if t - ce <= gap:
            ce = t
        else:
            clusters.append((cs, ce))
            cs, ce = t, t
    clusters.append((cs, ce))

    # Apply padding and clamp
    padded = [(max(0.0, s - padding), min(duration, e + padding)) for s, e in clusters]

    # Merge overlapping
    merged = [list(padded[0])]
    for s, e in padded[1:]:
        if s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])

    return [(s, e) for s, e in merged]


def cut_clip(video_path: str, start: float, end: float, output_path: str) -> bool:
    """
    Fast lossless cut. Not frame-perfect but starts at nearest keyframe
    (usually within a second). Much faster than re-encoding.
    """
    result = run([
        FFMPEG, "-y",
        "-ss", str(start),
        "-to", str(end),
        "-i", video_path,
        "-c", "copy",
        output_path
    ])
    if result.returncode != 0:
        err = (result.stderr or result.stdout).strip() or "ffmpeg cut failed"
        print(f"    Warning: failed to cut clip -> {Path(output_path).name}: {err}")
        return False
    if not os.path.exists(output_path) or os.path.getsize(output_path) == 0:
        print(f"    Warning: failed to cut clip -> {Path(output_path).name}: no output file")
        return False
    return True


# ── Video metadata ─────────────────────────────────────────────────────────

def get_video_info(video_path: str) -> dict:
    """Return metadata dict for a video file (duration, size, codecs)."""
    result = run([
        FFPROBE, "-v", "quiet",
        "-print_format", "json",
        "-show_format", "-show_streams", video_path
    ])
    if result.returncode != 0:
        raise RuntimeError(f"ffprobe failed for '{video_path}'")
    data = json.loads(result.stdout)
    fmt = data.get("format", {})
    streams = data.get("streams", [])
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
    return {
        "duration": float(fmt.get("duration", 0)),
        "size": int(fmt.get("size", 0)),
        "video_codec": video_stream.get("codec_name", "unknown"),
        "width": int(video_stream.get("width", 0)),
        "height": int(video_stream.get("height", 0)),
        "filename": Path(video_path).name,
    }


# -- Main pipeline -----------------------------------------------------------

def make_client(model: str):
    """Instantiate the appropriate API client. Ollama needs no client object."""
    if model == "gemini":
        import google.genai as genai
        return genai.Client(api_key=os.environ["GOOGLE_API_KEY"])
    elif model == "claude":
        import anthropic
        return anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
    else:
        return None  # ollama-7b / ollama-3b: no client needed


def analyze_video(video_path: str, model: str = "ollama-7b", on_progress=None,
                   padding_secs=None, frame_interval=None, merge_gap=None,
                   highlight_thresh=None, audio_multiplier=None) -> dict:
    """
    Run audio + visual analysis, return structured result (no cutting).
    Returns dict with keys: audio_hits, visual_hits, all_hits, highlights, duration.
    on_progress(phase, current, total, detail) — optional callback for UI progress.
    """
    duration = get_duration(video_path)
    client = make_client(model)

    if on_progress:
        on_progress("started", 0, 1, {"duration": duration, "model": model})

    _fi = frame_interval if frame_interval is not None else FRAME_INTERVAL
    _mg = merge_gap if merge_gap is not None else MERGE_GAP
    _ps = padding_secs if padding_secs is not None else PADDING_SECS

    audio_hits = find_hype_moments(video_path, on_progress=on_progress,
                                    audio_multiplier=audio_multiplier)

    # Check cancellation between phases
    if on_progress:
        on_progress("visual", 0, int(duration / _fi),
                     "Starting visual analysis...")

    visual_hits = find_visual_highlights(video_path, duration, client, model,
                                         on_progress=on_progress,
                                         frame_interval=frame_interval,
                                         highlight_thresh=highlight_thresh)

    all_hits = sorted(set(visual_hits + audio_hits))
    highlights = merge_timestamps(all_hits, gap=_mg, padding=_ps,
                                  duration=duration)

    result = {
        "audio_hits": audio_hits,
        "visual_hits": visual_hits,
        "all_hits": all_hits,
        "highlights": [{"start": s, "end": e} for s, e in highlights],
        "duration": duration,
        "model": model,
    }

    if on_progress:
        on_progress("done", 1, 1, result)

    return result


def process_video(video_path: str, model: str = "ollama-7b") -> bool:
    p = Path(video_path)
    print(f"\n{'='*60}")
    print(f"  {p.name}")
    print(f"  {p.stat().st_size/1e9:.1f} GB")
    print(f"{'='*60}")

    client = make_client(model)

    try:
        duration = get_duration(video_path)
    except Exception as exc:
        print(f"  Error: {exc}")
        return False

    h, m, s = int(duration // 3600), int((duration % 3600) // 60), duration % 60
    print(f"  Duration: {h:02d}:{m:02d}:{s:05.2f}")

    # 1. Audio
    print("\n[1/3] Audio hype detection...")
    audio_hits = find_hype_moments(video_path)

    # 2. Visual
    print(f"\n[2/3] Visual highlight detection ({model})...")
    visual_hits = find_visual_highlights(video_path, duration, client, model)

    # 3. Cut
    all_hits = sorted(set(visual_hits + audio_hits))
    clips = merge_timestamps(all_hits, gap=MERGE_GAP, padding=PADDING_SECS, duration=duration)

    print(f"\n[3/3] Cutting {len(clips)} clips...")
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    cut_failures = 0
    for idx, (start, end) in enumerate(clips):
        out_name = f"{p.stem}_hl_{idx+1:02d}.mkv"
        out_path = os.path.join(OUTPUT_DIR, out_name)
        sh, sm, ss = int(start // 3600), int((start % 3600) // 60), start % 60
        eh, em, es = int(end // 3600), int((end % 3600) // 60), end % 60
        print(f"  [{idx+1}/{len(clips)}] {sh:02d}:{sm:02d}:{ss:05.2f} -> "
              f"{eh:02d}:{em:02d}:{es:05.2f}  ({end-start:.0f}s)  ->  {out_name}")
        if not cut_clip(video_path, start, end, out_path):
            cut_failures += 1

    print(f"\n  Clips saved to: {OUTPUT_DIR}")
    if cut_failures:
        print(f"  Warning: {cut_failures} clip(s) failed to cut")
    return cut_failures == 0

def main():
    parser = argparse.ArgumentParser(
        description="Spidey Clips auto-editor — AI highlight detection + cutting"
    )
    parser.add_argument("video", nargs="?", help="Path to a raw .mkv to process")
    parser.add_argument(
        "--model",
        choices=["ollama-7b", "ollama-3b", "gemini", "claude"],
        default="ollama-7b",
        help=(
            "Vision model (default: ollama-7b). "
            "ollama-7b/3b=local free Qwen2.5-VL, "
            "gemini=Gemini 2.0 Flash (~$0.65/video), "
            "claude=Haiku 4.5 (~$7.50/video)"
        )
    )
    parser.add_argument(
        "--all", action="store_true",
        help="Process all large raw MKV files in CLIPS_DIR (tracks processed state, >1GB)"
    )
    args = parser.parse_args()

    # Check API keys — Ollama runs locally so needs neither
    if args.model == "gemini":
        if not os.environ.get("GOOGLE_API_KEY"):
            print("Error: GOOGLE_API_KEY is not set.")
            print("Get a free key at: https://aistudio.google.com/apikey")
            print("Then run:  set GOOGLE_API_KEY=AIza...")
            sys.exit(1)
    elif args.model == "claude":
        if not os.environ.get("ANTHROPIC_API_KEY"):
            print("Error: ANTHROPIC_API_KEY is not set.")
            print("Run:  set ANTHROPIC_API_KEY=sk-ant-...")
            sys.exit(1)
    else:  # ollama-7b / ollama-3b
        import ollama as _ollama
        tag = OLLAMA_TAGS[args.model]
        try:
            _ollama.show(tag)
        except Exception:
            print(f"Error: Ollama model '{tag}' not found locally.")
            print(f"Run:  ollama pull {tag}")
            print("Also make sure Ollama is running (ollama serve).")
            sys.exit(1)

    if args.all:
        state = load_processed_state()
        raws = sorted(
            (f for f in Path(CLIPS_DIR).glob("*.mkv")
             if "cut-merged" not in f.name
             and "_hl_" not in f.name
             and "_h265" not in f.name
             and not is_processed(f, state)
             and f.stat().st_size > 1_000_000_000),
            key=lambda f: f.stat().st_size, reverse=True
        )
        if not raws:
            print("No unprocessed raw files found.")
            return
        print(f"Found {len(raws)} raw files:")
        for r in raws:
            print(f"  {r.name}  ({r.stat().st_size/1e9:.1f} GB)")
        print()
        for r in raws:
            if process_video(str(r), model=args.model):
                mark_processed(r, state)
                save_processed_state(state)

    elif args.video:
        process_video(args.video, model=args.model)

    else:
        parser.print_help()


if __name__ == "__main__":
    main()



