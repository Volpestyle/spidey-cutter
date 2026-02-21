# spidey-cutter

AI-powered highlight detector and auto-editor for Marvel Rivals gameplay footage.

Detects kills, combos, clutch moments, and voice chat hype using vision AI + audio analysis, then cuts those moments into individual clips with padding.

H.265 re-encoding is now a separate script: `spidey_reencode_h265.py`.

## How it works

1. **Audio analysis** - extracts audio, finds RMS energy spikes (laughter/hype in voice chat)
2. **Visual analysis** - samples one frame every 2 seconds, sends to vision AI to detect kill markers, combat, clutch moments
3. **Clip cutting** - clusters nearby hits, applies +/-15s padding, then does lossless ffmpeg cuts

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

`ffmpeg` and `ffprobe` paths are configured at the top of the scripts. Update them to match your system.

## Usage

### Highlight cutting (`spidey_cutter.py`)

```bash
# Single video (local Qwen2.5-VL 7B by default)
python spidey_cutter.py "D:/SPIDEY CLIPS/2026-02-13 21-30-25.mkv"

# Faster local model
python spidey_cutter.py --model ollama-3b "D:/SPIDEY CLIPS/recording.mkv"

# Cloud (Gemini) - needs GOOGLE_API_KEY env var
python spidey_cutter.py --model gemini "D:/SPIDEY CLIPS/recording.mkv"

# Process all unprocessed raws in the clips folder
python spidey_cutter.py --all

# All unprocessed raws, Gemini
python spidey_cutter.py --all --model gemini
```

`--all` now tracks processed files in `auto-highlights/processed_raws.json`, so files are not reprocessed repeatedly unless the source file changes.

### H.265 re-encoding (`spidey_reencode_h265.py`)

```bash
# Re-encode one file to recording_h265.mkv
python spidey_reencode_h265.py "D:/SPIDEY CLIPS/recording.mkv"

# Re-encode all raw recordings in CLIPS_DIR
python spidey_reencode_h265.py --all

# Force NVIDIA GPU encode (if ffmpeg has hevc_nvenc)
python spidey_reencode_h265.py --all --encoder hevc_nvenc

# Re-encode and replace source files in-place
python spidey_reencode_h265.py --all --replace
```

`spidey_reencode_h265.py` now defaults to `--encoder auto`, which tries `hevc_nvenc` first and falls back to `libx265` if unavailable or if GPU encoding fails.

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
