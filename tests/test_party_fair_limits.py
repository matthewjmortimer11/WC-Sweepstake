"""Limits that must not block guests for the wrong reason."""

from datetime import timedelta
from uuid import uuid4

import pytest
from sqlalchemy import select

from db import AsyncSessionLocal
from party.models import PartyEvent, PartySong, utcnow
from party.music import song_quota
from tests.test_christmas_party import browser, draft, join, provision, sign_in

GUEST = "/christmas/api/guest/guest-link"
HOST = "/christmas/api/host/christmas"


@pytest.mark.asyncio
async def test_a_ready_drink_does_not_stop_the_next_order(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest:
        await sign_in(host)
        await join(guest)
        first = await guest.post(GUEST + "/orders", json=draft())
        assert first.status_code == 201, first.text
        assert (await guest.post(GUEST + "/orders", json=draft())).status_code == 409
        path = f"{HOST}/orders/{first.json()['id']}/actions"
        for revision, action in enumerate(["accepted", "making", "ready"], start=1):
            assert (await host.post(path, json={"revision": revision, "action": action})).status_code == 200
        again = await guest.post(GUEST + "/orders", json=draft())
        assert again.status_code == 201, again.text


@pytest.mark.asyncio
async def test_an_older_menu_version_still_orders_a_drink_that_is_unchanged(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest:
        await sign_in(host)
        await join(guest)
        async with AsyncSessionLocal.begin() as db:
            event = await db.get(PartyEvent, "christmas")
            event.menu_version += 3
        placed = await guest.post(GUEST + "/orders", json=draft(menuVersion=1))
        assert placed.status_code == 201, placed.text


@pytest.mark.asyncio
async def test_declined_and_failed_songs_do_not_use_up_requests(client, monkeypatch):
    await provision(monkeypatch)
    async with AsyncSessionLocal.begin() as db:
        event = await db.get(PartyEvent, "christmas")
        for state in ("declined", "failed", "queued"):
            db.add(PartySong(id=str(uuid4()), event_id=event.id, guest="g1", key=str(uuid4()), label="G",
                             title=state, state=state, created=utcnow() - timedelta(minutes=1)))
    async with AsyncSessionLocal() as db:
        event = await db.get(PartyEvent, "christmas")
        assert (await song_quota(db, event, "g1"))["used"] == 1
