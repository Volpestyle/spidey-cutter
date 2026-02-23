# Setup & User Guide (MVP)

This is the quickest path from a fresh checkout to exported highlights.

## 1) Prerequisites

- Windows with Overwolf installed (for game events)
- Node 20+
- `pnpm` via Corepack
- `ffmpeg` and `ffprobe` available on PATH
- OBS Studio 28+ (obs-websocket is built in)

Check tools:

```bash
node -v
corepack pnpm -v
ffmpeg -version
ffprobe -version
```

## 2) Install dependencies

From repo root:

```bash
corepack pnpm install
```

## 3) Configure OBS for compatibility

This MVP works best when OBS provides one recording file per session and exposes record state over WebSocket.

### Required

1. In OBS, enable WebSocket server:
   - `Tools` -> `WebSocket Server Settings`
   - Enable server
   - Port: `4455` (default expected by daemon)
   - If you set a password, also set `GHS_OBS_PASSWORD`

2. Keep daemon OBS env aligned (defaults are already correct):
   - `GHS_OBS_HOST=127.0.0.1`
   - `GHS_OBS_PORT=4455`

### Recommended recording settings

- Recording format: `mkv` (safer) or `mp4`
- Record to a single file per session (disable split recording for now)
- Use common codecs that ffmpeg handles well (H.264/H.265 + AAC)

Why: current MVP expects a single `outputPath` from OBS stop events.

## 4) Configure Overwolf app

`apps/overwolf-app/manifest.json` is already set for Marvel Rivals (`game_id: 22250`).

Load the app:

1. Enable Overwolf developer mode
2. Load unpacked app from `apps/overwolf-app`
3. Launch Marvel Rivals

## 5) Start GHS services

In repo root:

```bash
corepack pnpm dev
```

This starts:

- daemon: `http://127.0.0.1:27123`
- web UI: `http://127.0.0.1:27124`

## 6) Record and ingest a session

Recommended order:

1. Start daemon + UI
2. Start Overwolf app
3. Start OBS recording
4. Play match
5. Stop recording

The daemon should create/update a session automatically from OBS + Overwolf events.

## 7) Review and export highlights

In the UI:

1. Select a session
2. If raw path is missing, click `Set Raw Path` and paste absolute recording path
3. Click `Generate Proxy`
4. Select highlight candidates
5. Click `Export`
6. (Optional) Click `Create Archive (HEVC)`

## 8) Verify everything is healthy

Run full checks:

```bash
corepack pnpm check:mvp
```

This runs:

- typecheck
- lint
- tests
- builds
- daemon smoke test (health + mock Overwolf kill event -> highlight created)

## Troubleshooting

### UI is up but no sessions appear

- Confirm OBS recording actually started/stopped while daemon was running
- Confirm Overwolf app is loaded and connected
- Check daemon logs for OBS connection errors

### OBS warnings: `ECONNREFUSED 127.0.0.1:4455`

- OBS is not running, WebSocket disabled, wrong port, or firewall blocked
- Re-check OBS WebSocket settings and daemon env

### Session exists but proxy playback is unavailable

- Set raw path manually in UI
- Ensure `ffmpeg`/`ffprobe` are installed and on PATH
- Regenerate proxy

### Highlights are empty

- Current MVP heuristic is kill-event based
- Confirm Overwolf is emitting kill events for the match/game mode

### Desktop app fails to launch on Linux

- Install missing Electron runtime libs (for example `libnss3`)
- Web UI (`pnpm dev`) remains the primary MVP path

## Current MVP limits

- Highlight rules are basic (`kill` event windows)
- Multi-file OBS split recordings are not fully handled yet
- Desktop shell exists, but web UI is the primary tested workflow
