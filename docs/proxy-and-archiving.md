# Proxy generation & archiving

Massive raws (e.g. 230GB / 6h) are normal when recording near-lossless or high bitrate.
This app treats the raw as source-of-truth, but uses **proxies** for everything interactive.

## Proxy strategy

- Generate a 720p (or 540p) H.264 proxy with AAC audio
- Store alongside session
- UI loads proxy instantly and seeks quickly
- Final exports cut from the raw for quality

```mermaid
flowchart LR
  RAW[(Raw MKV)] -->|ffmpeg| PROXY[(Proxy MP4)]
  PROXY --> UI[Timeline UI]
  UI -->|export selections| RAW
  RAW -->|ffmpeg| CLIPS[(Clips)]
```

Recommended default proxy recipe (fast + good seeking):

```bash
ffmpeg -y -i "raw.mkv" \
  -vf "scale=-2:720,fps=30" \
  -c:v libx264 -preset veryfast -crf 28 -g 60 -keyint_min 60 \
  -c:a aac -b:a 128k \
  "proxy.mp4"
```

## Archiving strategy

Archiving is about reducing storage while preserving “export-quality”.

- **Archive transcode** (H.265 / HEVC) is usually the best ratio.
- Optionally delete the raw after verifying:
  - archive file exists
  - duration matches (ffprobe)
  - hash checksums match stored manifest

Example HEVC archive:

```bash
ffmpeg -y -i "raw.mkv" \
  -c:v libx265 -preset slow -crf 23 \
  -c:a aac -b:a 192k \
  "archive_hevc.mp4"
```

AV1 can compress further but is slower (or requires hardware encode).

## In-app flow

1) Import session (raw path)
2) Generate proxy
3) Export highlights
4) Create archive transcode
5) (Optional) Delete raw after verification

This keeps the UI fast while managing disk usage.
