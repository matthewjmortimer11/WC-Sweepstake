from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from functools import lru_cache
import json
from math import ceil
from pathlib import Path
from typing import Iterable

from party.models import PartyOrder

EXCLUDED = {"rejected", "cancelled"}
INTERVAL = 15 * 60


@lru_cache(maxsize=1)
def starter_alcohols() -> dict[str, list[str]]:
    seed = json.loads(Path(__file__).with_name("menu.json").read_text())
    return {drink["id"]: drink.get("alcohols", []) for drink in seed["drinks"]}


def drink_alcohols(drink: dict, *, id_field: str = "drink") -> list[str]:
    return drink.get("alcohols", starter_alcohols().get(drink.get(id_field), []))


def menu_with_alcohols(menu: list[dict]) -> list[dict]:
    return [{**drink, "alcohols": drink_alcohols(drink, id_field="id")} for drink in menu]


def epoch(value: datetime) -> int:
    return int(value.replace(tzinfo=timezone.utc).timestamp() if value.tzinfo is None else value.timestamp())


def timeline_for(orders: list[PartyOrder]) -> dict:
    if not orders:
        return {"minutes": 15, "points": []}
    stamps = [epoch(order.created) for order in orders]
    interval = INTERVAL * max(1, ceil((max(stamps) - min(stamps) + 1) / (INTERVAL * 24)))
    start = min(stamps) // interval * interval
    end = max(stamps) // interval * interval
    points = {
        step: {"at": datetime.fromtimestamp(step, timezone.utc).isoformat(), "orders": 0, "drinks": 0}
        for step in range(start, end + interval, interval)
    }
    for stamp, order in zip(stamps, orders):
        point = points[stamp // interval * interval]
        point["orders"] += 1
        if order.state not in EXCLUDED:
            point["drinks"] += sum(item["quantity"] for item in order.items)
    return {"minutes": interval // 60, "points": list(points.values())}


def order_stats(orders: Iterable[PartyOrder]) -> dict:
    orders = list(orders)
    drinks: Counter[str] = Counter()
    alcohols: Counter[str] = Counter()
    names: dict[str, str] = {}
    alcohol_names: dict[str, str] = {}
    people: dict[tuple[str, str], dict] = {}
    total = served = 0
    for order in orders:
        # A phone can be shared. Keep its distinct guest labels separated,
        # and avoid combining two browsers merely because their names match.
        key = (order.guest, order.label.casefold())
        person = people.setdefault(key, {"label": order.label, "orders": [], "drinks": 0})
        person["label"] = order.label
        items = [{"name": item["name"], "quantity": item["quantity"]} for item in order.items]
        person["orders"].append({"number": order.number, "state": order.state, "items": items})
        if order.state in EXCLUDED:
            continue

        for item in order.items:
            quantity = item["quantity"]
            drink_id = item["drink"]
            names[drink_id] = item["name"]
            drinks[drink_id] += quantity
            total += quantity
            person["drinks"] += quantity
            if order.state == "served":
                served += quantity
            for key, alcohol in {label.casefold(): label for label in drink_alcohols(item)}.items():
                alcohol_names.setdefault(key, alcohol)
                alcohols[key] += quantity

    return {
        "orders": len(orders), "drinks": total, "served": served,
        "declined": sum(order.state == "rejected" for order in orders),
        "cancelled": sum(order.state == "cancelled" for order in orders),
        "byDrink": [{"label": names[key], "count": count} for key, count in drinks.most_common()],
        "byAlcohol": [{"label": alcohol_names[label], "count": count} for label, count in sorted(alcohols.items(), key=lambda item: (-item[1], item[0]))],
        "guests": sorted(people.values(), key=lambda entry: (-entry["drinks"], entry["label"].casefold())),
        "timeline": timeline_for(orders),
    }
