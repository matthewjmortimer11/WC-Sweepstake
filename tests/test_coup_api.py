"""Naughty or Nice over HTTP: private hands, the TV view and host controls."""

import pytest

from party import coup_api
from tests.test_christmas_party import browser, draft, join, pair, provision, sign_in

HOST = "/christmas/api/host/christmas/coup"
GUEST = "/christmas/api/guest/guest-link/coup"
TV = "/christmas/api/display/christmas/coup"


@pytest.fixture
def clock(monkeypatch):
    now = {"t": 2_000_000.0}
    monkeypatch.setattr(coup_api, "clock", lambda: now["t"])
    return now


async def seat_map(players):
    seats = {}
    for name, client in players.items():
        data = (await client.get(GUEST)).json()
        seats[data["me"]["seat"]] = (name, client)
    return seats


@pytest.mark.asyncio
async def test_table_keeps_hands_private_and_follows_the_rules(client, monkeypatch, clock):
    await provision(monkeypatch)
    async with browser() as host, browser() as tv, browser() as matt, browser() as jo, browser() as ali, \
            browser() as outsider:
        await sign_in(host)
        await pair(host, tv)
        for guest in (matt, jo, ali):
            await join(guest)

        assert (await matt.get(GUEST)).json()["table"] is None
        assert (await matt.post(HOST + "/open", json={})).status_code == 401
        opened = await host.post(HOST + "/open", json={"respond": 10, "turn": 60})
        assert opened.status_code == 200, opened.text
        assert opened.json()["table"]["phase"] == "lobby"
        assert (await host.post(HOST + "/open", json={})).status_code == 409
        assert (await outsider.get(GUEST)).status_code == 401
        assert (await matt.get("/christmas/api/guest/guest-link")).json()["coup"]["phase"] == "lobby"

        lobby = (await matt.get(GUEST)).json()
        assert lobby["canJoin"] and lobby["me"] is None
        no_header = await matt.post(GUEST + "/join", json={"name": "Matt"}, headers={"X-Party-Request": ""})
        assert no_header.status_code == 403
        for name, guest in (("Matt", matt), ("Jo", jo), ("Ali", ali)):
            result = await guest.post(GUEST + "/join", json={"name": name})
            assert result.status_code == 200, result.text
        assert (await jo.post(GUEST + "/join", json={"name": "matt"})).status_code == 409
        assert (await host.post(HOST + "/start")).status_code == 200

        seats = await seat_map({"Matt": matt, "Jo": jo, "Ali": ali})
        tv_view = (await tv.get(TV)).json()
        table = tv_view["table"]
        assert table["phase"] == "turn" and table["bank"] == 44 and table["sack"] == 9
        assert all(card["role"] is None for player in table["players"] for card in player["cards"])
        assert "deck" not in str(tv_view) and "key" not in str(table["players"])
        assert (await tv.get(TV, params={"since": tv_view["version"]})).json()["same"] is True
        assert (await tv.get("/christmas/api/display/christmas")).json()["coup"]["phase"] == "turn"

        first = table["turn"]
        name, player = seats[first]
        mine = (await player.get(GUEST)).json()
        assert all(card["role"] for card in mine["me"]["cards"]) and mine["me"]["act"]
        others = [seat for seat in seats if seat != first]
        other_view = (await seats[others[0]][1].get(GUEST)).json()
        assert other_view["me"]["act"] is None
        assert all(card["role"] is None for card in other_view["table"]["players"][first]["cards"])

        step = mine["table"]["step"]
        refused = await seats[others[0]][1].post(GUEST + "/act", json={"step": step, "kind": "income"})
        assert refused.status_code == 409
        stale = await player.post(GUEST + "/act", json={"step": step - 1, "kind": "income"})
        assert stale.status_code == 409
        assert (await player.post(GUEST + "/act", json={"step": step, "kind": "steal", "target": first})).status_code == 409
        acted = await player.post(GUEST + "/act", json={"step": step, "kind": "tax"})
        assert acted.status_code == 200, acted.text
        table = acted.json()["table"]
        assert table["phase"] == "respond" and table["title"] == f"{name} takes 3"
        assert "Santa" not in table["title"]

        clock["t"] += 11
        after = (await tv.get(TV)).json()["table"]
        assert after["phase"] == "turn" and after["players"][first]["coins"] == 5
        assert after["turn"] == (first + 1) % 3

        nxt = after["turn"]
        player = seats[nxt][1]
        step = after["step"]
        assert (await player.post(GUEST + "/act", json={"step": step, "kind": "aid"})).status_code == 200
        blocker = seats[(nxt + 1) % 3][1]
        blocked = await blocker.post(GUEST + "/respond", json={"step": step + 1, "choice": "block", "role": "santa"})
        assert blocked.status_code == 200, blocked.text
        assert blocked.json()["table"]["title"] == f"{seats[(nxt + 1) % 3][0]} blocks"
        late = await seats[(nxt + 2) % 3][1].post(GUEST + "/respond", json={"step": step + 1, "choice": "pass"})
        assert late.status_code == 409

        assert (await host.post(HOST + "/hurry")).status_code == 200
        hurried = (await host.get(HOST)).json()["table"]
        assert hurried["phase"] == "turn" and hurried["players"][nxt]["coins"] == 2

        assert (await host.post(HOST + "/remove", json={"seat": hurried["turn"]})).status_code == 200
        removed = (await tv.get(TV)).json()["table"]
        assert sum(1 for p in removed["players"] if p["out"]) == 1
        assert (await host.post(HOST + "/again")).status_code == 409
        assert (await host.post(HOST + "/end")).status_code == 200
        assert (await tv.get(TV)).json()["table"]["phase"] == "lobby"
        assert (await matt.post(GUEST + "/leave")).status_code == 200
        assert len((await tv.get(TV)).json()["table"]["players"]) == 2
        assert (await host.post(HOST + "/close")).status_code == 200
        assert (await tv.get(TV)).json()["table"] is None
        assert (await matt.get("/christmas/api/guest/guest-link")).json()["coup"] is None


@pytest.mark.asyncio
async def test_a_whole_game_to_a_winner_through_the_api(client, monkeypatch, clock):
    await provision(monkeypatch)
    async with browser() as host, browser() as a, browser() as b:
        await sign_in(host)
        await join(a)
        await join(b)
        await host.post(HOST + "/open", json={"respond": 6, "turn": 0})
        await a.post(GUEST + "/join", json={"name": "Ann"})
        await b.post(GUEST + "/join", json={"name": "Bob"})
        await host.post(HOST + "/start")
        seats = await seat_map({"Ann": a, "Bob": b})
        for _ in range(200):
            table = (await host.get(HOST)).json()["table"]
            if table["phase"] == "over":
                break
            if table["phase"] == "turn":
                player = seats[table["turn"]][1]
                me = (await player.get(GUEST)).json()["me"]
                kind = "naughty" if me["coins"] >= 7 else "income"
                body = {"step": table["step"], "kind": kind}
                if kind == "naughty":
                    body["target"] = 1 - table["turn"]
                assert (await player.post(GUEST + "/act", json=body)).status_code == 200
            elif table["phase"] == "lose":
                player = seats[table["losing"]][1]
                me = (await player.get(GUEST)).json()["me"]
                slot = next(i for i, card in enumerate(me["cards"]) if not card["lost"])
                assert (await player.post(GUEST + "/lose", json={"step": table["step"], "slot": slot})).status_code == 200
        assert table["phase"] == "over" and table["wins"][0]["n"] == 1
        assert sum(p["coins"] for p in table["players"]) + table["bank"] == 50
        again = await host.post(HOST + "/again")
        assert again.json()["table"]["phase"] == "lobby" and len(again.json()["table"]["players"]) == 2


@pytest.mark.asyncio
async def test_answers_still_count_after_someone_else_answers_first(client, monkeypatch, clock):
    await provision(monkeypatch)
    async with browser() as host, browser() as a, browser() as b, browser() as c:
        await sign_in(host)
        for guest in (a, b, c):
            await join(guest)
        await host.post(HOST + "/open", json={"respond": 20, "turn": 0})
        for name, guest in (("Ann", a), ("Bob", b), ("Cat", c)):
            await guest.post(GUEST + "/join", json={"name": name})
        await host.post(HOST + "/start")
        seats = await seat_map({"Ann": a, "Bob": b, "Cat": c})
        table = (await host.get(HOST)).json()["table"]
        actor = table["turn"]
        acted = await seats[actor][1].post(GUEST + "/act", json={"step": table["step"], "kind": "tax"})
        window = acted.json()["table"]["window"]["id"]
        first, second = [seats[s][1] for s in (0, 1, 2) if s != actor]
        assert (await first.post(GUEST + "/respond", json={"step": window, "choice": "pass"})).status_code == 200
        await host.put(HOST + "/settings", json={"respond": 15, "turn": 0})
        challenged = await second.post(GUEST + "/respond", json={"step": window, "choice": "challenge"})
        assert challenged.status_code == 200, challenged.text
        assert any(e["kind"] in ("proved", "caught") for e in challenged.json()["table"]["log"])


@pytest.mark.asyncio
async def test_bar_glance_is_read_only_and_holds_nothing_personal(client, monkeypatch, clock):
    await provision(monkeypatch)
    async with browser() as host, browser() as guest, browser() as stranger:
        await sign_in(host)
        await join(guest)
        assert (await guest.post("/christmas/api/guest/guest-link/orders", json=draft())).status_code == 201
        glance = await stranger.get("/christmas/api/glance/christmas")
        assert glance.status_code == 200, glance.text
        data = glance.json()
        assert set(data["counts"]) == {"waiting", "making", "ready", "changes"}
        assert data["counts"]["waiting"] == 1 and data["orders"][0]["drinks"][0]["quantity"] == 1
        assert "Test guest" not in str(data) and "Private prep note" not in str(data) and "guest-link" not in str(data)
        assert (await stranger.post("/christmas/api/glance/christmas")).status_code == 405
        assert (await stranger.get("/christmas/api/glance/nope")).status_code == 404
