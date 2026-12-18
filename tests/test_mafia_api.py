"""Mafia / Werewolf over HTTP: private roles, public TV, host controls."""

import pytest

from party import mafia_api
from tests.test_christmas_party import browser, join, pair, provision, sign_in

HOST = "/christmas/api/host/christmas/mafia"
GUEST = "/christmas/api/guest/guest-link/mafia"
TV = "/christmas/api/display/christmas/mafia"


@pytest.fixture
def clock(monkeypatch):
    now = {"t": 2_000_000.0}
    monkeypatch.setattr(mafia_api, "clock", lambda: now["t"])
    return now


async def seat_map(players):
    seats = {}
    for name, client in players.items():
        data = (await client.get(GUEST)).json()
        seats[data["me"]["seat"]] = (name, client)
    return seats


@pytest.mark.asyncio
async def test_roles_stay_off_the_tv(client, monkeypatch, clock):
    await provision(monkeypatch)
    async with browser() as host, browser() as tv, browser() as a, browser() as b, browser() as c, browser() as d, \
            browser() as outsider:
        await sign_in(host)
        await pair(host, tv)
        for guest in (a, b, c, d):
            await join(guest)

        assert (await a.get(GUEST)).json()["table"] is None
        assert (await a.post(HOST + "/open", json={})).status_code == 401
        opened = await host.post(HOST + "/open", json={})
        assert opened.status_code == 200, opened.text
        assert opened.json()["table"]["phase"] == "lobby"
        assert (await outsider.get(GUEST)).status_code == 401
        assert (await a.get("/christmas/api/guest/guest-link")).json()["mafia"]["phase"] == "lobby"

        for name, guest in (("Ann", a), ("Bo", b), ("Cal", c), ("Di", d)):
            result = await guest.post(GUEST + "/join", json={"name": name})
            assert result.status_code == 200, result.text
        assert (await host.post(HOST + "/start")).status_code == 200

        tv_view = (await tv.get(TV)).json()
        table = tv_view["table"]
        assert table["phase"] == "night"
        blob = str(tv_view)
        assert "werewolf" not in blob and "medic" not in blob and "villager" not in blob
        assert all("role" not in p or p.get("role") is None for p in table["players"])

        roles = set()
        for guest in (a, b, c, d):
            mine = (await guest.get(GUEST)).json()
            assert mine["me"]["role"] in ("werewolf", "villager", "medic")
            roles.add(mine["me"]["role"])
            others = str(mine["table"]["players"])
            assert "werewolf" not in others and '"role"' not in others

        assert "werewolf" in roles and "villager" in roles
        assert "packVotes" not in blob

        assert (await host.post(HOST + "/hurry-night")).status_code == 200
        assert (await host.post(HOST + "/dawn")).status_code == 200
        assert (await tv.get(TV)).json()["table"]["phase"] == "day"

        assert (await host.post(HOST + "/hurry-day")).status_code == 200
        after = (await tv.get(TV)).json()["table"]
        assert after["phase"] in ("night", "over")

        assert (await host.post(HOST + "/end")).status_code == 200
        assert (await tv.get(TV)).json()["table"]["phase"] == "lobby"
        assert (await a.post(GUEST + "/leave")).status_code == 200
        assert (await host.post(HOST + "/close")).status_code == 200
        assert (await a.get("/christmas/api/guest/guest-link")).json()["mafia"] is None