# FFmpeg recipes

## Accurate clip export (recommended)

Re-encode for frame-accurate cuts:

```bash
ffmpeg -y -ss {start} -to {end} -i "raw.mkv" \
  -c:v libx264 -preset veryfast -crf 18 \
  -c:a aac -b:a 192k \
  "clip.mp4"
```

## Fast clip export (keyframe-limited)

```bash
ffmpeg -y -ss {start} -to {end} -i "raw.mkv" -c copy "clip.mkv"
```

## Create a compilation

- Export clips to a folder
- Create `files.txt`:
  ```text
  file 'clip-0001.mp4'
  file 'clip-0002.mp4'
  ```
- Then:
  ```bash
  ffmpeg -f concat -safe 0 -i files.txt -c copy compilation.mp4
  ```

## Proxy (seek-friendly)

```bash
ffmpeg -y -i "raw.mkv" \
  -vf "scale=-2:720,fps=30" \
  -c:v libx264 -preset veryfast -crf 28 -g 60 -keyint_min 60 \
  -c:a aac -b:a 128k \
  "proxy.mp4"
```
