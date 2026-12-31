# Who Am I? one-phone standalone

Public standalone: https://wheesht-whoami-play.vercel.app/

This is a no-backend build of the same Wheesht game. All 10 packs (697 unique identities) are embedded in the page; the five expansion packs are selected by default. The game keeps each player's own identity hidden until confirmed and claimed. Once loaded, rounds do not need a connection. Refreshing the page resets the session.

The standalone deliberately does **not** implement online multi-device rooms. Its clearly labeled link leads back to the existing Wheesht online version, where the expansion still requires the separate production release.

## Reproduce

From the Wheesht repository:

```sh
python whoami/standalone/build.py /tmp/whoami-standalone
python -m http.server 8000 --directory /tmp/whoami-standalone
```

The generated directory is a static site, configured for Vercel. It contains only the game client, public catalogue, styles, icons and manifest — no Wheesht backend, database, credentials or player data. Its content security policy prevents API and websocket requests.

Optional browser smoke test (Playwright + Chromium installed):

```sh
CHROMIUM_PATH=/path/to/chromium python whoami/standalone/check.py http://127.0.0.1:8000/
```

The production alias was verified anonymously against all ten published static file contents and by completing a real four-player game and starting the next round in a browser.
