"""Live parties pick up the Pepsi Max or Coke choice without losing host edits."""

import copy

from party.models import PartyEvent
from party.starter import apply_starter_updates, starter_updates
from party.stock import starter_stock


def old_party():
    stock, originals = starter_stock()
    old_names = stock["renamed"]
    menu = []
    for key, drink in originals.items():
        drink = copy.deepcopy(drink)
        links = list(stock["drinks"].get(key, []))
        if key in old_names:
            drink["name"], drink["description"] = old_names[key]["from"], old_names[key]["description"]
            drink["groups"] = [g for g in drink["groups"] if g["id"] != "cola"]
            links.append("pepsi")
        drink["stockIds"] = links
        drink["groups"] = [{**g, "choices": [{**c, "stockIds": []} for c in g["choices"]]} for g in drink["groups"]]
        menu.append({"available": True, **drink})
    menu[[d["id"] for d in menu].index("honey-jack-pepsi")]["name"] = "Matt's Jack & Pepsi"
    ingredients = [{"id": k, "label": "Pepsi" if k == "pepsi" else v, "available": True}
                   for k, v in stock["ingredients"].items() if k != "coke"]
    return PartyEvent(id="t", public_id="p", name="t", menu=menu, ingredients=ingredients)


def test_cola_choice_arrives_and_unedited_names_follow():
    event = old_party()
    preview = starter_updates(event)
    assert "Coke" in preview["ingredients"]
    assert any(o["label"] == "Mixer" for o in preview["options"])
    apply_starter_updates(event, [], True)
    drinks = {d["id"]: d for d in event.menu}
    vodka = drinks["vodka-pepsi"]
    assert vodka["name"] == "Vodka & Cola" and vodka["groups"][0]["label"] == "Mixer" and vodka["groups"][0]["required"]
    assert {c["label"]: c["stockIds"] for c in vodka["groups"][0]["choices"]} == {"Pepsi Max": ["pepsi"], "Coke": ["coke"]}
    assert "pepsi" not in vodka["stockIds"] and "vodka" in vodka["stockIds"]
    assert drinks["honey-jack-pepsi"]["name"] == "Matt's Jack & Pepsi"
    assert "pepsi" in drinks["honey-jack-pepsi"]["stockIds"]
    assert any(i["id"] == "coke" for i in event.ingredients)
    assert next(i for i in event.ingredients if i["id"] == "pepsi")["label"] == "Pepsi"
    assert not starter_updates(event)["options"]
