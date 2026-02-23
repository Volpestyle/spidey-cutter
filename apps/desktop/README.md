# @ghs/desktop

Electron desktop shell for the highlight review UI.

## Dev

```bash
pnpm --filter @ghs/desktop dev
```

This launches:

- Electron main/preload from `src/main` + `src/preload`
- Vite renderer from `src/renderer`

Linux note:

- Electron needs system libs like `libnss3` installed.

Renderer dev server runs on:

- `http://127.0.0.1:27125`

## Build

```bash
pnpm --filter @ghs/desktop build
```

Build output is written to:

- `apps/desktop/out/main`
- `apps/desktop/out/preload`
- `apps/desktop/out/renderer`

## Runtime expectation

The renderer talks to the daemon at:

- `http://127.0.0.1:27123`

Start the daemon first for full functionality.
