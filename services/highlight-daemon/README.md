# @ghs/highlight-daemon

Local backend that connects the dots:

- Receives Overwolf forwarded game events (WebSocket)
- Receives OBS recording state (future: via obs-websocket client)
- Writes a simple file-based library under `./library`
- Generates highlight candidates
- Creates proxies and archives (ffmpeg jobs)
- Provides a REST API for the desktop UI

For full setup and workflow, see:

- `docs/setup-and-usage.md`

## Dev

```bash
pnpm --filter @ghs/highlight-daemon dev
```

## Endpoints (MVP)

- `GET /health`
- `GET /sessions`
- `GET /sessions/:id`
- `GET /sessions/:id/events`
- `GET /sessions/:id/highlights`
- `POST /sessions/:id/proxy`
- `POST /export`
- `POST /archive`

## WebSockets

- `ws://127.0.0.1:27123/overwolf` (Overwolf → daemon)
- `ws://127.0.0.1:27123/ui` (daemon → UI live updates; optional)

## FFmpeg

The daemon **spawns ffmpeg**; ensure it's on PATH.


## Proxy playback

- `GET /sessions/:id/proxy.mp4` (Range supported)
