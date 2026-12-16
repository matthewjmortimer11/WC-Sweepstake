"""Bring additions to the house menu (menu.json and stock-defaults.json) into a party that already exists.

It adds, and never renames or relinks anything the host already has, so a menu the host has edited stays as
they left it. The host chooses which new drinks to take. When the house menu replaces a drink (the generic
Prosecco became the named one on the wine list), the host is offered the old one to take off, and nothing
goes unless they tick it.
"""

from party.models import PartyEvent
from party.stock import ingredients_for, recipes_for, starter_stock

MAX_DRINKS = 150
MAX_INGREDIENTS = 150


def _ingredient_map(event: PartyEvent) -> tuple[dict[str, str], list[dict]]:
    """Map each house ingredient to the party's own ingredient ID, listing the ones the party lacks."""
    stock, _ = starter_stock()
    have = ingredients_for(event)
    by_id = {item["id"] for item in have}
    by_label = {item["label"].casefold(): item["id"] for item in have}
    mapping, missing = {}, []
    for key, label in stock["ingredients"].items():
        if key in by_id:
            mapping[key] = key
        elif label.casefold() in by_label:
            mapping[key] = by_label[label.casefold()]
        else:
            mapping[key] = key
            missing.append({"id": key, "label": label, "available": True})
    return mapping, missing


def _linked_group(drink_id: str, group: dict, mapping: dict[str, str]) -> dict:
    stock, _ = starter_stock()
    links = stock["choices"].get(drink_id, {}).get(group["id"], {})
    return {"required": False, **group, "choices": [
        {"available": True, **choice, "stockIds": [mapping[key] for key in links.get(choice["id"], [])]}
        for choice in group["choices"]
    ]}


def _new_groups(recipe: dict, original: dict) -> list[dict]:
    ids = {group["id"] for group in recipe.get("groups", [])}
    labels = {group["label"].casefold() for group in recipe.get("groups", [])}
    return [group for group in original.get("groups", [])
            if group["id"] not in ids and group["label"].casefold() not in labels]


def _rename(recipe: dict, original: dict, mapping: dict[str, str], renamed: dict | None) -> None:
    """Move a drink to its new house name, only if the host never changed the old one."""
    if not renamed or recipe.get("name") != renamed["from"]:
        return
    recipe["name"] = original["name"]
    if recipe.get("description") == renamed.get("description"):
        recipe["description"] = original.get("description", "")
    # The base no longer needs this stock: the new choice carries it, so one running out leaves the other.
    gone = {mapping.get(key, key) for key in renamed.get("unlink", [])}
    recipe["stockIds"] = [item for item in recipe.get("stockIds", []) if item not in gone]


def starter_updates(event: PartyEvent) -> dict:
    """What the house menu has that this party doesn't yet."""
    _, originals = starter_stock()
    _, missing = _ingredient_map(event)
    recipes = {drink["id"]: drink for drink in recipes_for(event)}
    drinks = [{"id": key, "name": drink["name"], "category": drink["category"], "description": drink.get("description", "")}
              for key, drink in originals.items() if key not in recipes]
    options: dict[str, list[str]] = {}
    for key, recipe in recipes.items():
        if key in originals:
            for group in _new_groups(recipe, originals[key]):
                options.setdefault(group["label"], []).append(recipe["name"])
    stock, _ = starter_stock()
    retired = stock.get("retired", {})
    return {
        "ingredients": [item["label"] for item in missing],
        "drinks": drinks,
        "options": [{"label": label, "drinks": names} for label, names in options.items()],
        "remove": [{"id": key, "name": recipe["name"], "reason": retired[key]}
                   for key, recipe in recipes.items() if key in retired],
    }


def apply_starter_updates(event: PartyEvent, drink_ids: list[str], options: bool, remove: list[str] | None = None) -> None:
    """Add the house ingredients, the chosen new drinks and (optionally) new option groups, and take off the
    replaced drinks the host ticked. Call after initialize_stock."""
    stock, originals = starter_stock()
    retired = set(stock.get("retired", {})) & set(remove or [])
    mapping, missing = _ingredient_map(event)
    if len(event.ingredients or []) + len(missing) > MAX_INGREDIENTS:
        raise ValueError("The stock list is full.")
    recipes = [dict(drink) for drink in recipes_for(event) if drink["id"] not in retired]
    present = {drink["id"] for drink in recipes}
    if options:
        for recipe in recipes:
            original = originals.get(recipe["id"])
            if original:
                added = _new_groups(recipe, original)
                if added and len(recipe.get("groups", [])) + len(added) <= 8:
                    linked = [_linked_group(recipe["id"], group, mapping) for group in added]
                    # A required choice (such as the mixer) reads best first.
                    recipe["groups"] = [*(g for g in linked if g.get("required")), *recipe.get("groups", []),
                                        *(g for g in linked if not g.get("required"))]
                    _rename(recipe, original, mapping, stock.get("renamed", {}).get(recipe["id"]))
    for key in [key for key in originals if key in set(drink_ids) and key not in present]:
        original = originals[key]
        drink = {
            "available": True, **original,
            "stockIds": [mapping[item] for item in stock["drinks"].get(key, [])],
            "groups": [_linked_group(key, group, mapping) for group in original.get("groups", [])],
        }
        # Sit the new drink after the last drink in its section, or at the end.
        position = max((index for index, row in enumerate(recipes) if row.get("category") == drink["category"]), default=len(recipes) - 1)
        recipes.insert(position + 1, drink)
    if len(recipes) > MAX_DRINKS:
        raise ValueError("The menu is full.")
    event.ingredients = [*(event.ingredients or []), *missing]
    event.menu = recipes
