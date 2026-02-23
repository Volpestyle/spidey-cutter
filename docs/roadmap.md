# Roadmap

## MVP
- [x] Overwolf event forwarder → localhost WS
- [x] Daemon receives events and OBS recording state
- [x] Create session, store JSONL events
- [x] Generate basic highlight candidates (kills + audio peaks placeholder)
- [x] Desktop UI: session list, video preview, event markers
- [x] Export clip(s) with padding

## Next
- [ ] Audio excitement scoring (mic vs game mix; multi-track if available)
- [ ] Better timeline interactions (drag boundaries, merge/split)
- [ ] Background job queue with progress + cancellation
- [ ] Character-specific heuristics (Spider-Man)
- [ ] Multi-file sessions (OBS split recording)
- [ ] Optional indexing into SQLite for faster queries

## Later
- [ ] Model-based highlight ranking (fine-tune on your clips)
- [ ] Multi-game abstraction layer / plugin system
- [ ] Cloud sync for metadata (not raw video)
