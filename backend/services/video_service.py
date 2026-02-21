"""Video file discovery, metadata, MP4 remux cache, and thumbnail extraction."""

import hashlib
import subprocess
import threading
from pathlib import Path

from backend.config import CLIPS_DIR, FFMPEG, FFPROBE, REMUX_CACHE_DIR, THUMB_CACHE_DIR

_locks_guard = threading.Lock()
_remux_locks: dict[str, threading.Lock] = {}
_thumb_locks: dict[str, threading.Lock] = {}


def _cache_lock(lock_map: dict[str, threading.Lock], key: str) -> threading.Lock:
    with _locks_guard:
        lock = lock_map.get(key)
        if lock is None:
            lock = threading.Lock()
            lock_map[key] = lock
        return lock


# Deterministic short ID from filename
def video_id(path: Path) -> str:
    return hashlib.sha256(path.name.encode()).hexdigest()[:12]


def list_videos() -> list[dict]:
    """List raw MKV files in CLIPS_DIR (excludes highlight clips and re-encodes)."""
    results = []
    for f in sorted(CLIPS_DIR.glob("*.mkv")):
        if any(tag in f.name for tag in ("_hl_", "cut-merged", "_h265")):
            continue
        stat = f.stat()
        results.append({
            "id": video_id(f),
            "filename": f.name,
            "path": str(f),
            "size": stat.st_size,
        })
    return results


def find_video(vid: str) -> Path | None:
    """Resolve a video ID back to its file path."""
    for f in CLIPS_DIR.glob("*.mkv"):
        if video_id(f) == vid:
            return f
    return None


def get_metadata(video_path: Path) -> dict:
    """Get duration, codecs, resolution via ffprobe."""
    result = subprocess.run(
        [FFPROBE, "-v", "quiet", "-print_format", "json",
         "-show_format", "-show_streams", str(video_path)],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        return {"error": "ffprobe failed"}

    import json
    data = json.loads(result.stdout)
    fmt = data.get("format", {})
    vs = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    return {
        "duration": float(fmt.get("duration", 0)),
        "size": int(fmt.get("size", 0)),
        "video_codec": vs.get("codec_name", "unknown"),
        "width": int(vs.get("width", 0)),
        "height": int(vs.get("height", 0)),
        "filename": video_path.name,
    }


def get_remuxed_mp4(video_path: Path) -> Path:
    """
    Return path to a browser-playable MP4 (remuxed, no re-encode).
    Caches in .spidey/remux-cache/ keyed by video ID.
    """
    vid = video_id(video_path)
    mp4_path = REMUX_CACHE_DIR / f"{vid}.mp4"
    if mp4_path.exists() and mp4_path.stat().st_size > 0:
        return mp4_path

    lock = _cache_lock(_remux_locks, vid)
    with lock:
        if mp4_path.exists() and mp4_path.stat().st_size > 0:
            return mp4_path
        result = subprocess.run(
            [FFMPEG, "-y", "-i", str(video_path), "-c", "copy",
             "-movflags", "+faststart", str(mp4_path)],
            capture_output=True,
            text=True,
        )
        if result.returncode != 0 or not mp4_path.exists() or mp4_path.stat().st_size == 0:
            mp4_path.unlink(missing_ok=True)
    return mp4_path


def get_thumbnail(video_path: Path) -> Path:
    """Extract a thumbnail from ~10s into the video. Cached."""
    vid = video_id(video_path)
    thumb_path = THUMB_CACHE_DIR / f"{vid}.jpg"
    if thumb_path.exists() and thumb_path.stat().st_size > 0:
        return thumb_path

    lock = _cache_lock(_thumb_locks, vid)
    with lock:
        if thumb_path.exists() and thumb_path.stat().st_size > 0:
            return thumb_path
        result = subprocess.run(
            [FFMPEG, "-y", "-ss", "10", "-i", str(video_path),
             "-vframes", "1", "-vf", "scale=320:-2", "-q:v", "5", str(thumb_path)],
            capture_output=True,
            text=True,
        )
        if result.returncode != 0 or not thumb_path.exists():
            thumb_path.unlink(missing_ok=True)
    return thumb_path
