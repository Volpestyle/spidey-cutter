"""Configuration — mirrors constants from spidey_cutter.py."""

from pathlib import Path

CLIPS_DIR = Path(r"D:\SPIDEY CLIPS")
FFMPEG = r"C:\Users\volpe\Downloads\LosslessCut-win-x64 (1)\resources\ffmpeg.exe"
FFPROBE = r"C:\Users\volpe\Downloads\LosslessCut-win-x64 (1)\resources\ffprobe.exe"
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

# Analysis tuning (re-exported from spidey_cutter)
FRAME_INTERVAL = 2
HIGHLIGHT_THRESH = 6
PADDING_SECS = 15
MERGE_GAP = 45
AUDIO_MULTIPLIER = 2.2

MODELS = {
    "ollama-7b": {"label": "Qwen2.5-VL 7B (local)", "type": "ollama"},
    "ollama-3b": {"label": "Qwen2.5-VL 3B (local)", "type": "ollama"},
    "gemini":    {"label": "Gemini 2.0 Flash",       "type": "cloud"},
    "claude":    {"label": "Claude Haiku 4.5",        "type": "cloud"},
}
