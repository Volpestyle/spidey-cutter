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
    "ollama-7b": {
        "label": "Qwen2.5-VL 7B (local)",
        "type": "ollama",
        "description": "Best local model — good accuracy, no API key needed",
        "speed": "~2-3s/frame on 4080 Super",
        "cost": "Free",
        "recommended": True,
    },
    "ollama-3b": {
        "label": "Qwen2.5-VL 3B (local)",
        "type": "ollama",
        "description": "Faster local model — lower accuracy",
        "speed": "~1s/frame on 4080 Super",
        "cost": "Free",
    },
    "gemini": {
        "label": "Gemini 2.0 Flash",
        "type": "cloud",
        "description": "Cloud model — fast and cheap, requires API key",
        "speed": "~0.5s/frame",
        "cost": "~$0.65/video",
    },
    "claude": {
        "label": "Claude Haiku 4.5",
        "type": "cloud",
        "description": "Cloud model — highest accuracy, most expensive",
        "speed": "~1s/frame",
        "cost": "~$7.50/video",
    },
}

MAX_CONCURRENT_ANALYSIS = 2
