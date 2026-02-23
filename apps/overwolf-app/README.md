# @ghs/overwolf-app

Overwolf app that subscribes to Game Events (GEP) and forwards them to the local daemon.

For full end-to-end setup, see:

- `docs/setup-and-usage.md`

## What it does

- Connects to `ws://127.0.0.1:27123/overwolf`
- Calls `overwolf.games.events.setRequiredFeatures(...)`
- Forwards `onNewEvents` and `onInfoUpdates2` to the daemon as JSON

## Game id

`manifest.json` is preconfigured for **Marvel Rivals**:

- game id: `22250`

If you want to retarget this app to another game, update:

- `manifest.json` → `game_events` → `game_id` and `features`

Reference:

- Overwolf game IDs and GEP feature support:
  https://dev.overwolf.com/ow-native/reference/games/events/game-events-status/

## Load in Overwolf

- Enable developer mode in Overwolf
- Load this folder as an unpacked app (Overwolf dev tools)
- Launch Marvel Rivals
- Start the daemon
- Confirm events arrive in the daemon logs

## Files

- `manifest.json`
- `background.html` / `background.js`
