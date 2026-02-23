# @ghs/ui

Vite + React UI (runs today) for previewing sessions, timeline markers, and exporting highlights.

## Dev

```bash
pnpm --filter @ghs/highlight-daemon dev
pnpm --filter @ghs/ui dev
```

Then open the UI at:

- `http://127.0.0.1:27124`

## Video playback

The UI plays the proxy via the daemon endpoint:

- `GET /sessions/:id/proxy.mp4`

This supports HTTP range requests for seeking.

## Next steps

- Add a proper timeline canvas with draggable clip boundaries.
- Add waveforms / audio excitement track (optional).
- Add keyboard shortcuts and multi-select editing.
