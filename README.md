# spidey-cutter

AI-powered highlight detector and auto-editor for Marvel Rivals gameplay footage.

Detects kills, combos, clutch moments, and voice chat hype using vision AI + audio analysis, then cuts those moments into individual clips with padding. Optionally re-encodes raw recordings at lower quality to save disk space.

## How it works

1. **Audio analysis** — extracts audio, finds RMS energy spikes (laughter/hype in voice chat)
2. **Visual analysis** — samples one frame every 2 seconds, sends to vision AI to detect kill markers, combat, clutch moments
3. **Clip cutting** — clusters nearby hits, applies ±15s padding, lossless ffmpeg cuts
4. **Raw degradation** — optional H.265 re-encode of the source file (~65% smaller)

## Models

| Flag | Model | Cost | Notes |
|------|-------|------|-------|
| `--model ollama-7b` *(default)* | Qwen2.5-VL 7B | Free | Local, ~2-3s/frame on RTX 4080 Super |
| `--model ollama-3b` | Qwen2.5-VL 3B | Free | Local, ~1s/frame, slightly lower quality |
| `--model gemini` | Gemini 2.0 Flash | ~$0.65/video | Cloud, fast |
| `--model claude` | Claude Haiku 4.5 | ~$7.50/video | Cloud, slower |

## Requirements

```bash
pip install anthropic google-genai ollama
```

For local models, install [Ollama](https://ollama.com) then:
```bash
ollama pull qwen2.5vl:7b   # or qwen2.5vl:3b
```

ffmpeg and ffprobe paths are configured at the top of the script — update them to match your system.

## Usage

```bash
# Single video (local Qwen2.5-VL 7B by default)
python spidey_cutter.py "D:/SPIDEY CLIPS/2026-02-13 21-30-25.mkv"

# Faster local model
python spidey_cutter.py --model ollama-3b "D:/SPIDEY CLIPS/recording.mkv"

# Cloud (Gemini) — needs GOOGLE_API_KEY env var
python spidey_cutter.py --model gemini "D:/SPIDEY CLIPS/recording.mkv"

# After cutting, also re-encode the raw at lower quality to save space
python spidey_cutter.py --degrade-raw "D:/SPIDEY CLIPS/recording.mkv"

# Process all unprocessed raws in the clips folder
python spidey_cutter.py --all

# All raws, Gemini, degrade after
python spidey_cutter.py --all --model gemini --degrade-raw
```

## Config

Edit the constants at the top of `spidey_cutter.py`:

| Variable | Default | Description |
|----------|---------|-------------|
| `CLIPS_DIR` | `D:\SPIDEY CLIPS` | Folder containing raw recordings |
| `FRAME_INTERVAL` | `2` | Seconds between sampled frames |
| `HIGHLIGHT_THRESH` | `6` | Min score (0-10) to flag as highlight |
| `PADDING_SECS` | `15` | Seconds of padding around each hit |
| `MERGE_GAP` | `45` | Merge hits within this many seconds |
| `AUDIO_MULTIPLIER` | `2.2` | RMS threshold multiplier for hype detection |
