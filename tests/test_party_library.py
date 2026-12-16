"""The drink library: matching stock to recipes and adding them to the menu."""

import pytest

from party.library import by_id, library_view, menu_drink, opened_by, recipes, stock_by_type
from party.library_data import RECIPES
from party.library_types import LABEL, PANTRY, guess_type
from tests.test_christmas_party import browser, provision, sign_in

HOST = "/christmas/api/host/christmas"


def stock(*labels):
    return [{"id": f"s{index}", "label": label, "available": True} for index, label in enumerate(labels)]


def test_the_library_is_big_and_every_ingredient_is_known():
    assert len(recipes()) >= 450
    assert len({recipe.id for recipe in recipes()}) == len(recipes())
    for recipe in recipes():
        assert recipe.needs, recipe.name
        for need in recipe.needs:
            assert all(option in LABEL or option in PANTRY for option in need.options), recipe.name
    assert len([line for line in RECIPES.splitlines() if line.strip()]) == len(recipes())


@pytest.mark.parametrize("label, kind", [
    ("Pink gin", "pink-gin"), ("Ginger beer", "ginger-beer"), ("Corona", "lager"), ("Pepsi Max", "cola"),
    ("Limes", "lime"), ("Lemonade", "lemonade"), ("Captain Morgan Spiced", "spiced-rum"), ("Baileys", "irish-cream"),
    ("Thatchers cider", "cider"), ("Sauvignon Blanc", "white-wine"), ("Gordon's", "gin"), ("Cheese", None),
])
def test_stock_names_are_recognised(label, kind):
    assert guess_type(label) == kind


def test_a_child_type_satisfies_its_parent_but_not_the_other_way():
    rum_and_coke = by_id()["rum-and-coke"]
    assert menu_drink(rum_and_coke, stock("Spiced rum", "Coke"), set()) is not None
    assert menu_drink(by_id()["spiced-rum-and-coke"], stock("Rum", "Coke"), set()) is None


def test_several_brands_become_a_required_choice_and_one_brand_is_linked():
    items = stock("Vodka", "Coke", "Pepsi Max")
    drink = menu_drink(by_id()["vodka-coke"], items, set())
    assert drink["stockIds"] == ["s0"]
    group, = drink["groups"]
    assert group["required"] and [choice["stockIds"] for choice in group["choices"]] == [["s1"], ["s2"]]
    assert drink["category"] == "Simple mixes" and drink["alcohols"] == ["Vodka"]


def test_a_host_can_override_a_guess_and_out_of_stock_does_not_count():
    items = [{"id": "x", "label": "Mystery bottle", "available": True, "type": "gin"},
             {"id": "t", "label": "Tonic", "available": True}]
    assert menu_drink(by_id()["gin-and-tonic"], items, set()) is not None
    items[0]["available"] = False
    assert menu_drink(by_id()["gin-and-tonic"], items, set()) is None
    assert "gin" not in stock_by_type([{"id": "g", "label": "Gin", "available": True, "type": ""}])


def test_a_new_bottle_reports_what_it_opens_up():
    items = stock("Tonic", "Lemonade")
    opened = {recipe.name for recipe in opened_by({"id": "new", "label": "Pink gin"}, items, [])}
    assert {"Pink Gin and Tonic", "Pink Gin and Lemonade"} <= opened
    assert "Gin and Tonic" not in opened


def test_view_splits_ready_and_one_away():
    view = library_view(stock("Gin", "Tonic"), [], "negroni")
    assert "Gin and Tonic" in {row["name"] for row in view["ready"]}
    assert any(row["name"] == "Gin Rickey" for row in view["short"]) is False  # needs lime and soda: two away
    assert view["results"][0]["name"] == "Negroni" and view["results"][0]["status"] == "far"


@pytest.mark.asyncio
async def test_host_adds_library_drinks_to_the_menu(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host:
        await sign_in(host)
        library = (await host.get(HOST + "/library")).json()
        ready = [row["id"] for row in library["ready"] if not row["onMenu"]][:3]
        assert len(ready) == 3
        added = await host.post(HOST + "/library/add", json={"revision": library["revision"], "ids": ready})
        assert added.status_code == 200, added.text
        names = {drink["name"] for drink in added.json()["recipeMenu"]}
        assert set(added.json()["added"]) <= names and len(added.json()["added"]) == 3
        again = await host.post(HOST + "/library/add", json={"revision": library["revision"], "ids": ready})
        assert again.status_code == 409
        far = next(row["id"] for row in library["short"])
        refused = await host.post(HOST + "/library/add", json={"revision": library["revision"] + 1, "ids": [far]})
        assert refused.status_code == 409


@pytest.mark.asyncio
async def test_host_sets_a_stock_type(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host:
        await sign_in(host)
        added = await host.post(HOST + "/stock/ingredients", json={"label": "Mystery bottle"})
        item = next(row for row in added.json()["ingredients"] if row["label"] == "Mystery bottle")
        bad = await host.put(f"{HOST}/stock/ingredients/{item['id']}/type", json={"type": "rocket-fuel"})
        assert bad.status_code == 422
        changed = await host.put(f"{HOST}/stock/ingredients/{item['id']}/type", json={"type": "tequila"})
        assert changed.status_code == 200, changed.text
        library = (await host.get(HOST + "/library")).json()
        assert next(row for row in library["stock"] if row["id"] == item["id"])["type"] == "tequila"
        assert any(row["name"] == "Tequila Shot" for row in library["ready"])
        assert (await host.get(HOST.replace("christmas", "nope") + "/library")).status_code in (401, 403, 404)
