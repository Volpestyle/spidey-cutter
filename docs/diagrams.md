# Mermaid diagrams

## Data flow (event → clip)

```mermaid
flowchart LR
  OW[Overwolf Events] -->|tEpochMs| D[Daemon]
  OBS[OBS Start Time] --> D
  D -->|offsetSec| IDX[Event Index]
  IDX --> HL[Highlight Candidates]
  HL -->|selection| EXP[Export Plan]
  EXP -->|ffmpeg| CLIPS[Clips]
```

## Archive lifecycle

```mermaid
stateDiagram-v2
  [*] --> RawOnly
  RawOnly --> ProxyReady: create proxy
  ProxyReady --> Exported: export clips
  Exported --> Archived: archive transcode
  Archived --> RawDeleted: delete raw after verify
  RawDeleted --> [*]
```
