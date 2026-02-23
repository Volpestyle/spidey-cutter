# Gameplay Highlight Suite (GHS)

A monorepo scaffold for **automated gameplay highlight extraction + review UI**.

## What this repo gives you

- **Overwolf companion app** (`apps/overwolf-app`) to subscribe to *Marvel Rivals* (and other supported games) **Game Events** and forward them to localhost.
- **Highlight daemon** (`services/highlight-daemon`) that:
  - listens for Overwolf events (WS)
  - connects to **OBS WebSocket** for recording state + output file path
  - stores sessions/events in a local **library**
  - generates **highlight candidates**
  - creates **proxy media** for fast UI playback
  - exports clips/compilations via **ffmpeg**
- **Desktop UI** (`apps/desktop`) to:
  - browse recordings/sessions
  - preview proxy video
  - see events on a **timeline**
  - adjust padding, merge/split, and export
  - manage **archive/compression** workflows

> Design goal: handle massive raw recordings (e.g. **230GB / 6 hours**) by creating a
> **proxy file** (lightweight) for preview + editing, while keeping the raw as the
> source-of-truth for final exports.

## High-level architecture

```mermaid
flowchart LR
  OBS[OBS Recording - MKV/MP4] -->|writes raw| RAW[(Raw file)]
  OW[Overwolf App Game Events] -->|WS JSON| D[Highlight Daemon]
  OBSWS[OBS WebSocket] -->|RecordStateChanged outputPath| D
  D -->|creates| PROXY[(Proxy file)]
  D -->|serves API| UI[Desktop UI]
  UI -->|Export request| D
  D -->|ffmpeg clip| CLIPS[(Clips/Compilation)]
  D -->|Transcode| ARCH[(Archive file)]
```

More diagrams: see **/docs**.

## Quick start (dev)

Prefer the full step-by-step walkthrough:

- `docs/setup-and-usage.md`

**Prereqs**
- Node 20+
- pnpm 9+
- ffmpeg on PATH
- OBS Studio with obs-websocket enabled (OBS 28+ includes it)
- Overwolf (Windows)

```bash
pnpm i
pnpm dev
```

`pnpm dev` starts the MVP stack:

- `@ghs/highlight-daemon`
- `@ghs/ui`

Desktop shell (optional, separate terminal):

```bash
pnpm dev:desktop
```

MVP verification:

```bash
pnpm check:mvp
```

In separate terminals (if not using root `pnpm dev`):
- Daemon: `pnpm --filter @ghs/highlight-daemon dev`
- UI (web): `pnpm --filter @ghs/ui dev`
- Desktop (Electron shell): `pnpm --filter @ghs/desktop dev`
- Overwolf app: see `apps/overwolf-app/README.md`

## Library layout

By default, the daemon writes to `./library`:

- `library/sessions/<sessionId>/session.json`
- `library/sessions/<sessionId>/events.jsonl`
- `library/sessions/<sessionId>/highlights.json`
- `library/sessions/<sessionId>/proxy.mp4` (or similar)
- `library/exports/...`
- `library/archive/...`

## Documentation

- `docs/setup-and-usage.md` (recommended first read)
- `docs/architecture.md`
- `docs/data-model.md`
- `docs/timestamping.md`
- `docs/proxy-and-archiving.md`
- `docs/ffmpeg-recipes.md`

## Repo layout

- `apps/overwolf-app` — Overwolf game-events forwarder
- `services/highlight-daemon` — local backend + ffmpeg orchestration
- `apps/ui` — Vite+React web UI (runs today)
- `apps/desktop` — Electron desktop shell for the review UI
- `packages/shared` — shared types & schemas

## Notes

This is a scaffold. You’ll still need to:
- Keep Overwolf **game id** up to date if you retarget games (`apps/overwolf-app/manifest.json` is set to Marvel Rivals `22250`).
- Implement any game-specific highlight heuristics you want (e.g., Spider-Man web-swing + KO streak logic).
- Decide your archive codec/settings depending on your hardware and preferred quality.

---  
**License:** MIT
