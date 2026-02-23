# @ghs/desktop

Desktop UI companion (scaffold).

Intended UX:
- pick a session / raw recording
- generate/load proxy
- view events and highlights on a timeline
- adjust padding, merge/split, label
- export clips and compilations
- compress/archive raw

## Why Electron here?

- local file access + native dialogs
- can host React UI
- easy to ship a single app for Windows

## Current scaffold status

This folder includes the UI structure and React components, but does **not**
include a full Electron build pipeline yet.

Recommended next step:
- adopt `electron-vite` or `vite + electron-builder`
- move `src/main/dev.ts` into a proper main process entrypoint

## Dev (placeholder)

```bash
pnpm --filter @ghs/desktop dev
```

It currently prints instructions; wire it to your preferred Electron setup.
