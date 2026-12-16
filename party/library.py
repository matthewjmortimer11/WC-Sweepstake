"""Match the drink library against what is in the house, and turn a library drink into a menu drink."""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache

from party.library_data import RECIPES
from party.library_types import GROUP, LABEL, PANTRY, ancestors, guess_type

# Library sections fold into the menu's own categories, so adding drinks never splinters the guest menu.
MENU_CATEGORY = {
    "Classic cocktails": "Cocktails & long drinks",
    "Sours": "Cocktails & long drinks",
    "Martinis": "Cocktails & long drinks",
    "Tiki and tropical": "Cocktails & long drinks",
    "Creamy and dessert": "Cocktails & long drinks",
    "Highballs": "Simple mixes",
    "Spritzes and fizz": "Wine & fizz",
    "Wine and punches": "Wine & fizz",
    "Hot drinks": "Coffee & chocolate",
    "Shots": "Shots",
    "Beer and cider": "Beer & cider",
    "Alcohol free": "Alcohol free",
}
SECTIONS = list(MENU_CATEGORY)
BOOZY_GROUPS = {"Spirits", "Liqueurs", "Wine and beer"}


@dataclass(frozen=True)
class Need:
    options: tuple[str, ...]
    optional: bool

    @property
    def label(self) -> str:
        names = [LABEL.get(option, option.replace("-", " ").capitalize()) for option in self.options]
        return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " or " + names[-1].lower()

    @property
    def pantry(self) -> bool:
        return any(option in PANTRY for option in self.options)


@dataclass(frozen=True)
class Recipe:
    id: str
    name: str
    section: str
    needs: tuple[Need, ...]
    method: str


def slug(text: str) -> str:
    text = text.casefold().replace("ä", "a").replace("é", "e").replace("ç", "c").replace("&", "and")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:48].strip("-")


@lru_cache(maxsize=1)
def recipes() -> tuple[Recipe, ...]:
    rows = []
    for line in RECIPES.strip().splitlines():
        if not line.strip():
            continue
        name, section, needs, method = (part.strip() for part in line.split("|"))
        parsed = tuple(
            Need(tuple(part.strip().lstrip("?").split("/")), part.strip().startswith("?"))
            for part in needs.split(",") if part.strip()
        )
        rows.append(Recipe(slug(name), name, section, parsed, method))
    return tuple(rows)


@lru_cache(maxsize=1)
def by_id() -> dict[str, Recipe]:
    return {recipe.id: recipe for recipe in recipes()}


def stock_type(item: dict) -> str | None:
    """The library type a stock item counts as. A host's choice wins; "" means it is not a drink ingredient."""
    if "type" in item:
        return item["type"] or None
    return guess_type(item["label"])


def stock_by_type(ingredients: list[dict]) -> dict[str, list[dict]]:
    """Available stock grouped by every type it can stand in for (a spiced rum is also a rum)."""
    found: dict[str, list[dict]] = {}
    for item in ingredients:
        if not item.get("available", True):
            continue
        kind = stock_type(item)
        for type_id in ancestors(kind) if kind else []:
            found.setdefault(type_id, []).append(item)
    return found


def matches(need: Need, stock: dict[str, list[dict]]) -> list[dict]:
    seen, items = set(), []
    for option in need.options:
        for item in stock.get(option, []):
            if item["id"] not in seen:
                seen.add(item["id"])
                items.append(item)
    return items


def assess(recipe: Recipe, stock: dict[str, list[dict]]) -> tuple[list[dict], list[str]]:
    """Each need with the stock that covers it, and the labels of required needs nobody has."""
    rows, missing = [], []
    for need in recipe.needs:
        have = [] if need.pantry else matches(need, stock)
        ok = need.pantry or bool(have)
        if not ok and not need.optional:
            missing.append(need.label)
        rows.append({"label": need.label, "optional": need.optional, "pantry": need.pantry,
                     "have": [item["label"] for item in have], "ok": ok})
    return rows, missing


def on_menu(recipe: Recipe, menu: list[dict]) -> bool:
    name = recipe.name.casefold()
    return any(drink["id"] == recipe.id or drink["name"].casefold() == name for drink in menu)


def view(recipe: Recipe, stock: dict[str, list[dict]], menu: list[dict]) -> dict:
    rows, missing = assess(recipe, stock)
    return {
        "id": recipe.id, "name": recipe.name, "section": recipe.section, "method": recipe.method,
        "needs": rows, "missing": missing, "onMenu": on_menu(recipe, menu),
        "status": "ready" if not missing else "short" if len(missing) == 1 else "far",
    }


def search(query: str) -> list[Recipe]:
    words = query.casefold().split()
    if not words:
        return []

    def text(recipe: Recipe) -> str:
        return " ".join([recipe.name, recipe.section, *(need.label for need in recipe.needs)]).casefold()

    return [recipe for recipe in recipes() if all(word in text(recipe) for word in words)]


def library_view(ingredients: list[dict], menu: list[dict], query: str = "") -> dict:
    stock = stock_by_type(ingredients)
    rows = [view(recipe, stock, menu) for recipe in recipes()]
    ready = [row for row in rows if row["status"] == "ready"]
    short = [row for row in rows if row["status"] == "short"]
    found = [view(recipe, stock, menu) for recipe in search(query)[:60]] if query else []
    return {
        "total": len(rows),
        "ready": ready,
        "short": sorted(short, key=lambda row: row["missing"][0])[:200],
        "shortCount": len(short),
        "results": found,
        "sections": SECTIONS,
        "stock": [{"id": item["id"], "label": item["label"], "type": stock_type(item) or "",
                   "set": "type" in item} for item in ingredients],
        "types": [{"id": type_id, "label": LABEL[type_id], "group": GROUP[type_id]} for type_id in LABEL],
    }


def opened_by(item: dict, ingredients: list[dict], menu: list[dict]) -> list[Recipe]:
    """Library drinks this stock item makes possible: ready with it, and not ready without it."""
    others = [row for row in ingredients if row["id"] != item["id"]]
    before, after = stock_by_type(others), stock_by_type([*others, {**item, "available": True}])
    return [recipe for recipe in recipes()
            if not on_menu(recipe, menu) and not assess(recipe, after)[1] and assess(recipe, before)[1]]


def _word(label: str) -> str:
    """Stock names read naturally mid-sentence: "cloudy apple juice", but "Honey Jack" and "Baileys" keep their capitals."""
    parts = label.split()
    if len(parts) > 1 and all(part[:1].islower() for part in parts[1:]) and parts[0].isalpha():
        return label[:1].lower() + label[1:]
    if len(parts) == 1 and guess_type(label) and label.casefold() in GENERIC:
        return label.lower()
    return label


GENERIC = {name.casefold() for name in LABEL.values()} | {"vodka", "gin", "rum", "tequila", "whisky", "whiskey", "brandy",
                                                         "lemonade", "tonic", "limes", "lemons", "oranges", "prosecco", "cola"}


def _join(words: list[str]) -> str:
    words = [word for word in words if word]
    if len(words) < 2:
        return "".join(words)
    return ", ".join(words[:-1]) + " & " + words[-1]


def menu_drink(recipe: Recipe, ingredients: list[dict], taken: set[str]) -> dict | None:
    """The menu drink for a library recipe, linked to the stock it uses. None if something required is missing."""
    stock = stock_by_type(ingredients)
    if assess(recipe, stock)[1]:
        return None
    drink_id, count = recipe.id, 2
    while drink_id in taken:
        drink_id, count = f"{recipe.id[:44]}-{count}", count + 1
    links, groups, words, alcohols = [], [], [], []
    for need in recipe.needs:
        if need.pantry:
            continue
        have = matches(need, stock)
        if not have:
            continue  # an optional garnish nobody has
        boozy = any(GROUP.get(option) in BOOZY_GROUPS for option in need.options)
        if len(have) == 1 or need.optional:
            words.append(_word(have[0]["label"]) if not need.optional else need.label.lower())
            if not need.optional:
                links.append(have[0]["id"])
            if boozy and not need.optional:
                alcohols.append(have[0]["label"][:40])
        else:
            group_id = slug(need.options[0])[:40] or "pick"
            if any(group["id"] == group_id for group in groups):
                group_id = f"{group_id[:36]}-{len(groups)}"
            groups.append({
                "id": group_id, "label": need.label[:80], "required": True,
                "choices": [{"id": f"c{index}-{slug(item['label'])}"[:48].strip("-"), "label": item["label"][:80],
                             "available": True, "stockIds": [item["id"]]}
                            for index, item in enumerate(have[:16])],
            })
            words.append(need.label.lower())
            if boozy:
                alcohols.append(need.label[:40])
    description = _join(words)
    if words:
        description = description[0].upper() + description[1:]
    return {
        "id": drink_id,
        "name": recipe.name[:80],
        "category": MENU_CATEGORY.get(recipe.section, "Cocktails & long drinks"),
        "description": description[:200],
        "serve": "Shot" if recipe.section == "Shots" else "Hot" if recipe.section == "Hot drinks" else "",
        "available": True,
        "groups": groups[:8],
        "alcohols": list(dict.fromkeys(alcohols))[:8],
        "stockIds": list(dict.fromkeys(links))[:12],
    }
