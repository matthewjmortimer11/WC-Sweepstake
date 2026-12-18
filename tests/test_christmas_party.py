"""The persisted guest → host → TV workflow and its event boundaries."""

import asyncio
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from db import AsyncSessionLocal
from main import app
from party.access import _auth_attempts
from party.models import PartyEvent
from sqlalchemy import select
from party.schema import DisplaySettings, Drink, Group, Choice

WRITE = {"X-Party-Request": "1"}
SECRET = "local-test-only-example-passphrase"


async def provision(monkeypatch, *, cap=10):
    monkeypatch.setenv("PARTY_ENABLED", "1")
    monkeypatch.setenv("PARTY_HOST_SECRET", SECRET)
    _auth_attempts.clear()
    async with AsyncSessionLocal.begin() as db:
        starter = Drink(id="toddy", name="Hot Toddy", category="Warm", alcohols=["Whisky"], groups=[
            Group(id="spice", label="Spice", choices=[Choice(id="cinnamon", label="Cinnamon")])
        ])
        db.add(PartyEvent(id="christmas", public_id="guest-link", name="Christmas in Edinburgh",
                          state="paused", menu=[starter.model_dump()],
                          settings=DisplaySettings(maxActiveOrders=cap).model_dump()))


def browser():
    return AsyncClient(transport=ASGITransport(app=app), base_url="https://testserver", headers=WRITE)


def draft(**kwargs):
    return dict({
        "menuVersion": 1, "label": "Test guest", "note": "Private prep note",
        "items": [{"drink": "toddy", "quantity": 1, "choices": {"spice": "cinnamon"}}],
        "key": str(uuid4()),
    }, **kwargs)


async def sign_in(host):
    result = await host.post("/christmas/api/host/christmas/login", json={"secret": SECRET})
    assert result.status_code == 200, result.text
    result = await host.put("/christmas/api/host/christmas/state", json={"state": "open"})
    assert result.status_code == 200, result.text


async def join(guest):
    result = await guest.post("/christmas/api/guest/guest-link/join")
    assert result.status_code == 200, result.text


async def pair(host, tv):
    result = await host.post("/christmas/api/host/christmas/pair-code")
    assert result.status_code == 200, result.text
    code = result.json()["code"]
    result = await tv.post("/christmas/api/display/christmas/pair", json={"code": code})
    assert result.status_code == 200, result.text
    result = await tv.post("/christmas/api/display/christmas/pair", json={"code": code})
    assert result.status_code == 401


@pytest.mark.asyncio
async def test_guest_host_tv_and_reconnect(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest, browser() as other, browser() as tv:
        path = "/christmas/api/guest/guest-link"
        host_path = "/christmas/api/host/christmas"
        tv_path = "/christmas/api/display/christmas"
        assert (await guest.get(host_path)).status_code == 401
        assert (await tv.get(tv_path)).status_code == 401
        await sign_in(host)
        await pair(host, tv)
        await join(guest)
        await join(other)
        order_scope = (await guest.get(path)).json()["orderScope"]
        assert order_scope
        assert (await guest.get(path)).json()["orderScope"] == order_scope
        assert (await other.get(path)).json()["orderScope"] != order_scope
        assert "orderScope" not in (await host.get(host_path)).json()
        payload = draft()
        first = await guest.post(path + "/orders", json=payload)
        assert first.status_code == 201, first.text
        order = first.json()
        retry = await guest.post(path + "/orders", json=payload)
        assert retry.status_code == 201
        assert retry.json()["id"] == order["id"]
        assert (await guest.post(path + "/orders", json={**payload, "label": "Different"})).status_code == 409
        assert (await other.get(path)).json()["orders"] == []
        assert (await other.post(f"{path}/orders/{order['id']}/cancel", json={"revision": 1, "action": "cancelled"})).status_code == 404
        assert (await guest.post(path + "/orders", json=draft())).status_code == 409
        queue = (await host.get(host_path)).json()
        assert queue["orders"][0]["items"][0]["selected"] == ["Cinnamon"]
        first_display = await tv.get(tv_path)
        assert first_display.headers["cache-control"] == "no-store"
        notices = first_display.json()["notices"]
        assert [(item["number"], item["kind"]) for item in notices] == [(order["number"], "new")]
        assert notices[0]["label"] == "Test guest"
        assert notices[0]["items"] == [{"name": "Hot Toddy", "quantity": 1, "selected": ["Cinnamon"]}]
        assert "Private prep note" not in first_display.text
        assert (await tv.get(tv_path)).json()["notices"] == notices
        await tv.post(tv_path + "/heartbeat", json={"ids": [notices[0]["id"]]})
        queue = (await host.get(host_path)).json()
        assert queue["displayOnline"] and queue["notices"][0]["delivered"]
        await host.post(f"{host_path}/notices/{notices[0]['id']}/acknowledge")
        assert (await tv.get(tv_path)).json()["notices"] == []
        action_path = f"{host_path}/orders/{order['id']}/actions"
        assert (await host.post(action_path, json={"revision": 1, "action": "ready"})).status_code == 409
        for revision, action in enumerate(["accepted", "making", "ready", "served"], start=1):
            response = await host.post(action_path, json={"revision": revision, "action": action})
            assert response.status_code == 200, response.text
            assert (await guest.get(path)).json()["orders"][0]["state"] == action
        assert (await host.post(action_path, json={"revision": 1, "action": "accepted"})).status_code == 409
        recovered = (await tv.get(tv_path)).json()
        assert recovered["notices"][0]["kind"] == "ready"
        ready_notice = recovered["notices"][0]["id"]
        assert (await guest.post(f"{tv_path}/notices/{ready_notice}/dismiss")).status_code == 401
        assert (await tv.post(f"{tv_path}/notices/{ready_notice}/dismiss")).status_code == 200
        assert (await tv.get(tv_path)).json()["notices"] == []
        assert (await host.get(host_path)).json()["notices"] == []
        assert (await guest.get(host_path + "/stats")).status_code == 401
        second = await other.post(path + "/orders", json=draft(label="Second guest"))
        assert second.status_code == 201, second.text
        rejected = second.json()
        flagged = await host.post(f"{host_path}/orders/{rejected['id']}/actions", json={
            "revision": 1, "action": "rejected", "reason": "The bar elves have called a tactical timeout.",
        })
        assert flagged.status_code == 200
        assert (await other.get(path)).json()["orders"][0]["reason"] == "The bar elves have called a tactical timeout."
        stats = (await host.get(host_path + "/stats")).json()
        assert (stats["orders"], stats["drinks"], stats["served"], stats["declined"]) == (2, 1, 1, 1)
        assert stats["byDrink"] == [{"label": "Hot Toddy", "count": 1}]
        assert stats["byAlcohol"] == [{"label": "Whisky", "count": 1}]
        assert [guest["label"] for guest in stats["guests"]] == ["Test guest", "Second guest"]
        assert sum(point["orders"] for point in stats["timeline"]["points"]) == 2
        assert sum(point["drinks"] for point in stats["timeline"]["points"]) == 1
        assert (await host.post(host_path + "/open-menu")).json()["openUntil"]
        await host.post(host_path + "/unpair")
        assert (await tv.get(tv_path)).status_code == 401


@pytest.mark.asyncio
async def test_order_caps_and_stock_race(client, monkeypatch):
    await provision(monkeypatch, cap=1)
    async with browser() as host, browser() as alice, browser() as bill:
        await sign_in(host)
        await join(alice)
        await join(bill)
        path = "/christmas/api/guest/guest-link"
        host_path = "/christmas/api/host/christmas"
        responses = await asyncio.gather(*(guest.post(path + "/orders", json=draft()) for guest in (alice, bill)))
        assert sorted(r.status_code for r in responses) == [201, 409]
        current = (await host.get(host_path)).json()
        menu = current["menu"]
        menu[0]["name"] = "Edited Toddy"
        menu[0]["available"] = False
        assert (await host.put(host_path + "/menu", json={"revision": 1, "drinks": menu})).status_code == 200
        assert (await bill.post(path + "/orders", json=draft())).status_code == 409
        assert (await bill.post(path + "/orders", json=draft(menuVersion=2))).status_code == 409
        queue = (await host.get(host_path)).json()
        assert queue["orders"][0]["items"][0]["name"] == "Hot Toddy"
        assert queue["orders"][0]["affected"] == ["Hot Toddy"]
        assert (await host.put(host_path + "/menu", json={"revision": 1, "drinks": menu})).status_code == 409
        assert (await host.put(host_path + "/state", json={"state": "closed"})).status_code == 200
        assert (await host.put(host_path + "/state", json={"state": "open"})).status_code == 409


@pytest.mark.asyncio
async def test_tonight_bar_clear_and_restore(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest:
        await sign_in(host)
        await join(guest)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        before = (await host.get(host_path)).json()
        assert before["recipeMenu"] and all(drink["available"] for drink in before["recipeMenu"])
        cleared = await host.post(host_path + "/stock/drinks/availability", json={"available": False})
        assert cleared.status_code == 200, cleared.text
        assert all(not drink["available"] for drink in cleared.json()["recipeMenu"])
        guest_menu = (await guest.get(guest_path)).json()["menu"]
        assert guest_menu and all(not drink["available"] for drink in guest_menu)
        one = before["recipeMenu"][0]["id"]
        partial = await host.post(host_path + "/stock/drinks/availability", json={"available": True, "ids": [one]})
        assert partial.status_code == 200
        restored = {drink["id"]: drink["available"] for drink in partial.json()["recipeMenu"]}
        assert restored[one] is True
        assert sum(1 for on in restored.values() if on) == 1
        all_on = await host.post(host_path + "/stock/drinks/availability", json={"available": True})
        assert all_on.status_code == 200
        assert all(drink["available"] for drink in all_on.json()["recipeMenu"])


@pytest.mark.asyncio
async def test_host_dismisses_all_tv_alerts(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest, browser() as other:
        await sign_in(host)
        await join(guest)
        await join(other)
        host_path = "/christmas/api/host/christmas"
        for client_as, label in ((guest, "First"), (other, "Second")):
            path = "/christmas/api/guest/guest-link"
            result = await client_as.post(path + "/orders", json=draft(label=label, key=str(uuid4())))
            assert result.status_code == 201, result.text
        queue = (await host.get(host_path)).json()
        assert len(queue["notices"]) >= 2
        assert queue["musicWaiting"] == 0
        cleared = await host.post(host_path + "/notices/acknowledge-all")
        assert cleared.status_code == 200, cleared.text
        assert cleared.json()["cleared"] is True
        assert (await host.get(host_path)).json()["notices"] == []


@pytest.mark.asyncio
async def test_writes_reject_foreign_origin_and_party_is_opt_in(client, monkeypatch):
    monkeypatch.delenv("PARTY_ENABLED", raising=False)
    async with browser() as host:
        assert (await host.get("/christmas/")).status_code == 404
        await provision(monkeypatch)
        login = "/christmas/api/host/christmas/login"
        assert (await host.post(login, headers={"Origin": "https://example.org"},
                                json={"secret": SECRET})).status_code == 403
        assert (await host.post(login, json={"secret": "invalid"})).status_code == 401
        result = await host.post(login, headers={"Origin": "https://testserver"}, json={"secret": SECRET})
        assert result.status_code == 200
        cookie = result.headers["set-cookie"]
        assert "Secure" in cookie and "HttpOnly" in cookie


@pytest.mark.asyncio
async def test_old_guest_link_keeps_session_and_redirects(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest:
        await sign_in(host)
        old_path = "/party/api/guest/guest-link"
        await guest.post(old_path + "/join")
        receipt = await guest.post(old_path + "/orders", json=draft())
        assert receipt.status_code == 201, receipt.text
        old_page = await guest.get("/party/e/guest-link?source=qr")
        assert old_page.status_code == 307
        assert old_page.headers["location"] == "/christmas/e/guest-link?source=qr"
        assert "Path=/christmas/" in old_page.headers["set-cookie"]
        new_view = (await guest.get("/christmas/api/guest/guest-link")).json()
        assert new_view["orders"][0]["id"] == receipt.json()["id"]
        public_link = (await host.get("/christmas/api/host/christmas")).json()["guestUrl"]
        assert public_link.endswith("/christmas/e/guest-link")


@pytest.mark.asyncio
async def test_song_inbox_is_private_and_independent_of_drinks(client, monkeypatch):
    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_MUSIC_ENABLED", "1")
    host_path = "/christmas/api/host/christmas/music"
    guest_path = "/christmas/api/guest/guest-link/music"
    request = {"key": str(uuid4()), "label": "Holly", "title": "Winter Song",
               "link": "https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh?si=example"}
    async with browser() as host, browser() as guest, browser() as other:
        assert (await host.post("/christmas/api/host/christmas/login", json={"secret": SECRET})).is_success
        await join(guest)
        await join(other)
        assert (await guest.post(guest_path, json=request)).status_code == 409
        assert (await other.put(host_path, json={"accepting": True})).status_code == 401
        assert (await host.put(host_path, json={"accepting": True})).is_success
        created = await guest.post(guest_path, json=request)
        assert created.status_code == 201, created.text
        song = created.json()
        assert (await guest.post(guest_path, json=request)).json() == song
        assert (await guest.post(guest_path, json={**request, "key": str(uuid4())})).status_code == 409
        assert (await other.get(guest_path)).json()["songs"] == []
        assert (await host.get(host_path)).json()["songs"][0]["label"] == "Holly"
        action = f"{host_path}/{song['id']}/action"
        assert (await other.post(action, json={"action": "declined"})).status_code == 401
        assert (await host.post(action, json={"action": "handled"})).is_success
        assert (await guest.get(guest_path)).json()["songs"][0]["state"] == "handled"
        assert (await host.get("/christmas/api/host/christmas")).json()["state"] == "paused"


@pytest.mark.asyncio
async def test_spotify_approval_and_uncertain_queue_are_host_only(client, monkeypatch):
    from time import time
    from urllib.parse import parse_qs, urlsplit

    from party import spotify

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_MUSIC_ENABLED", "1")
    monkeypatch.setenv("PARTY_SPOTIFY_CLIENT_ID", "test-client")
    monkeypatch.setenv("PARTY_SPOTIFY_CLIENT_SECRET", "test-secret")
    host_path = "/christmas/api/host/christmas/music"
    guest_path = "/christmas/api/guest/guest-link/music"
    calls = []

    async def exchange(code, callback):
        assert code == "sample-code"
        assert callback == "https://testserver" + host_path + "/callback"
        return {"access": "test-access", "refresh": "test-refresh", "expires": time() + 3600}

    async def queue(token, track, device):
        calls.append((token, track, device))
        if device == "test-unknown":
            raise spotify.QueueUnknown

    monkeypatch.setattr(spotify, "exchange", exchange)
    monkeypatch.setattr(spotify, "queue_track", queue)
    async with browser() as host, browser() as guest:
        await sign_in(host)
        await join(guest)
        assert (await host.put(host_path, json={"accepting": True})).is_success
        assert (await guest.post(host_path + "/connect")).status_code == 401
        connecting = await host.post(host_path + "/connect")
        parameters = parse_qs(urlsplit(connecting.json()["url"]).query)
        assert parameters["scope"] == ["user-read-playback-state user-modify-playback-state"]
        callback = host_path + "/callback"
        assert (await guest.get(callback, params={"code": "sample-code", "state": parameters["state"][0]})).headers[
            "location"].endswith("?spotify=not-connected#music")
        linked = await host.get(callback, params={"code": "sample-code", "state": parameters["state"][0]})
        assert linked.headers["location"].endswith("?spotify=connected#music")
        assert "test-access" not in (await host.get(host_path)).text

        for track, device, state in [
            ("4iV5W9uYEdYUVa79Axb7Rh", "test-speaker", "queued"),
            ("1234567890123456789012", "test-unknown", "uncertain"),
        ]:
            created = await guest.post(guest_path, json={
                "key": str(uuid4()), "label": "Holly", "title": "Winter Song",
                "link": "spotify:track:" + track,
            })
            assert created.is_success, created.text
            song_id = created.json()["id"]
            action = f"{host_path}/{song_id}/action"
            change = {"action": "queue", "device": device}
            response = await host.post(action, json=change)
            assert response.status_code == (503 if state == "uncertain" else 200), response.text
            assert (await guest.get(guest_path)).json()["songs"][0]["state"] == state
            assert (await host.post(action, json=change)).status_code == 409
        assert len(calls) == 2


@pytest.mark.asyncio
async def test_tv_music_attributes_only_unambiguous_active_requests(client, monkeypatch):
    from datetime import timedelta
    from time import time

    from party import music, spotify
    from party.models import PartyMusic, PartySong, utcnow

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_MUSIC_ENABLED", "1")
    monkeypatch.setenv("PARTY_SPOTIFY_CLIENT_ID", "test-client")
    monkeypatch.setenv("PARTY_SPOTIFY_CLIENT_SECRET", "test-secret")
    posted = "0HeqygXM6Ge1ZnV1JOGwVg"
    ambiguous = "4iV5W9uYEdYUVa79Axb7Rh"
    gone = "1234567890123456789012"
    def track(identifier):
        return {"id": identifier, "type": "track", "name": "Test song", "artists": [{"name": "Test artist"}]}

    snapshot = {"currently_playing": track(posted), "queue": [track(ambiguous), track(ambiguous)]}

    async def queue_snapshot(token):
        assert token == "test-access"
        return snapshot

    monkeypatch.setattr(spotify, "queue_snapshot", queue_snapshot)
    monkeypatch.setattr(music, "_display_cache", {})
    monkeypatch.setattr(music, "_display_locks", {})
    token = {"access": "test-access", "refresh": "test-refresh", "event": "christmas", "expires": time() + 300}
    async with AsyncSessionLocal.begin() as db:
        db.add(PartyMusic(event_id="christmas", accepting=True, credentials=spotify.seal("tokens", token)))
        for identifier, label in [(posted, "Holly"), (ambiguous, "Ivy"), (gone, "Expired")]:
            db.add(PartySong(id=str(uuid4()), event_id="christmas", guest="demo", key=str(uuid4()),
                             label=label, title="Test", track_id=identifier, state="queued",
                             updated=utcnow() - timedelta(minutes=1)))
    async with browser() as host, browser() as tv, browser() as guest:
        await sign_in(host)
        await pair(host, tv)
        await join(guest)
        path = "/christmas/api/display/christmas/music"
        assert (await guest.get(path)).status_code == 401
        first = (await tv.get(path)).raise_for_status().json()
        assert first["current"]["requestedBy"] == "Holly"
        assert all("requestedBy" not in track for track in first["upcoming"])
        assert (await tv.get("/christmas/api/display/christmas")).json()["musicRequestsOpen"]
        snapshot["queue"] = [track(gone)]
        music._display_cache.clear()
        second = (await tv.get(path)).raise_for_status().json()
        assert "requestedBy" not in second["upcoming"][0]


@pytest.mark.asyncio
async def test_guest_can_add_a_track_directly_and_retry_only_known_failures(client, monkeypatch):
    from time import time

    from party import spotify
    from party.models import PartyMusic

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_MUSIC_ENABLED", "1")
    monkeypatch.setenv("PARTY_SPOTIFY_CLIENT_ID", "test-client")
    monkeypatch.setenv("PARTY_SPOTIFY_CLIENT_SECRET", "test-secret")
    token = {"access": "test-access", "refresh": "test-refresh", "event": "christmas", "expires": time() + 3600}
    async with AsyncSessionLocal.begin() as db:
        db.add(PartyMusic(event_id="christmas", accepting=True, credentials=spotify.seal("tokens", token)))

    active = False
    writes = []

    async def devices(access):
        assert access == "test-access"
        return [{"id": "iphone", "name": "iPhone", "active": True}] if active else []

    async def queue(access, track, device, *, reject_existing=False):
        assert access == "test-access"
        assert reject_existing
        writes.append((track, device))

    monkeypatch.setattr(spotify, "devices", devices)
    monkeypatch.setattr(spotify, "queue_track", queue)
    guest_path = "/christmas/api/guest/guest-link/music"
    host_path = "/christmas/api/host/christmas/music"
    track = "0HeqygXM6Ge1ZnV1JOGwVg"
    draft = {"key": str(uuid4()), "label": "Holly", "title": "Test song", "link": "spotify:track:" + track}

    async with browser() as host, browser() as guest, browser() as other:
        await sign_in(host)
        assert (await guest.post(guest_path + "/queue", json=draft)).status_code == 401
        await join(guest)
        await join(other)
        assert (await guest.post(guest_path + "/queue", json=draft)).status_code == 409
        assert (await guest.get(guest_path)).json()["songs"] == []
        active = True
        results = await asyncio.gather(*(guest.post(guest_path + "/queue", json=draft) for _ in range(2)))
        assert all(result.status_code == 201 for result in results)
        assert writes == [(track, "iphone")]
        assert len({result.json()["id"] for result in results}) == 1
        assert (await guest.get(guest_path)).json()["songs"][0]["state"] == "queued"
        assert (await host.get(host_path)).json()["songs"][0]["label"] == "Holly"
        assert (await other.post(guest_path + "/queue", json={**draft, "key": str(uuid4())})).status_code == 409
        # After the repeat window the same song can go on again.
        from datetime import timedelta
        from party.models import PartySong
        from party.music import REPEAT_MINUTES
        async with AsyncSessionLocal.begin() as db:
            for song in (await db.scalars(select(PartySong))).all():
                song.updated = song.updated - timedelta(minutes=REPEAT_MINUTES + 1)
        assert (await other.post(guest_path + "/queue", json={**draft, "key": str(uuid4())})).status_code == 201
        assert writes == [(track, "iphone"), (track, "iphone")]
        assert (await host.put(host_path, json={"accepting": False})).is_success
        assert (await other.post(guest_path + "/queue", json={
            **draft, "key": str(uuid4()), "link": "spotify:track:4iV5W9uYEdYUVa79Axb7Rh",
        })).status_code == 409
        assert writes == [(track, "iphone"), (track, "iphone")]


@pytest.mark.asyncio
async def test_screen_controls_require_host_and_survive_display_reconnect(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as tv, browser() as guest:
        await sign_in(host)
        await pair(host, tv)
        await join(guest)
        host_path = "/christmas/api/host/christmas"
        screen = host_path + "/screen"
        display = "/christmas/api/display/christmas"
        card = {"title": "House rules", "lines": ["Call last card."]}
        assert (await guest.put(screen + "/rules", json={"card": card})).status_code == 401
        assert (await host.put(screen + "/rules", json={"card": card})).status_code == 200
        assert (await host.put(screen + "/timer", json={"label": "Round one", "seconds": 90})).status_code == 200
        paused = (await host.post(screen + "/timer/pause")).json()["timer"]
        assert paused["endsAt"] is None and 0 < paused["remaining"] <= 90
        resumed = (await host.post(screen + "/timer/resume")).json()["timer"]
        assert resumed["endsAt"]
        restarted = (await host.post(screen + "/timer/restart")).json()["timer"]
        assert restarted["remaining"] == 90
        screenshot = (await tv.get(display)).json()
        assert screenshot["screen"] == {"rules": card, "timer": restarted}
        toast = {"name": "Matt is pouring", "line": "Don’t order yet"}
        assert (await host.put(screen + "/toast", json={"toast": toast})).status_code == 200
        shown = (await tv.get(display)).json()["screen"]
        assert shown["toast"] == toast and shown["rules"] is None
        assert (await host.put(screen + "/toast", json={"toast": None})).status_code == 200
        assert "toast" not in (await tv.get(display)).json()["screen"]
        illustrated = {**card, "illustration": "coup"}
        assert (await host.put(screen + "/rules", json={"card": illustrated})).status_code == 200
        assert (await tv.get(display)).json()["screen"]["rules"] == illustrated
        invalid = {**card, "illustration": "unknown"}
        assert (await host.put(screen + "/rules", json={"card": invalid})).status_code == 422
        host_snapshot = (await host.get(host_path)).json()
        settings = host_snapshot["settings"]
        settings["widgets"]["clock"] = False
        settings["tvOrderLimit"] = 4
        assert settings["look"] == {"rules": "presentation", "intro": "crystal", "transition": "crystal"}
        settings["look"] = {"rules": "card", "intro": "none", "transition": "crossfade"}
        assert (await host.put(host_path + "/settings", json={
            "revision": host_snapshot["settingsVersion"], "settings": settings,
        })).status_code == 200
        shown = (await tv.get(display)).json()["settings"]
        assert shown["widgets"]["clock"] is False
        assert shown["tvOrderLimit"] == 4
        assert shown["look"] == {"rules": "card", "intro": "none", "transition": "crossfade"}
        assert (await host.put(host_path + "/settings", json={
            "revision": host_snapshot["settingsVersion"] + 1,
            "settings": {**settings, "look": {**settings["look"], "rules": "slides"}},
        })).status_code == 422
        assert (await host.put(host_path + "/settings", json={
            "revision": host_snapshot["settingsVersion"] + 1, "settings": {**settings, "tvOrderLimit": 5},
        })).status_code == 422
        assert (await host.put(screen + "/rules", json={"card": None})).json()["rules"] is None
        assert (await host.post(screen + "/timer/clear")).json()["timer"] is None
        assert (await host.put(host_path + "/state", json={"state": "closed"})).status_code == 200
        assert (await host.put(screen + "/rules", json={"card": card})).status_code == 409


@pytest.mark.asyncio
async def test_account_claims_existing_orders_and_keeps_messages_private(client, monkeypatch):
    import base64
    from io import BytesIO

    from PIL import Image
    from party import social

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_GOOGLE_CLIENT_ID", "test-google-client")

    async def verify(credential, client_id):
        assert client_id == "test-google-client"
        sub, nonce = credential.split(".")
        return {"sub": sub, "nonce": nonce, "given_name": sub.capitalize()}

    monkeypatch.setattr(social, "verified_google", verify)
    path = "/christmas/api/guest/guest-link"

    async def sign_in_as(visitor, sub):
        challenge = await visitor.post(path + "/account/challenge")
        assert challenge.status_code == 200, challenge.text
        login = await visitor.post(path + "/account/login", json={"credential": sub + "." + challenge.json()["nonce"]})
        assert login.status_code == 200, login.text
        return login.json()["profile"]["id"]

    async with browser() as host, browser() as alice, browser() as bob, browser() as other, browser() as second_device:
        await sign_in(host)
        for visitor in (alice, bob, other, second_device):
            await join(visitor)
        placed = await alice.post(path + "/orders", json=draft())
        assert placed.status_code == 201
        old_cookie = alice.cookies["wheesht_party_guest"]
        assert (await alice.get(path + "/messages")).status_code == 401
        nonce = (await alice.post(path + "/account/challenge")).json()["nonce"]
        assert (await alice.post(path + "/account/login", json={"credential": "alice.wrong"})).status_code == 401
        assert (await other.post(path + "/account/login", json={"credential": "alice." + nonce})).status_code == 401
        alice_id = await sign_in_as(alice, "alice")
        assert old_cookie != alice.cookies["wheesht_party_guest"]
        assert (await alice.post(path + "/account/login", json={"credential": "alice." + nonce})).status_code == 401
        assert (await alice.get(path + "/account")).json()["stats"]["orders"] == 1
        assert await sign_in_as(second_device, "alice") == alice_id
        assert (await second_device.get(path)).json()["orders"][0]["id"] == placed.json()["id"]
        assert (await second_device.post(path + "/orders", json=draft())).status_code == 409
        bob_id = await sign_in_as(bob, "bob")
        other_id = await sign_in_as(other, "other")
        assert (await bob.get(path)).json()["orders"] == []
        for visitor, label in ((alice, "Alice"), (bob, "Bob")):
            response = await visitor.put(path + "/account", json={"name": label, "avatar": "star", "acceptsMessages": True})
            assert response.status_code == 200, response.text
        png = BytesIO()
        Image.new("RGB", (8, 8)).save(png, format="PNG")
        photo = await alice.put(path + "/account/photo", json={"data": base64.b64encode(png.getvalue()).decode()})
        assert photo.status_code == 200 and photo.json()["profile"]["avatar"] == "photo"
        photo_url = path + "/account/photo/" + alice_id
        assert (await bob.get(photo_url)).headers["content-type"] == "image/jpeg"
        assert (await other.get(photo_url)).status_code == 404
        payload = {"body": "<b>Hello there</b>", "key": str(uuid4())}
        assert (await alice.post(path + "/messages/" + other_id, json=payload)).status_code == 404
        thread = path + "/messages/" + bob_id
        sent = await alice.post(thread, json=payload)
        assert sent.status_code == 201, sent.text
        assert (await alice.post(thread, json=payload)).json()["id"] == sent.json()["id"]
        assert (await other.get(thread)).status_code == 404
        inbound = path + "/messages/" + alice_id
        assert (await bob.get(inbound)).json()["messages"][0]["body"] == payload["body"]
        assert (await bob.get(path + "/messages")).json()["guests"][0]["unread"] == 1
        assert (await bob.post(inbound + f"/read/{sent.json()['id']}")).status_code == 200
        assert (await bob.get(path + "/messages")).json()["guests"][0]["unread"] == 0
        host_settings = "/christmas/api/host/christmas/messages"
        assert (await bob.put(host_settings, json={"enabled": False})).status_code == 401
        assert (await host.put(host_settings, json={"enabled": False})).status_code == 200
        assert (await bob.get(inbound)).status_code == 409
        assert (await bob.get(photo_url)).status_code == 404
        assert (await alice.post(path + "/account/logout")).status_code == 200
        assert (await alice.get(path)).json()["orders"] == []
        assert (await alice.get(path + "/account")).status_code == 401
        assert await sign_in_as(alice, "alice") == alice_id
        assert (await alice.get(path + "/account")).json()["stats"]["orders"] == 1


@pytest.mark.asyncio
async def test_custom_spirit_survives_publish_and_counts_in_stats(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest:
        await sign_in(host)
        await join(guest)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        menu = (await host.get(host_path)).json()["menu"]
        menu[0]["alcohols"] = ["Tequila", "tequila", "Amontillado"]
        result = await host.put(host_path + "/menu", json={"revision": 1, "drinks": menu})
        assert result.status_code == 200, result.text
        assert (await guest.get(guest_path)).json()["menu"][0]["alcohols"] == ["Tequila", "Amontillado"]
        placed = await guest.post(guest_path + "/orders", json=draft(menuVersion=2))
        assert placed.status_code == 201, placed.text
        stats = (await host.get(host_path + "/stats")).json()
        assert stats["byAlcohol"] == [{"label": "Amontillado", "count": 1}, {"label": "Tequila", "count": 1}]


@pytest.mark.asyncio
async def test_last_orders_cuts_off_new_drinks_without_interrupting_the_queue(client, monkeypatch):
    from datetime import datetime, timedelta, timezone

    from party import orders, router as party_router

    await provision(monkeypatch)
    async with browser() as host, browser() as other_host, browser() as guest, browser() as tv:
        await sign_in(host)
        await sign_in(other_host)
        await pair(host, tv)
        await join(guest)
        now = datetime.now(timezone.utc)
        monkeypatch.setattr(party_router, "utcnow", lambda: now)
        monkeypatch.setattr(orders, "utcnow", lambda: now)

        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"
        path = host_path + "/last-orders"
        assert (await guest.put(path, json={"action": "start"})).status_code == 401
        started = await host.put(path, json={"action": "start"})
        assert started.status_code == 200, started.text
        deadline = started.json()["lastOrdersUntil"]
        assert datetime.fromisoformat(deadline.replace("Z", "+00:00")) == now + timedelta(minutes=5)
        assert (await host.put(path, json={"action": "start"})).status_code == 409
        assert (await guest.get(guest_path)).json()["lastOrdersUntil"] == deadline
        assert (await tv.get(tv_path)).json()["lastOrdersUntil"] == deadline

        change = {"action": "extend", "expectedUntil": deadline}
        replies = await asyncio.gather(host.put(path, json=change), other_host.put(path, json=change))
        assert sorted(reply.status_code for reply in replies) == [200, 409]
        extended = next(reply.json()["lastOrdersUntil"] for reply in replies if reply.status_code == 200)
        end = now + timedelta(minutes=10)
        assert datetime.fromisoformat(extended.replace("Z", "+00:00")) == end

        now = end - timedelta(microseconds=1)
        original_payload = draft()
        placed = await guest.post(guest_path + "/orders", json=original_payload)
        assert placed.status_code == 201, placed.text
        original = placed.json()

        now = end
        for device, route in [(host, host_path), (guest, guest_path), (tv, tv_path)]:
            assert (await device.get(route)).json()["state"] == "paused"
        late = await guest.post(guest_path + "/orders", json=draft())
        assert late.status_code == 409 and late.json()["detail"] == "Last orders have ended."
        retry = await guest.post(guest_path + "/orders", json=original_payload)
        assert retry.status_code == 201 and retry.json()["id"] == original["id"]
        received = await host.post(host_path + f"/orders/{original['id']}/actions",
                                   json={"revision": 1, "action": "accepted"})
        assert received.status_code == 200
        assert (await host.put(path, json={"action": "cancel", "expectedUntil": extended})).status_code == 409

        assert (await host.put(host_path + "/state", json={"state": "open"})).status_code == 200
        reopened = (await guest.get(guest_path)).json()
        assert reopened["state"] == "open" and reopened["lastOrdersUntil"] is None
        started = await host.put(path, json={"action": "start"})
        canceled = await host.put(path, json={"action": "cancel", "expectedUntil": started.json()["lastOrdersUntil"]})
        assert canceled.json()["state"] == "open" and canceled.json()["lastOrdersUntil"] is None
        started = await host.put(path, json={"action": "start"})
        closed = await host.put(path, json={"action": "close", "expectedUntil": started.json()["lastOrdersUntil"]})
        assert closed.json()["state"] == "paused" and closed.json()["lastOrdersUntil"] is None


@pytest.mark.asyncio
async def test_ingredient_stock_updates_linked_drinks_and_keeps_manual_overrides(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest, browser() as second, browser() as tv:
        await sign_in(host)
        await join(guest)
        await join(second)
        await pair(host, tv)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"
        asset = host_path + "/stock/ingredients"
        created = await host.post(asset, json={"label": "Test fizz"})
        assert created.status_code == 201, created.text
        assert (await host.post(asset, json={"label": "test fizz"})).status_code == 409
        assert (await guest.post(asset, json={"label": "Other"})).status_code == 401
        fizz = next(item["id"] for item in created.json()["ingredients"] if item["label"] == "Test fizz")
        fixed = {"id": "fixed", "name": "Bottle and fizz", "category": "Mixes", "stockIds": [fizz]}
        tonic = {"id": "fizz", "label": "Fizz", "stockIds": [fizz]}
        soda = {"id": "soda", "label": "Soda water"}
        flexible = {"id": "flexible", "name": "Highball", "category": "Mixes", "groups": [
            {"id": "mixer", "label": "Mixer", "required": True, "choices": [tonic, soda]},
        ]}
        only = {"id": "only", "name": "Tall fizz", "category": "Mixes", "groups": [
            {"id": "mixer", "label": "Mixer", "required": True, "choices": [tonic]},
        ]}
        recipes = [fixed, flexible, only]
        invalid = await host.put(host_path + "/recipes", json={
            "revision": 1, "drinks": [{**fixed, "stockIds": ["unknown"]}],
        })
        assert invalid.status_code == 422
        saved = await host.put(host_path + "/recipes", json={"revision": 1, "drinks": recipes})
        assert saved.status_code == 200, saved.text
        revision = saved.json()["recipeRevision"]

        payload = draft(menuVersion=saved.json()["menuVersion"], items=[
            {"drink": "fixed", "quantity": 1},
            {"drink": "flexible", "quantity": 1, "choices": {"mixer": "fizz"}},
        ])
        placed = await guest.post(guest_path + "/orders", json=payload)
        assert placed.status_code == 201, placed.text
        assert placed.json()["items"][1]["selected"] == ["Fizz"]

        path = asset + "/" + fizz
        off_request = {"available": False, "expected": True}
        turned_off = await host.put(path, json=off_request)
        assert turned_off.status_code == 200, turned_off.text
        off_version = turned_off.json()["menuVersion"]
        assert (await host.put(path, json=off_request)).json()["menuVersion"] == off_version
        for device, route in ((guest, guest_path), (tv, tv_path)):
            menu = (await device.get(route)).json()["menu"]
            assert [item["available"] for item in menu] == [False, True, False]
            assert [choice["available"] for choice in menu[1]["groups"][0]["choices"]] == [False, True]
        data = (await host.get(host_path)).json()
        assert data["orders"][0]["affected"] == ["Bottle and fizz", "Highball"]
        assert (await guest.get(guest_path)).json()["orders"][0]["items"][1]["selected"] == ["Fizz"]
        assert (await guest.post(guest_path + "/orders", json=payload)).json()["id"] == placed.json()["id"]
        blocked = await second.post(guest_path + "/orders", json=draft(menuVersion=off_version, items=[
            {"drink": "flexible", "quantity": 1, "choices": {"mixer": "fizz"}},
        ]))
        assert blocked.status_code == 422
        alternative = await second.post(guest_path + "/orders", json=draft(menuVersion=off_version, items=[
            {"drink": "flexible", "quantity": 1, "choices": {"mixer": "soda"}},
        ]))
        assert alternative.status_code == 201, alternative.text

        # A draft started before the stock changes publishes without restoring
        # a drink that another host has just marked sold out.
        manual = await host.put(host_path + "/stock/drinks/fixed", json=off_request)
        assert manual.status_code == 200
        recipes[1]["description"] = "A long drink"
        published = await host.put(host_path + "/recipes", json={"revision": revision, "drinks": recipes})
        assert published.status_code == 200, published.text
        restored = await host.put(path, json={"available": True, "expected": False})
        assert [item["available"] for item in restored.json()["menu"]] == [False, True, True]
        assert restored.json()["menu"][1]["description"] == "A long drink"
        orders = (await host.get(host_path)).json()["orders"]
        flagged = next(item for item in orders if item["id"] == placed.json()["id"])
        assert flagged["affected"] == ["Bottle and fizz"]
        reopened = await host.put(host_path + "/stock/drinks/fixed", json={"available": True, "expected": False})
        assert all(drink["available"] for drink in reopened.json()["menu"])


@pytest.mark.asyncio
async def test_starter_links_apply_to_unchanged_recipes(client, monkeypatch):
    import json
    from pathlib import Path

    await provision(monkeypatch)
    starter = {row["id"]: row for row in json.loads(
        (Path(__file__).resolve().parents[1] / "party" / "menu.json").read_text()
    )["drinks"]}
    async with AsyncSessionLocal.begin() as db:
        event = await db.get(PartyEvent, "christmas")
        event.menu = [
            starter["pink-gin-tonic"],
            {**starter["elderflower-gin-tonic"], "description": "Our new recipe uses soda water."},
            starter["gin-lemonade"],
            starter["buck-s-fizz"],
        ]
    async with browser() as host:
        await sign_in(host)
        path = "/christmas/api/host/christmas"
        snapshot = (await host.get(path)).json()
        assert "tonic" in snapshot["recipeMenu"][0]["stockIds"]
        assert not snapshot["recipeMenu"][1].get("stockIds")
        result = await host.put(path + "/stock/ingredients/tonic", json={"available": False, "expected": True})
        assert [drink["available"] for drink in result.json()["menu"]] == [False, True, True, True]
        result = await host.put(path + "/stock/ingredients/pink-gin", json={"available": False, "expected": True})
        assert [choice["available"] for choice in result.json()["menu"][2]["groups"][0]["choices"]] == [False, True]


@pytest.mark.asyncio
async def test_next_game_poll_reveals_results_on_close_and_preserves_ballots(client, monkeypatch):
    from party import social

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_GOOGLE_CLIENT_ID", "test-google-client")

    async def verify(credential, client_id):
        return {"sub": "voting-guest", "nonce": credential}

    monkeypatch.setattr(social, "verified_google", verify)
    async with browser() as host, browser() as alice, browser() as bob, browser() as tv, browser() as outsider:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        await join(bob)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"
        polls = host_path + "/game-poll"
        await host.put(host_path + "/state", json={"state": "paused"})
        rules = {"title": "Coup", "lines": ["The last player with hidden influence wins."]}
        options = [{"id": "coup", "name": "Coup", "rules": rules}, {"id": "rummy", "name": "Rummy"},
                   {"id": "custom", "name": "Charades"}]
        assert (await bob.post(polls, json={"options": options})).status_code == 401
        assert (await host.post(polls, json={"options": [options[0]]})).status_code == 422
        opened = await host.post(polls, json={"options": options})
        assert opened.status_code == 201, opened.text
        poll_id = opened.json()["id"]
        assert (await host.post(polls, json={"options": options})).status_code == 409
        vote = f"{guest_path}/game-poll/{poll_id}/vote"
        actions = f"{polls}/{poll_id}"
        assert (await outsider.put(vote, json={"game": "coup"})).status_code == 401
        assert (await alice.put(vote, json={"game": "switch"})).status_code == 422
        assert (await alice.put(vote, json={"game": "rummy"})).json()["total"] == 1
        assert (await alice.put(vote, json={"game": "coup"})).json()["total"] == 1
        assert (await alice.put(vote, json={"game": "coup"})).json()["choice"] == "coup"
        assert (await bob.put(vote, json={"game": "rummy"})).json()["total"] == 2

        claim_nonce = (await alice.post(guest_path + "/account/challenge")).json()["nonce"]
        assert (await alice.post(guest_path + "/account/login", json={"credential": claim_nonce})).status_code == 200
        assert (await alice.get(guest_path)).json()["poll"]["choice"] == "coup"
        assert (await alice.post(guest_path + "/account/logout")).status_code == 200
        assert (await alice.put(vote, json={"game": "coup"})).json()["total"] == 2
        public = (await tv.get(tv_path)).json()["poll"]
        assert public["total"] == 2 and all(option["votes"] is None for option in public["options"])
        assert public["choice"] is None and "voter" not in str(public)
        assert (await bob.get(guest_path)).json()["poll"]["choice"] == "rummy"

        assert (await host.put(actions + "/winner", json={"game": "coup"})).status_code == 409
        final = await host.post(actions + "/close")
        assert final.json()["status"] == "closed"
        assert [game["votes"] for game in final.json()["options"]] == [1, 1, 0]
        assert (await bob.put(vote, json={"game": "custom"})).status_code == 409
        assert (await host.put(actions + "/winner", json={"game": "custom"})).status_code == 422
        winner = await host.put(actions + "/winner", json={"game": "coup"})
        assert winner.json()["winner"] == "coup" and winner.json()["showUntil"]
        assert (await host.put(actions + "/winner", json={"game": "rummy"})).status_code == 409
        assert (await tv.get(tv_path)).json()["poll"]["winner"] == "coup"

        assert (await host.post(actions + "/rules")).status_code == 200
        tv_data = (await tv.get(tv_path)).json()
        assert tv_data["screen"]["rules"] == rules and tv_data["poll"]["onScreen"] is False
        assert (await host.put(host_path + "/screen/timer", json={"label": "Already running", "seconds": 60})).status_code == 200
        assert (await host.post(actions + "/round", json={"seconds": 90})).status_code == 409
        assert (await host.post(host_path + "/screen/timer/clear")).status_code == 200
        assert (await host.post(actions + "/round", json={"seconds": 90})).status_code == 200
        guest = (await alice.get(guest_path)).json()
        assert guest["screen"]["timer"]["label"] == "Coup" and guest["screen"]["timer"]["seconds"] == 90
        assert (await host.post(actions + "/dismiss")).status_code == 200
        after = (await tv.get(tv_path)).json()
        assert after["poll"] is None and after["screen"]["rules"] == rules
        next_poll = await host.post(polls, json={"options": options[:2]})
        assert next_poll.status_code == 201 and next_poll.json()["total"] == 0
        assert (await alice.put(vote, json={"game": "rummy"})).status_code == 409


@pytest.mark.asyncio
async def test_guests_make_it_snow_with_a_cooldown_the_host_controls(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest, browser() as stranger, browser() as tv:
        path = "/christmas/api/guest/guest-link"
        await sign_in(host)
        await pair(host, tv)
        assert (await stranger.post(path + "/snow", json={"label": "Nobody"})).status_code == 401
        await join(guest)
        view = (await guest.get(path)).json()
        assert view["snowRequests"] == {"enabled": True, "cooldown": 45}
        assert "snow" not in view["screen"]

        result = await guest.post(path + "/snow", json={"label": "  Isla  "})
        assert result.status_code == 200, result.text
        snow = result.json()["snow"]
        assert snow["id"] == 1 and snow["label"] == "Isla"
        assert (await tv.get("/christmas/api/display/christmas")).json()["screen"]["snow"] == snow

        again = await guest.post(path + "/snow", json={"label": "Isla"})
        assert again.status_code == 409 and "Try again in" in again.json()["detail"]

        # Rules changes on the TV keep the snow record, so the cooldown still holds.
        card = {"title": "Coup", "lines": ["Bluff well"]}
        assert (await host.put("/christmas/api/host/christmas/screen/rules", json={"card": card})).status_code == 200
        assert (await guest.get(path)).json()["screen"]["snow"]["id"] == 1

        settings = DisplaySettings(guestSnow={"enabled": False, "cooldown": 15}).model_dump()
        result = await host.put("/christmas/api/host/christmas/settings", json={"settings": settings, "revision": 1})
        assert result.status_code == 200, result.text
        assert (await guest.get(path)).json()["snowRequests"] == {"enabled": False, "cooldown": 15}
        off = await guest.post(path + "/snow", json={})
        assert off.status_code == 409 and "switched this off" in off.json()["detail"]
        invalid = {**DisplaySettings().model_dump(), "guestSnow": {"enabled": True, "cooldown": 7}}
        assert (await host.put("/christmas/api/host/christmas/settings", json={
            "settings": invalid, "revision": 2,
        })).status_code == 422

        await host.put("/christmas/api/host/christmas/state", json={"state": "closed"})
        assert (await guest.get(path)).json()["snowRequests"]["enabled"] is False
        assert (await guest.post(path + "/snow", json={})).status_code == 409


@pytest.mark.asyncio
async def test_song_requests_follow_the_host_limit_and_come_back_after_the_reset(client, monkeypatch):
    from datetime import timedelta

    from sqlalchemy import update as sql_update

    from party.models import PartySong, utcnow

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_MUSIC_ENABLED", "1")
    guest_path = "/christmas/api/guest/guest-link/music"

    def song(title):
        return {"key": str(uuid4()), "label": "Holly", "title": title, "link": ""}

    async with browser() as host, browser() as guest:
        await sign_in(host)
        assert (await host.put("/christmas/api/host/christmas/music", json={"accepting": True})).is_success
        settings = DisplaySettings(songs={"perGuest": 2, "resetMinutes": 30}).model_dump()
        assert (await host.put("/christmas/api/host/christmas/settings", json={"settings": settings, "revision": 1})).is_success
        await join(guest)
        assert (await guest.get(guest_path)).json()["quota"] == {"limit": 2, "used": 0, "resetMinutes": 30, "nextAt": None}
        for title in ("First song", "Second song"):
            assert (await guest.post(guest_path, json=song(title))).status_code == 201
        quota = (await guest.get(guest_path)).json()["quota"]
        assert quota["used"] == 2 and quota["nextAt"]
        full = await guest.post(guest_path, json=song("Third song"))
        assert full.status_code == 409 and "comes back in 30 minutes" in full.json()["detail"]

        async with AsyncSessionLocal.begin() as db:
            await db.execute(sql_update(PartySong).where(PartySong.title == "First song")
                             .values(created=utcnow() - timedelta(minutes=31)))
        assert (await guest.get(guest_path)).json()["quota"]["used"] == 1
        assert (await guest.post(guest_path, json=song("Third song"))).status_code == 201

        never = DisplaySettings(songs={"perGuest": 3, "resetMinutes": 0}).model_dump()
        assert (await host.put("/christmas/api/host/christmas/settings", json={"settings": never, "revision": 2})).is_success
        assert (await guest.get(guest_path)).json()["quota"]["used"] == 3
        done = await guest.post(guest_path, json=song("Fourth song"))
        assert done.status_code == 409 and done.json()["detail"] == "You’ve used all your song requests."


@pytest.mark.asyncio
async def test_house_menu_additions_only_add_and_the_host_chooses_the_drinks(client, monkeypatch):
    import json
    from pathlib import Path

    await provision(monkeypatch)
    root = Path(__file__).resolve().parents[1] / "party"
    starter = json.loads((root / "menu.json").read_text())["drinks"]
    wines = {drink["id"] for drink in starter if drink["category"] == "Wine & fizz"} - {"buck-s-fizz", "mulled-wine"}
    added = {"honey-jack-sour", "vodka-lime-lemonade", "baileys-over-ice", "hot-chocolate"} | wines
    # A party set up from the earlier house menu, whose host already keeps "limes" on their own stock list,
    # still with the generic Prosecco and Red wine the wine list replaces.
    earlier = [{**drink, "groups": [g for g in drink.get("groups", []) if g["id"] not in ("garnish", "cream")]}
               for drink in starter if drink["id"] not in added] + [
        {"id": "prosecco", "name": "Prosecco", "category": "Wine & fizz", "serve": "Chilled", "groups": [], "alcohols": ["Prosecco"]},
        {"id": "red-wine", "name": "Red wine", "category": "Wine & fizz", "serve": "Room temperature", "groups": [], "alcohols": ["Red wine"]},
    ]
    stock = json.loads((root / "stock-defaults.json").read_text())
    own = [{"id": key, "label": label, "available": True} for key, label in stock["ingredients"].items()
           if key not in ("limes", "lemons", "squirty-cream")] + [{"id": "abc123", "label": "limes", "available": True}]
    async with AsyncSessionLocal.begin() as db:
        event = await db.get(PartyEvent, "christmas")
        event.menu = [{"available": True, "stockIds": stock["drinks"].get(drink["id"], []), **drink,
                       "groups": [{"required": False, **g, "choices": [{"available": True, "stockIds": [], **c} for c in g["choices"]]}
                                  for g in drink.get("groups", [])]} for drink in earlier]
        event.ingredients = own
    async with browser() as host, browser() as stranger:
        path = "/christmas/api/host/christmas"
        assert (await stranger.get(path + "/menu/house-updates")).status_code == 401
        await sign_in(host)
        preview = (await host.get(path + "/menu/house-updates")).json()
        assert preview["ingredients"] == ["Lemons", "Squirty cream"]
        assert {drink["id"] for drink in preview["drinks"]} == added
        assert {row["label"]: len(row["drinks"]) for row in preview["options"]} == {"Garnish": 14, "Squirty cream": 7}
        assert {row["id"] for row in preview["remove"]} == {"prosecco", "red-wine"}

        stale = await host.post(path + "/menu/house-updates", json={"revision": preview["revision"] + 1, "drinks": []})
        assert stale.status_code == 409
        result = await host.post(path + "/menu/house-updates", json={
            "revision": preview["revision"], "drinks": ["honey-jack-sour", "hot-chocolate", "i-heart-prosecco"], "options": True,
            "remove": ["prosecco", "buck-s-fizz"],
        })
        assert result.status_code == 200, result.text
        snapshot = result.json()
        labels = [item["label"] for item in snapshot["ingredients"]]
        assert labels.count("limes") == 1 and "Limes" not in labels and "Lemons" in labels
        recipes = {drink["id"]: drink for drink in snapshot["recipeMenu"]}
        assert "honey-jack-sour" in recipes and "hot-chocolate" in recipes and "vodka-lime-lemonade" not in recipes
        # Only drinks the house menu retired can be taken off, and only when ticked.
        assert "prosecco" not in recipes and "buck-s-fizz" in recipes and "red-wine" in recipes
        assert recipes["i-heart-prosecco"]["stockIds"] == ["prosecco"]
        ids = [drink["id"] for drink in snapshot["recipeMenu"]]
        assert ids.index("honey-jack-sour") < ids.index("vodka-cranberry")  # sits with the other cocktails
        garnish = next(g for g in recipes["pink-gin-tonic"]["groups"] if g["id"] == "garnish")
        assert [c["stockIds"] for c in garnish["choices"]] == [["abc123"], ["lemons"], []]
        assert recipes["honey-jack-sour"]["stockIds"] == ["honey-jack", "lemons", "lemonade"]

        after = (await host.get(path + "/menu/house-updates")).json()
        assert after["ingredients"] == [] and after["options"] == []
        assert {drink["id"] for drink in after["drinks"]} == added - {"honey-jack-sour", "hot-chocolate", "i-heart-prosecco"}
        assert [row["id"] for row in after["remove"]] == ["red-wine"]

        menu = (await host.put(path + "/stock/ingredients/lemons", json={"available": False, "expected": True})).json()["menu"]
        drinks = {drink["id"]: drink for drink in menu}
        assert drinks["honey-jack-sour"]["available"] is False
        assert drinks["elderflower-gin-tonic"]["available"] is True
        lemon = next(c for g in drinks["elderflower-gin-tonic"]["groups"] if g["id"] == "garnish" for c in g["choices"] if c["id"] == "lemon")
        assert lemon["available"] is False


async def test_christmas_quiz_host_guest_tv_and_answer_leakage(client, monkeypatch):
    from party import social
    from party.quiz_pack import QUESTIONS

    await provision(monkeypatch)
    monkeypatch.setenv("PARTY_GOOGLE_CLIENT_ID", "test-google-client")

    async def verify(credential, client_id):
        return {"sub": "quiz-guest", "nonce": credential}

    monkeypatch.setattr(social, "verified_google", verify)
    async with browser() as host, browser() as alice, browser() as bob, browser() as tv, browser() as outsider:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        await join(bob)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"
        quizzes = host_path + "/quiz"

        assert (await bob.post(quizzes)).status_code == 401
        toast = {"name": "Hold orders", "line": "Quiz starting"}
        assert (await host.put(host_path + "/screen/toast", json={"toast": toast})).status_code == 200
        assert (await tv.get(tv_path)).json()["screen"]["toast"] == toast
        opened = await host.post(quizzes)
        assert opened.status_code == 201, opened.text
        quiz = opened.json()
        quiz_id = quiz["id"]
        assert quiz["phase"] == "show" and quiz["index"] == 0 and quiz["correct"] == QUESTIONS[0]["correct"]
        assert quiz["round"] == 1 and quiz["total"] == 10 and quiz["practice"] is False
        assert quiz["bank"]["roundsLeft"] == 10
        assert "toast" not in (await tv.get(tv_path)).json()["screen"]
        assert (await host.post(quizzes)).status_code == 409

        answer = f"{guest_path}/quiz/{quiz_id}/answer"
        assert (await outsider.put(answer, json={"choice": "a", "name": "Out"})).status_code == 401
        assert (await alice.put(answer, json={"choice": "z", "name": "Alice"})).status_code == 422

        public = (await tv.get(tv_path)).json()["quiz"]
        assert public["phase"] == "show" and public["correct"] is None and public["payoff"] is None
        assert public["counts"] is None and "voter" not in str(public)
        guest_open = (await alice.get(guest_path)).json()["quiz"]
        assert guest_open["correct"] is None and guest_open["choice"] is None

        wrong = next(option["id"] for option in QUESTIONS[0]["options"] if option["id"] != QUESTIONS[0]["correct"])
        other_wrong = next(
            option["id"] for option in QUESTIONS[0]["options"]
            if option["id"] not in {QUESTIONS[0]["correct"], wrong}
        )
        first = await alice.put(answer, json={"choice": wrong, "name": "Alice"})
        assert first.status_code == 200 and first.json()["choice"] == wrong and first.json()["answered"] == 1
        changed = await alice.put(answer, json={"choice": QUESTIONS[0]["correct"], "name": "Alice"})
        assert changed.json()["choice"] == QUESTIONS[0]["correct"] and changed.json()["answered"] == 1
        assert (await bob.put(answer, json={"choice": other_wrong, "name": "Bob"})).json()["answered"] == 2

        claim_nonce = (await alice.post(guest_path + "/account/challenge")).json()["nonce"]
        assert (await alice.post(guest_path + "/account/login", json={"credential": claim_nonce})).status_code == 200
        assert (await alice.get(guest_path)).json()["quiz"]["choice"] == QUESTIONS[0]["correct"]

        locked = await host.post(f"{quizzes}/{quiz_id}/lock")
        assert locked.json()["phase"] == "locked" and locked.json()["counts"][QUESTIONS[0]["correct"]] == 1
        assert (await bob.put(answer, json={"choice": "a", "name": "Bob"})).status_code == 409
        tv_locked = (await tv.get(tv_path)).json()["quiz"]
        assert tv_locked["counts"] and tv_locked["correct"] is None

        revealed = await host.post(f"{quizzes}/{quiz_id}/reveal", json={"shoutWinner": "Claire"})
        assert revealed.json()["phase"] == "reveal" and revealed.json()["shoutWinner"] == "Claire"
        assert revealed.json()["correct"] == QUESTIONS[0]["correct"]
        alice_view = (await alice.get(guest_path)).json()["quiz"]
        assert alice_view["result"] == "correct" and alice_view["correct"] == QUESTIONS[0]["correct"]
        bob_view = (await bob.get(guest_path)).json()["quiz"]
        assert bob_view["result"] == "wrong"
        tv_reveal = (await tv.get(tv_path)).json()["quiz"]
        assert tv_reveal["correct"] == QUESTIONS[0]["correct"] and tv_reveal["shoutWinner"] == "Claire"

        again = await host.post(f"{quizzes}/{quiz_id}/reveal", json={"shoutWinner": "Dan"})
        assert again.json()["shoutWinner"] == "Dan"
        assert again.json()["leaderboard"][0]["points"] == 1
        assert again.json()["leaderboard"][0]["name"]

        nxt = await host.post(f"{quizzes}/{quiz_id}/next")
        assert nxt.json()["phase"] == "show" and nxt.json()["index"] == 1 and nxt.json()["shoutWinner"] is None
        assert (await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer",
            json={"choice": QUESTIONS[1]["correct"], "name": "Alice"},
        )).status_code == 200

        ended = await host.post(f"{quizzes}/{quiz_id}/end")
        assert ended.json()["phase"] == "ended" and ended.json()["leaderboard"]
        assert ended.json()["leaderboard"][0]["points"] >= 1
        assert (await tv.get(tv_path)).json()["quiz"]["phase"] == "ended"
        assert (await host.post(f"{quizzes}/{quiz_id}/dismiss")).status_code == 200
        assert (await tv.get(tv_path)).json()["quiz"] is None

        restarted = await host.post(quizzes)
        assert restarted.status_code == 201
        card = {"title": "Rules", "lines": ["One rule."]}
        assert (await host.put(host_path + "/screen/rules", json={"card": card})).status_code == 200
        assert (await tv.get(tv_path)).json()["quiz"] is None


def test_christmas_quiz_pack_is_party_ready():
    from party.quiz_pack import QUESTIONS, PACK_ID, ROUND_COUNT, ROUND_SIZE, question_count

    assert PACK_ID
    assert question_count() == ROUND_COUNT * ROUND_SIZE == 100
    ids = [question["id"] for question in QUESTIONS]
    assert len(ids) == len(set(ids))
    rounds = {}
    for question in QUESTIONS:
        assert {option["id"] for option in question["options"]} == {"a", "b", "c", "d"}
        assert question["correct"] in {"a", "b", "c", "d"}
        assert question["payoff"]
        rounds[question["round"]] = rounds.get(question["round"], 0) + 1
    assert rounds == {n: ROUND_SIZE for n in range(1, ROUND_COUNT + 1)}


async def test_christmas_quiz_timer_auto_locks(client, monkeypatch):
    from datetime import timedelta

    from sqlalchemy.orm.attributes import flag_modified

    from party.models import utcnow

    await provision(monkeypatch)
    async with browser() as host, browser() as alice, browser() as tv:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"
        opened = await host.post(host_path + "/quiz")
        assert opened.status_code == 201
        quiz_id = opened.json()["id"]

        async with AsyncSessionLocal.begin() as db:
            event = await db.get(PartyEvent, "christmas")
            assert event and event.quiz
            event.quiz = {**event.quiz, "questionEndsAt": (utcnow() - timedelta(seconds=1)).isoformat()}
            flag_modified(event, "quiz")

        expired = (await tv.get(tv_path)).json()["quiz"]
        assert expired["phase"] == "locked" and expired["questionEndsAt"] is None
        assert (await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer",
            json={"choice": "a", "name": "Alice"},
        )).status_code == 409


async def test_christmas_quiz_auto_reveals_when_everyone_answers(client, monkeypatch):
    from datetime import timedelta

    from sqlalchemy.orm.attributes import flag_modified

    from party.models import utcnow
    from party.quiz_pack import QUESTIONS

    await provision(monkeypatch)
    async with browser() as host, browser() as alice, browser() as bob, browser() as tv:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        await join(bob)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"
        quizzes = host_path + "/quiz"

        opened = await host.post(quizzes + "?auto=true")
        assert opened.status_code == 201, opened.text
        quiz = opened.json()
        quiz_id = quiz["id"]
        assert quiz["auto"] is True and quiz["expected"] == 2 and quiz["phase"] == "show"

        answer = f"{guest_path}/quiz/{quiz_id}/answer"
        first = await alice.put(answer, json={"choice": QUESTIONS[0]["correct"], "name": "Alice"})
        assert first.status_code == 200 and first.json()["phase"] == "show" and first.json()["answered"] == 1

        second = await bob.put(answer, json={"choice": "b", "name": "Bob"})
        assert second.status_code == 200
        assert second.json()["phase"] == "reveal"
        assert second.json()["correct"] == QUESTIONS[0]["correct"]
        assert second.json()["autoAt"]

        tv_reveal = (await tv.get(tv_path)).json()["quiz"]
        assert tv_reveal["phase"] == "reveal" and tv_reveal["auto"] is True

        async with AsyncSessionLocal.begin() as db:
            event = await db.get(PartyEvent, "christmas")
            assert event and event.quiz
            event.quiz = {**event.quiz, "autoAt": (utcnow() - timedelta(seconds=1)).isoformat()}
            flag_modified(event, "quiz")

        advanced = (await tv.get(tv_path)).json()["quiz"]
        assert advanced["phase"] == "show" and advanced["index"] == 1 and advanced["auto"] is True
        assert advanced["questionEndsAt"]

        stopped = await host.post(f"{quizzes}/{quiz_id}/auto", json={"auto": False})
        assert stopped.status_code == 200 and stopped.json()["auto"] is False


async def test_christmas_quiz_auto_timer_reveals(client, monkeypatch):
    from datetime import timedelta

    from sqlalchemy.orm.attributes import flag_modified

    from party.models import utcnow
    from party.quiz_pack import QUESTIONS

    await provision(monkeypatch)
    async with browser() as host, browser() as alice, browser() as tv:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        tv_path = "/christmas/api/display/christmas"

        opened = await host.post(host_path + "/quiz?auto=true")
        assert opened.status_code == 201
        quiz_id = opened.json()["id"]
        assert opened.json()["expected"] == 1

        await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer",
            json={"choice": QUESTIONS[0]["correct"], "name": "Alice"},
        )
        # One guest → expected 1 → should already have auto-revealed.
        assert (await tv.get(tv_path)).json()["quiz"]["phase"] == "reveal"

        # Start a fresh auto quiz and expire the timer with nobody answering.
        await host.post(f"{host_path}/quiz/{quiz_id}/dismiss")
        opened = await host.post(host_path + "/quiz?auto=true")
        quiz_id = opened.json()["id"]
        async with AsyncSessionLocal.begin() as db:
            event = await db.get(PartyEvent, "christmas")
            assert event and event.quiz
            event.quiz = {**event.quiz, "questionEndsAt": (utcnow() - timedelta(seconds=1)).isoformat()}
            flag_modified(event, "quiz")

        expired = (await tv.get(tv_path)).json()["quiz"]
        assert expired["phase"] == "reveal" and expired["correct"] == QUESTIONS[0]["correct"]
        assert expired["autoAt"]


async def test_christmas_quiz_rounds_used_and_practice_ignored(client, monkeypatch):
    from party.quiz_pack import QUESTIONS, practice_question_ids, round_question_ids

    await provision(monkeypatch)
    async with browser() as host, browser() as alice, browser() as tv:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        quizzes = host_path + "/quiz"

        practice = await host.post(quizzes + "?practice=true")
        assert practice.status_code == 201, practice.text
        quiz = practice.json()
        assert quiz["practice"] is True and quiz["total"] == 3 and quiz["round"] is None
        assert quiz["question"]["id"] == practice_question_ids()[0]
        quiz_id = quiz["id"]
        assert (await host.post(f"{quizzes}/{quiz_id}/end")).status_code == 200
        dismissed = await host.post(f"{quizzes}/{quiz_id}/dismiss")
        assert dismissed.status_code == 200
        assert dismissed.json()["bank"]["usedCount"] == 0
        assert dismissed.json()["bank"]["roundsLeft"] == 10

        opened = await host.post(quizzes)
        assert opened.status_code == 201
        quiz = opened.json()
        quiz_id = quiz["id"]
        assert quiz["round"] == 1 and quiz["total"] == 10
        assert quiz["question"]["id"] == round_question_ids(1)[0]
        # Reveal Q1 only, then end early — only that question is marked used.
        assert (await host.post(f"{quizzes}/{quiz_id}/reveal", json={})).status_code == 200
        assert (await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer",
            json={"choice": QUESTIONS[0]["correct"], "name": "Alice"},
        )).status_code == 409
        ended = await host.post(f"{quizzes}/{quiz_id}/end")
        assert ended.status_code == 200
        assert ended.json()["you"] is None  # host view has no voter
        assert ended.json()["stoppedEarly"] is True
        cleared = await host.post(f"{quizzes}/{quiz_id}/dismiss")
        assert cleared.json()["bank"]["usedCount"] == 1
        assert cleared.json()["bank"]["roundsLeft"] == 10
        assert cleared.json()["bank"]["nextRound"] == 1

        second = await host.post(quizzes)
        assert second.status_code == 201
        # Continues round 1 with the remaining nine, topped up later if needed.
        assert second.json()["round"] == 1
        assert second.json()["question"]["id"] == round_question_ids(1)[1]
        assert second.json()["total"] == 10
        assert second.json()["bank"]["usedCount"] == 1

        quiz_id = second.json()["id"]
        for _ in range(12):
            assert (await host.post(f"{quizzes}/{quiz_id}/reveal", json={})).status_code == 200
            nxt = await host.post(f"{quizzes}/{quiz_id}/next")
            assert nxt.status_code == 200
            if nxt.json()["phase"] == "ended":
                break
        assert nxt.json()["phase"] == "ended"
        assert (await host.post(f"{quizzes}/{quiz_id}/dismiss")).json()["bank"]["usedCount"] == 11

        reset = await host.post(quizzes + "/reset-used")
        assert reset.status_code == 200
        assert reset.json()["bank"]["roundsLeft"] == 10
        assert QUESTIONS[0]["id"] == round_question_ids(1)[0]


async def test_family_quiz_uses_host_questions_and_leaves_bank_alone(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as alice, browser() as tv:
        await sign_in(host)
        await pair(host, tv)
        await join(alice)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        quizzes = host_path + "/quiz"
        custom = [
            {"text": "Who burnt the turkey?", "correct": "b", "payoff": "Mum, every year.",
             "options": [{"id": "a", "text": "Dad"}, {"id": "b", "text": "Mum"}]},
            {"text": "True or false: Gran never loses", "correct": "a",
             "options": [{"id": "a", "text": "True"}, {"id": "b", "text": "False"}]},
        ]

        # Bad payloads never start a quiz.
        assert (await host.post(quizzes, json={"custom": []})).status_code == 422
        bad = {**custom[0], "correct": "d"}
        assert (await host.post(quizzes, json={"custom": [bad]})).status_code == 422
        assert (await host.post(quizzes, json={"custom": [custom[0]], "extra": 1})).status_code == 422

        opened = await host.post(quizzes, json={"custom": custom})
        assert opened.status_code == 201, opened.text
        quiz = opened.json()
        quiz_id = quiz["id"]
        assert quiz["family"] is True and quiz["total"] == 2 and quiz["round"] is None
        assert quiz["question"]["text"] == "Who burnt the turkey?"
        assert quiz["question"]["options"] == [{"id": "a", "text": "Dad"}, {"id": "b", "text": "Mum"}]

        guest_view = (await alice.get(guest_path)).json()["quiz"]
        assert guest_view["correct"] is None and guest_view["payoff"] is None
        answered = await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer", json={"choice": "b", "name": "Alice"},
        )
        assert answered.status_code in (200, 201), answered.text

        revealed = await host.post(f"{quizzes}/{quiz_id}/reveal", json={})
        assert revealed.status_code == 200
        assert revealed.json()["correct"] == "b" and revealed.json()["payoff"] == "Mum, every year."
        assert (await alice.get(guest_path)).json()["quiz"]["result"] == "correct"
        for _ in range(3):
            nxt = await host.post(f"{quizzes}/{quiz_id}/next")
            assert nxt.status_code == 200
            if nxt.json()["phase"] == "ended":
                break
            await host.post(f"{quizzes}/{quiz_id}/reveal", json={})
        assert nxt.json()["phase"] == "ended"
        assert nxt.json()["stoppedEarly"] is False
        dismissed = await host.post(f"{quizzes}/{quiz_id}/dismiss")
        assert dismissed.json()["bank"]["usedCount"] == 0
        assert dismissed.json()["bank"]["roundsLeft"] == 10


async def test_christmas_quiz_guest_personal_score(client, monkeypatch):
    from party.quiz_pack import QUESTIONS

    await provision(monkeypatch)
    async with browser() as host, browser() as alice, browser() as bob:
        await sign_in(host)
        await join(alice)
        await join(bob)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        quizzes = host_path + "/quiz"
        opened = await host.post(quizzes)
        quiz_id = opened.json()["id"]
        answer = f"{guest_path}/quiz/{quiz_id}/answer"
        assert (await alice.put(answer, json={"choice": QUESTIONS[0]["correct"], "name": "Alice"})).status_code == 200
        assert (await bob.put(answer, json={"choice": "b", "name": "Bob"})).status_code == 200
        assert (await host.post(f"{quizzes}/{quiz_id}/reveal", json={})).status_code == 200
        assert (await host.post(f"{quizzes}/{quiz_id}/end")).status_code == 200
        alice_view = (await alice.get(guest_path)).json()["quiz"]
        bob_view = (await bob.get(guest_path)).json()["quiz"]
        assert alice_view["you"] == {"name": "Alice", "points": 1, "rank": 1}
        assert bob_view["you"] is None or bob_view["you"]["points"] == 0


async def test_empty_quiz_blob_does_not_block_host(client, monkeypatch):
    """A corrupt quiz with no questionIds must not 409 the whole host page."""
    await provision(monkeypatch)
    async with browser() as host:
        await sign_in(host)
        host_path = "/christmas/api/host/christmas"
        async with AsyncSessionLocal.begin() as db:
            event = await db.get(PartyEvent, "christmas")
            event.quiz = {
                "id": str(uuid4()),
                "packId": "broken",
                "index": 0,
                "phase": "show",
                "questionIds": [],
                "scores": {},
                "auto": True,
            }
        view = await host.get(host_path)
        assert view.status_code == 200, view.text
        assert view.json()["quiz"] is None
        # Blob cleared so a fresh start works.
        opened = await host.post(host_path + "/quiz")
        assert opened.status_code == 201, opened.text
        assert opened.json()["total"] > 0


async def test_quiz_stale_next_and_question_guard(client, monkeypatch):
    """Stale host Next must not skip; late answers must not bind to the next Q."""
    from party.quiz_pack import QUESTIONS

    await provision(monkeypatch)
    async with browser() as host, browser() as alice:
        await sign_in(host)
        await join(alice)
        host_path = "/christmas/api/host/christmas"
        guest_path = "/christmas/api/guest/guest-link"
        opened = await host.post(host_path + "/quiz?auto=true")
        assert opened.status_code == 201, opened.text
        quiz_id = opened.json()["id"]
        q0 = QUESTIONS[0]["id"]

        # Answer Q0 then reveal so we can advance.
        assert (await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer",
            json={"choice": QUESTIONS[0]["correct"], "name": "Alice", "questionId": q0},
        )).status_code == 200
        assert (await host.post(f"{host_path}/quiz/{quiz_id}/reveal", json={})).status_code == 200

        # Auto-style advance to Q1, then a stale Next for index 0 must no-op.
        advanced = await host.post(f"{host_path}/quiz/{quiz_id}/next", json={"index": 0})
        assert advanced.status_code == 200 and advanced.json()["index"] == 1
        stale = await host.post(f"{host_path}/quiz/{quiz_id}/next", json={"index": 0})
        assert stale.status_code == 200 and stale.json()["index"] == 1

        # Answering with the previous question id must not write onto Q1.
        late = await alice.put(
            f"{guest_path}/quiz/{quiz_id}/answer",
            json={"choice": "a", "name": "Alice", "questionId": q0},
        )
        assert late.status_code == 409
