"""Configuration — imports shared constants from spidey_cutter, adds backend-only paths."""

from pathlib import Path

from spidey_cutter import (
    CLIPS_DIR as _CLIPS_DIR,
    FFMPEG,
    FFPROBE,
    FRAME_INTERVAL,
    HIGHLIGHT_THRESH,
    PADDING_SECS,
    MERGE_GAP,
    AUDIO_MULTIPLIER,
)

CLIPS_DIR = Path(_CLIPS_DIR)
OUTPUT_DIR = CLIPS_DIR / "auto-highlights"
SPIDEY_META_DIR = CLIPS_DIR / ".spidey"

# Ensure dirs exist
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
SPIDEY_META_DIR.mkdir(parents=True, exist_ok=True)

# Remux cache for browser-playable MP4s
REMUX_CACHE_DIR = SPIDEY_META_DIR / "remux-cache"
REMUX_CACHE_DIR.mkdir(parents=True, exist_ok=True)

# Thumbnail cache
THUMB_CACHE_DIR = SPIDEY_META_DIR / "thumbnails"
THUMB_CACHE_DIR.mkdir(parents=True, exist_ok=True)

MODELS = {
    "ollama-7b": {"label": "Qwen2.5-VL 7B (local)", "type": "ollama"},
    "ollama-3b": {"label": "Qwen2.5-VL 3B (local)", "type": "ollama"},
    "gemini":    {"label": "Gemini 2.0 Flash",       "type": "cloud"},
    "claude":    {"label": "Claude Haiku 4.5",        "type": "cloud"},
}

MAX_CONCURRENT_ANALYSIS = 2
