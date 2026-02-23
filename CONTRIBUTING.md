# Contributing

This project is currently a scaffold. Suggested workflow:

1) Keep the core contract stable: `packages/shared` schemas/types.
2) Implement OBS WebSocket session tracking in `services/highlight-daemon`.
3) Wire the desktop Electron build pipeline.
4) Iterate on highlight heuristics and UI timeline editing UX.

## Code style
- Prettier at repo root (`pnpm format`)
