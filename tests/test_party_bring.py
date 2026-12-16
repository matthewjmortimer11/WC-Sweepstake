"""Bring a bottle: guests add what they brought, it counts down, opens up drinks, and gets thanked."""

from uuid import uuid4

import pytest

from party.bring import kind_type, names
from tests.test_christmas_party import browser, join, pair, provision, sign_in

GUEST = "/christmas/api/guest/guest-link"
HOST = "/christmas/api/host/christmas"


def order(drink, quantity=1, **choices):
    return {"menuVersion": 1, "label": "Sam", "note": "", "key": str(uuid4()),
            "items": [{"drink": drink, "quantity": quantity, "choices": choices}]}


def test_kinds_map_to_library_types():
    assert kind_type("beer", "Corona", None) == "lager"
    assert kind_type("beer", "Guinness", None) == "stout"
    assert kind_type("beer", "Mystery homebrew", None) == "lager"
    assert kind_type("wine", "Something nice", "white") == "white-wine"
    assert kind_type("wine", "Rioja", "white") == "red-wine"
    assert kind_type("fizz", "Prosecco", None) == "prosecco"
    assert kind_type("spirit", "Pink gin", None) == "pink-gin"
    assert kind_type("spirit", "Grandad's moonshine", None) == ""
    assert names(["Jo"]) == "Jo" and names(["Jo", "Sam"]) == "Jo & Sam" and names(["A", "B", "C", "D"]) == "A, B & 2 more"


@pytest.mark.asyncio
async def test_brought_beer_goes_on_the_menu_counts_down_and_gets_thanked(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as jo, browser() as sam, browser() as tv:
        await sign_in(host)
        await join(jo)
        await join(sam)
        await pair(host, tv)
        added = await jo.post(GUEST + "/bring", json={"name": "Jo", "kind": "beer", "brand": "Corona", "quantity": 2})
        assert added.status_code == 201, added.text
        assert added.json()["mine"][0]["brand"] == "Corona" and added.json()["mine"][0]["left"] == 2
        assert "Corona and Lime" in added.json()["opened"]

        view = (await sam.get(GUEST)).json()
        corona = next(drink for drink in view["menu"] if drink["name"] == "Corona")
        assert corona["category"] == "Brought by guests" and corona["description"] == "From Jo" and corona["available"]
        assert view["bring"]["all"][0]["name"] == "Jo" and not view["bring"]["mine"]

        moments = (await tv.get("/christmas/api/display/christmas")).json()["moments"]
        assert moments[-1]["title"] == "Jo brought Corona" and moments[-1]["detail"].startswith("Opens up")

        too_many = await sam.post(GUEST + "/orders", json=order(corona["id"], 3))
        assert too_many.status_code == 409 and "Only 2 Corona left" in too_many.text
        placed = await sam.post(GUEST + "/orders", json=order(corona["id"], 2))
        assert placed.status_code == 201, placed.text
        view = (await sam.get(GUEST)).json()
        assert not next(drink for drink in view["menu"] if drink["id"] == corona["id"])["available"]
        mine = view["orders"][0]
        assert mine["thanks"] == [{"bottle": added.json()["added"], "name": "Jo", "brand": "Corona", "sent": None}]

        thanks = await sam.post(f"{GUEST}/orders/{mine['id']}/thanks",
                                json={"bottle": added.json()["added"], "name": "Sam", "message": "Cheers!"})
        assert thanks.status_code == 201, thanks.text
        again = await sam.post(f"{GUEST}/orders/{mine['id']}/thanks",
                               json={"bottle": added.json()["added"], "name": "Sam", "message": "Again"})
        assert again.status_code == 409
        assert (await sam.get(GUEST)).json()["orders"][0]["thanks"][0]["sent"] == "Cheers!"
        jo_view = (await jo.get(GUEST)).json()
        assert jo_view["thanks"]["unseen"] == 1 and jo_view["thanks"]["received"][0]["from"] == "Sam"
        assert (await jo.post(GUEST + "/thanks/seen")).status_code == 200
        assert (await jo.get(GUEST)).json()["thanks"]["unseen"] == 0
        moments = (await tv.get("/christmas/api/display/christmas")).json()["moments"]
        assert moments[-1]["title"] == "Sam says thanks to Jo" and "Cheers!" in moments[-1]["detail"]

        cancel = await sam.post(f"{GUEST}/orders/{mine['id']}/cancel", json={"revision": mine["revision"], "action": "cancelled"})
        assert cancel.status_code == 200, cancel.text
        view = (await sam.get(GUEST)).json()
        assert next(drink for drink in view["menu"] if drink["id"] == corona["id"])["available"]

        stats = (await host.get(HOST + "/stats")).json()
        assert stats["bringers"][0] == {"name": "Jo", "items": ["Corona"], "count": 1, "thanks": 1}


@pytest.mark.asyncio
async def test_a_bottle_can_be_finished_and_the_host_sees_what_it_opens(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as jo, browser() as sam:
        await sign_in(host)
        await join(jo)
        await join(sam)
        added = (await jo.post(GUEST + "/bring", json={"name": "Jo", "kind": "spirit", "brand": "Tequila"})).json()
        bottle = added["added"]
        fresh = (await host.get(HOST + "/bring")).json()["fresh"]
        assert fresh and fresh[0]["brand"] == "Tequila" and any(row["name"] == "Tequila Shot" for row in fresh[0]["drinks"])
        library = (await host.get(HOST + "/library")).json()
        assert any(row["name"] == "Tequila Shot" for row in library["ready"])

        assert (await sam.post(f"{GUEST}/bring/{bottle}", json={"finished": True})).status_code == 404
        done = await jo.post(f"{GUEST}/bring/{bottle}", json={"finished": True})
        assert done.status_code == 200 and done.json()["mine"][0]["finished"]
        library = (await host.get(HOST + "/library")).json()
        assert not any(row["name"] == "Tequila Shot" for row in library["ready"])
        await jo.post(f"{GUEST}/bring/{bottle}", json={"finished": False})
        assert any(row["name"] == "Tequila Shot" for row in (await host.get(HOST + "/library")).json()["ready"])

        removed = await host.delete(f"{HOST}/bring/{bottle}")
        assert removed.status_code == 200 and removed.json()["bottles"] == []
        assert not any(row["name"] == "Tequila Shot" for row in (await host.get(HOST + "/library")).json()["ready"])


@pytest.mark.asyncio
async def test_bringing_needs_a_guest_and_has_limits(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as stranger, browser() as jo:
        await sign_in(host)
        refused = await stranger.post(GUEST + "/bring", json={"name": "X", "kind": "beer", "brand": "Peroni"})
        assert refused.status_code in (401, 403)
        await join(jo)
        bad = await jo.post(GUEST + "/bring", json={"name": "Jo", "kind": "wine", "brand": "Red", "quantity": 20})
        assert bad.status_code == 422
        for index in range(8):
            ok = await jo.post(GUEST + "/bring", json={"name": "Jo", "kind": "mixer", "brand": f"Juice {index}"})
            assert ok.status_code == 201, ok.text
        full = await jo.post(GUEST + "/bring", json={"name": "Jo", "kind": "mixer", "brand": "One more"})
        assert full.status_code == 409
