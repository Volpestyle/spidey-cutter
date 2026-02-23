# UI timeline design

The UI should remain responsive even for multi-hour sessions. Strategy:

- Always preview with a **proxy** video
- Use a virtualized timeline (render only visible region)
- Precompute "bins" for event density and show a minimap
- Maintain an in-memory index keyed by `offsetSec`

## Timeline tracks

```mermaid
flowchart TB
  T[Timeline] --> V[Video track (proxy)]
  T --> E[Event markers track]
  T --> H[Highlight clips track]
  T --> A[Audio excitement track (optional)]
```

## Interaction model

- Click marker → seek video to timestamp
- Drag highlight handles → adjust start/end
- Hotkeys:
  - `I` / `O` set in/out
  - `M` merge selected
  - `S` split at playhead
  - `E` export selection

## Large files

- Proxy stored in session folder
- Archive transcode stored in session folder
- Raw path can remain external (separate disk), referenced by path only
