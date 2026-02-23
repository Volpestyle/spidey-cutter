# Architecture

The system has three runtime components:

1) **Overwolf app**: subscribes to game events and forwards them to localhost.
2) **Highlight daemon**: receives events, tracks OBS recording sessions, and runs ffmpeg jobs.
3) **Desktop UI**: review, timeline editing, export.

## Component diagram

```mermaid
flowchart TB
  subgraph GamePC["Windows PC"]
    OBS[OBS Studio]
    OW[Overwolf App]
    D[Highlight Daemon]
    UI[Desktop UI]
    FFMPEG[ffmpeg]
    OBS -->|writes| RAW[(Raw Recording)]
    OBS -->|obs-websocket| D
    OW -->|WS JSON: events| D
    D -->|REST/WS| UI
    D -->|spawn| FFMPEG
    FFMPEG -->|reads| RAW
    FFMPEG -->|writes| PROXY[(Proxy)]
    FFMPEG -->|writes| CLIP[(Clips)]
    FFMPEG -->|writes| ARCH[(Archive)]
    D --> LIB[(Library Folder)]
    LIB --- RAW
    LIB --- PROXY
    LIB --- CLIP
    LIB --- ARCH
  end
```

## Event → Highlight pipeline

```mermaid
sequenceDiagram
  participant OW as Overwolf App
  participant D as Daemon
  participant OBS as OBS (WebSocket)
  participant FS as Filesystem
  participant UI as Desktop UI

  OBS->>D: RecordStateChanged(start)
  D->>FS: create session folder
  OW->>D: event {t, name, data}
  D->>FS: append events.jsonl
  D->>D: generate candidates (rules + scoring)
  D->>FS: write highlights.json

  UI->>D: GET /sessions
  D->>UI: list sessions
  UI->>D: POST /sessions/:id/proxy
  D->>FS: ffmpeg generate proxy.mp4
  UI->>D: GET /sessions/:id/events
  UI->>D: GET /sessions/:id/highlights
  UI->>D: POST /export (clip set)
  D->>FS: ffmpeg export clips
  OBS->>D: RecordStateChanged(stop, outputPath)
  D->>FS: finalize session.json
```

## Daemon state machine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Recording: OBS start
  Recording --> Recording: game events
  Recording --> Stopping: OBS stop
  Stopping --> PostProcess: raw path known
  PostProcess --> Idle: session finalized
  PostProcess --> Error: job failure
  Error --> Idle: user retry/reset
```


## Ports

- Daemon API: `27123`
- UI (web): `27124`
