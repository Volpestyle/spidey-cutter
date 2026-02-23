# scripts

- `smoke-mvp.mjs` — runs a local daemon smoke check:
  - starts daemon against a temp library
  - sends one mock Overwolf `kill` event
  - verifies session/highlight creation
