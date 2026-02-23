# Timestamping & sync

Goal: map Overwolf event timestamps to the **correct time offset** in the OBS recording.

## Baseline approach (recommended)

- When OBS recording starts, daemon stores `recordingStartEpochMs = Date.now()`
- Overwolf forwards events with `t = Date.now()`
- The daemon converts each event to an offset:

`offsetSec = (event.t - recordingStartEpochMs) / 1000`

This works well because everything runs on the same machine clock.

## When it drifts / fails

- if Overwolf app starts late (misses early events)
- if OBS recording started before daemon was running
- if the OS clock changes mid-session

## Robust fallback (future)

- Use OBS WebSocket `outputDuration` to rebase event offsets periodically.
- Use audio correlation: align loud game sounds to event bursts.
- Use scene change markers (if you control overlays) as alignment beacons.

## Practical tip

Record a **proxy** right away and use it for UI playback; use the raw for final export.
