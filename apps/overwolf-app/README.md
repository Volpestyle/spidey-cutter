# @ghs/overwolf-app

Overwolf app that subscribes to Game Events (GEP) and forwards them to the local daemon.

## What it does

- Connects to `ws://127.0.0.1:27123/overwolf`
- Calls `overwolf.games.events.setRequiredFeatures(...)`
- Forwards `onNewEvents` and `onInfoUpdates2` to the daemon as JSON

## Configure the game id

You must add the correct Game ID for **Marvel Rivals** into `manifest.json`.

Overwolf documents how to find game IDs by searching the local
`gameList*.xml` in `%localappdata%\overwolf\` or by using the running game info.  
See: https://dev.overwolf.com/ow-native/guides/dev-tools/games-ids/

Once you know the ID, update:

- `manifest.json` → `game_events` → game id entry

## Load in Overwolf

- Enable developer mode in Overwolf
- Load this folder as an unpacked app (Overwolf dev tools)
- Launch Marvel Rivals
- Start the daemon
- Confirm events arrive in the daemon logs

## Files

- `manifest.json`
- `background.html` / `background.js`
