"""Guest-only checks. ASGITransport skips the app's DB-writing startup."""
from pathlib import Path
import json
import httpx
import pytest
from sqlalchemy import event
from sqlalchemy.engine import Engine

import main

ROOT = Path("static/riffpop")
GAMES = ["/darts", "/play", "/imposter", "/wheel", "/charades", "/whoami", "/coverstory", "/dethrone"]


@pytest.fixture
async def guest():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),
                                base_url="http://testserver") as session:
        yield session


async def test_guest_sql_free_and_read_only(guest):
    statements = []
    def observe(*args):
        statements.append("query")
    event.listen(Engine, "before_cursor_execute", observe)
    try:
        redirect = await guest.get("/riffpop")
        assert redirect.status_code == 308 and redirect.headers["location"] == "/riffpop/"
        assets = json.loads((ROOT / "_files.json").read_text())
        for name in ["", *assets]:
            response = await guest.get("/riffpop/" + name)
            assert response.status_code == 200, name
            assert response.content == (ROOT / (name or "index.html")).read_bytes()
            assert "set-cookie" not in response.headers
            assert "script-src 'self';" in response.headers["content-security-policy"]
        for method in ["POST", "PUT", "PATCH", "DELETE"]:
            assert (await guest.request(method,"/riffpop/")).status_code == 405
        for name in ["_files.json", "api/login", "api/account", "api/rooms", "auth/google",
                     "router.py", "src/runtime.js", "qa/browser.py", "assets/unknown.js"]:
            assert (await guest.get("/riffpop/"+name)).status_code == 404
    finally:
        event.remove(Engine, "before_cursor_execute", observe)
    assert not statements


async def test_guest_scope(guest):
    manifest = (await guest.get("/riffpop/manifest.webmanifest")).json()
    assert all(manifest[key] == "/riffpop/" for key in ("id","start_url","scope"))
    assert all(icon["src"].startswith("/riffpop/") for icon in manifest["icons"])
    sw = await guest.get("/riffpop/sw.js")
    assert sw.headers["service-worker-allowed"] == "/riffpop/"
    assert "riffpop-guest-" in sw.text and "wheesht-pwa-" not in sw.text
    assert (await guest.head("/riffpop/")).status_code == 200
    assert (await guest.get("/sw.js")).content == Path("static/sw.js").read_bytes()


async def test_guest_hub_and_other_routes(guest, monkeypatch):
    monkeypatch.setenv("WHEESHT_SHOW_DETHRONE", "1")
    hub = (await guest.get("/games")).text
    assert hub.count('href="/riffpop/"') == 1
    for path in GAMES:
        assert f'href="{path}"' in hub
        response = await guest.get(path)
        assert response.status_code == 200 and "Riffpop!" not in response.text
    assert (await guest.get("/healthz")).json()["status"] == "ok"
