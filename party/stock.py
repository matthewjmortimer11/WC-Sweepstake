"""Resolve the published menu from recipe links and current stock."""

import json
from functools import lru_cache
from pathlib import Path

from party.models import PartyEvent


@lru_cache(maxsize=1)
def starter_stock() -> tuple[dict, dict]:
    root = Path(__file__).parent
    stock = json.loads((root / "stock-defaults.json").read_text())
    menu = json.loads((root / "menu.json").read_text())["drinks"]
    return stock, {drink["id"]: drink for drink in menu}


def ingredients_for(event: PartyEvent) -> list[dict]:
    if event.ingredients is not None:
        return event.ingredients
    stock, _ = starter_stock()
    return [{"id": key, "label": label, "available": True} for key, label in stock["ingredients"].items()]


def recipes_for(event: PartyEvent) -> list[dict]:
    if event.ingredients is not None:
        return event.menu
    stock, originals = starter_stock()
    recipes = []
    for drink in event.menu:
        key = drink["id"]
        original = originals.get(key)
        # Apply known starter links only to recognisable recipes. Renamed or
        # rewritten recipes are left for the host to link explicitly.
        match = original and all(drink.get(field, "") == original.get(field, "") for field in ("name", "description"))
        original_groups = {group["id"]: group for group in original.get("groups", [])} if match else {}
        groups = []
        for group in drink.get("groups", []):
            original_options = {option["id"]: option["label"] for option in original_groups.get(group["id"], {}).get("choices", [])}
            option_links = stock["choices"].get(key, {}).get(group["id"], {})
            choices = [
                {"available": True, **option, "stockIds": option.get("stockIds") or (
                    option_links.get(option["id"], []) if option["label"] == original_options.get(option["id"]) else []
                )}
                for option in group["choices"]
            ]
            groups.append({"required": False, **group, "choices": choices})
        links = drink.get("stockIds") or (stock["drinks"].get(key, []) if match else [])
        recipes.append({"available": True, **drink, "stockIds": links, "groups": groups})
    return recipes


def recipe_revision(event: PartyEvent) -> int:
    return event.recipe_revision if event.recipe_revision is not None else event.menu_version


def unavailable_stock(event: PartyEvent) -> set[str]:
    return {item["id"] for item in ingredients_for(event) if not item["available"]}


def effective_menu(recipes: list[dict], unavailable: set[str]) -> list[dict]:
    menu = []
    for drink in recipes:
        groups = [
            {**group, "choices": [
                {**choice, "available": choice["available"] and unavailable.isdisjoint(choice.get("stockIds", []))}
                for choice in group["choices"]
            ]}
            for group in drink["groups"]
        ]
        available = (drink["available"] and unavailable.isdisjoint(drink.get("stockIds", []))
                     and all(not group["required"] or any(choice["available"] for choice in group["choices"]) for group in groups))
        menu.append({**drink, "groups": groups, "available": available})
    return menu


def initialize_stock(event: PartyEvent) -> None:
    if event.ingredients is None:
        event.menu = recipes_for(event)
        event.ingredients = ingredients_for(event)
    if event.recipe_revision is None:
        event.recipe_revision = event.menu_version
