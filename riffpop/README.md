# Riffpop! (guest party game)

Riffpop appears on the Wheesht Games hub and is served at `/riffpop/`. The catalogue includes 43 built-in packs (2,200 prompts) plus two unlockable 30-prompt expert packs. The expansion appends fifteen 50-card themed packs without changing the earlier catalogue order. Includes four original sound effects, adjustable audio, optional tilt and touch play, party rounds, custom packs, favourites, local records and offline play. Existing mute choices are retained; new players start with sound on.

This is a browser-only guest game. There are no database, account, sign-in, WebSocket, or game API routes. Saves use the `wheesht:/riffpop/` namespace and remain on each browser origin; custom packs can be exported/imported via JSON.

## Build and test
```sh
npm ci --include=dev
npm run build
npm run test:riffpop
pytest tests/test_riffpop.py -q
```

To test the static game without touching a database: after building, run `python -m http.server 8000 --directory static` and open `http://localhost:8000/riffpop/`. For mobile browser and audio regression tests, use `python riffpop/qa/expansion.py` with Playwright Chromium. To exercise party recovery, use `python riffpop/qa/party.py`. Set CHROMIUM_PATH for a custom browser executable.

The router serves only the build allowlist. The game has its own service worker and scoped cache. Other games and account data are outside this release's feature changes.

## Release notes
Use a verified private backup and isolated restore/rehearsal before deploying any host update. The host startup runs migrations and existing initialization routines, even though Riffpop itself is read-only. Preserve the previous image for rollback. Do not clear browser storage to migrate saves.
