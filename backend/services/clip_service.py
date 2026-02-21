"""Clip cutting and output listing."""

import os
from pathlib import Path

from backend.config import CLIPS_DIR, OUTPUT_DIR
import spidey_cutter


def cut_clips(video_path: str, highlights: list[dict]) -> list[dict]:
    """
    Cut highlight clips from a video.
    highlights: list of {"start": float, "end": float}
    Returns list of {"filename", "path", "start", "end", "success"}.
    """
    stem = Path(video_path).stem
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    results = []
    for idx, hl in enumerate(highlights):
        start, end = hl["start"], hl["end"]
        out_name = f"{stem}_hl_{idx+1:02d}.mkv"
        out_path = str(OUTPUT_DIR / out_name)
        ok = spidey_cutter.cut_clip(video_path, start, end, out_path)
        results.append({
            "filename": out_name,
            "path": out_path,
            "start": start,
            "end": end,
            "success": ok,
        })
    return results


def list_clips() -> list[dict]:
    """List all cut clips in the auto-highlights folder."""
    results = []
    if not OUTPUT_DIR.exists():
        return results
    for f in sorted(OUTPUT_DIR.glob("*_hl_*.mkv")):
        stat = f.stat()
        results.append({
            "id": f.stem,
            "filename": f.name,
            "path": str(f),
            "size": stat.st_size,
        })
    return results
