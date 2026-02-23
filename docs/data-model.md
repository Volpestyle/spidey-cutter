# Data model

The daemon writes a simple file-based library (easy to inspect, back up, and sync).

## Folder layout

```text
library/
  sessions/
    <sessionId>/
      session.json
      events.jsonl
      highlights.json
      proxy/
        proxy.mp4
        proxy.json
      exports/
        clips/
          clip-0001.mp4
          ...
        compilation.mp4
      archive/
        archive.mp4
        archive.json
  exports/
  archive/
```

## Core entities

```mermaid
classDiagram
  class Session {
    +string id
    +string createdAt
    +string status
    +string rawPath
    +number rawDurationSec?
    +string proxyPath?
    +string gameTitle?
    +string character?
    +string obsProfile?
    +string obsScene?
  }

  class GameEvent {
    +string sessionId
    +number tEpochMs
    +string name
    +object data
  }

  class HighlightCandidate {
    +string id
    +string sessionId
    +number startSec
    +number endSec
    +number score
    +string[] tags
    +string triggerEventId?
  }

  Session "1" --> "*" GameEvent
  Session "1" --> "*" HighlightCandidate
```

## Events format

Events are appended as JSON lines:

```json
{"t":1730000000000,"source":"overwolf","kind":"event","name":"kill","data":{"killer":"me","victim":"..."}}
```

## Why JSONL

- efficient append
- tolerant of crashes
- easy to stream to the UI and to re-index later into SQLite
