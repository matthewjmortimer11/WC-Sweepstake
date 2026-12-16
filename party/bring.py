"""Bring a bottle: guests say what they brought, the bar stocks it, and the TV says thanks."""

from __future__ import annotations

from datetime import timedelta, timezone
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, StringConstraints
from sqlalchemy import delete, func, select

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit
from party.counts import settle_counts
from party.library import MENU_CATEGORY, opened_by, slug
from party.library_types import ancestors, guess_type
from party.models import PartyBottle, PartyEvent, PartyMoment, PartySession, utcnow
from party.orders import lock_event
from party.schema import Label, Payload
from party.stock import ingredients_for, initialize_stock, recipe_revision, recipes_for

router = APIRouter(prefix="/api")

Kind = Literal["beer", "cider", "wine", "fizz", "spirit", "mixer"]
Brand = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
BROUGHT = "Brought by guests"
POURED = {"beer", "cider", "wine", "fizz"}   # these go on the menu as drinks in their own right
COUNTED = {"beer", "cider"}                 # counted down per order
PER_GUEST = 8
MAX_STOCK = 150
MAX_DRINKS = 150
WORDS = {"beer": ("bottle", "bottles"), "cider": ("bottle", "bottles"), "wine": ("bottle", "bottles"),
         "fizz": ("bottle", "bottles"), "spirit": ("bottle", "bottles"), "mixer": ("bottle", "bottles")}


class BottleIn(Payload):
    name: Label
    kind: Kind
    brand: Brand
    quantity: int = Field(default=1, ge=1, le=48)
    colour: Literal["red", "white", "rose"] | None = None


class BottleChange(Payload):
    finished: bool


def kind_type(kind: str, brand: str, colour: str | None) -> str:
    """The library type for what a guest brought."""
    guess = guess_type(brand) or ""
    family = ancestors(guess) if guess else []
    if kind == "beer":
        return guess if "beer" in family else "lager"
    if kind == "cider":
        return "cider"
    if kind == "wine":
        if guess in ("red-wine", "white-wine", "rose-wine", "port", "sherry"):
            return guess
        return {"red": "red-wine", "white": "white-wine", "rose": "rose-wine"}.get(colour or "", "red-wine")
    if kind == "fizz":
        return guess if "sparkling-wine" in family else "sparkling-wine"
    return guess


def amount(kind: str, quantity: int, colour: str | None = None) -> str:
    one, many = WORDS[kind]
    if kind == "wine" and quantity == 1 and colour:
        return {"red": "a bottle of red", "white": "a bottle of white", "rose": "a bottle of rosé"}[colour]
    return f"a {one}" if quantity == 1 else f"{quantity} {many}"


def names(people: list[str]) -> str:
    people = list(dict.fromkeys(people))
    if len(people) <= 2:
        return " & ".join(people)
    if len(people) == 3:
        return f"{people[0]}, {people[1]} & {people[2]}"
    return f"{people[0]}, {people[1]} & {len(people) - 2} more"


def bottle_view(bottle: PartyBottle, mine: bool = False, left: int | None = None) -> dict:
    return {"id": bottle.id, "name": bottle.name, "kind": bottle.kind, "brand": bottle.brand,
            "quantity": bottle.quantity, "finished": bottle.finished, "mine": mine, "left": left,
            "created": bottle.created}


def stamp(bottle: PartyBottle):
    """Creation time without a zone, so fresh rows and stored rows sort together."""
    return bottle.created.replace(tzinfo=None) if bottle.created.tzinfo is None else \
        bottle.created.astimezone(timezone.utc).replace(tzinfo=None)


def add_moment(db, event_id: str, kind: str, title: str, detail: str = "") -> None:
    db.add(PartyMoment(event_id=event_id, kind=kind, title=title[:120], detail=detail[:160]))


async def event_bottles(db, event_id: str) -> list[PartyBottle]:
    return list(await db.scalars(select(PartyBottle).where(PartyBottle.event_id == event_id)
                                 .order_by(PartyBottle.created.desc())))


def refresh_brought(event: PartyEvent, bottles: list[PartyBottle]) -> None:
    """Keep each brought drink's "From ..." line and each brought stock item's count and state in step with the bottles."""
    by_ingredient: dict[str, list[PartyBottle]] = {}
    for bottle in sorted(bottles, key=stamp):
        by_ingredient.setdefault(bottle.ingredient_id, []).append(bottle)
    ingredients = []
    for item in ingredients_for(event):
        rows = by_ingredient.get(item["id"])
        if rows and item.get("brought"):
            item = {**item, "broughtBy": names([row.name for row in rows])}
            total = sum(row.quantity for row in rows if row.kind in COUNTED)
            if total:
                item["count"] = total
            else:
                item.pop("count", None)
                item.pop("left", None)
            finished = all(row.finished for row in rows)
            if finished != bool(item.get("finished")):
                item["finished"] = finished
                item["available"] = not finished and item.get("left", 1) != 0
        elif item.get("brought") and not rows:
            item = {**item, "available": False, "finished": True, "broughtBy": ""}
            item.pop("count", None)
        ingredients.append(item)
    event.ingredients = ingredients
    menu = []
    for drink in recipes_for(event):
        if drink["category"] == BROUGHT and len(drink.get("stockIds", [])) == 1:
            rows = by_ingredient.get(drink["stockIds"][0], [])
            if rows:
                drink = {**drink, "description": f"From {names([row.name for row in rows])}"[:200]}
        menu.append(drink)
    event.menu = menu


def poured_drink(ingredient: dict, kind: str, taken: set[str]) -> dict:
    drink_id, count = f"brought-{slug(ingredient['label'])}"[:48].strip("-"), 2
    while drink_id in taken:
        drink_id, count = f"brought-{slug(ingredient['label'])[:30]}-{count}", count + 1
    return {
        "id": drink_id, "name": ingredient["label"][:80], "category": BROUGHT, "description": "",
        "serve": "Bottle" if kind in COUNTED else "Glass", "available": True, "groups": [],
        "alcohols": [ingredient["label"][:40]], "stockIds": [ingredient["id"]],
    }


async def bring(db, event: PartyEvent, guest: str, body: BottleIn) -> tuple[PartyBottle, list[str]]:
    initialize_stock(event)
    mine = await db.scalar(select(func.count()).select_from(PartyBottle).where(
        PartyBottle.event_id == event.id, PartyBottle.guest == guest, PartyBottle.finished.is_(False)))
    if mine >= PER_GUEST:
        raise HTTPException(409, f"You can list up to {PER_GUEST} things at once. Mark something finished first.")
    if body.kind not in COUNTED and body.quantity > 12:
        raise HTTPException(422, "Up to 12 bottles at a time.")
    type_id = kind_type(body.kind, body.brand, body.colour)
    ingredients = ingredients_for(event)
    menu = recipes_for(event)
    existing = next((item for item in ingredients if item["label"].casefold() == body.brand.casefold()), None)
    already = existing is not None and existing.get("available", True)
    before = [item for item in ingredients if item is not existing]
    if existing is None:
        if len(ingredients) >= MAX_STOCK:
            raise HTTPException(409, "The bar's stock list is full. Ask the host.")
        existing = {"id": "b" + uuid4().hex[:15], "label": body.brand, "available": True, "brought": True,
                    "type": type_id}
        ingredients = [*ingredients, existing]
    else:
        restored = {**existing, "available": True, "finished": False}
        if "type" not in existing and type_id and not guess_type(existing["label"]):
            restored["type"] = type_id
        ingredients = [restored if item is existing else item for item in ingredients]
        existing = restored
    event.ingredients = ingredients
    if body.kind in POURED and len(menu) < MAX_DRINKS and not any(
        drink.get("stockIds") == [existing["id"]] or drink["name"].casefold() == existing["label"].casefold() for drink in menu
    ):
        event.menu = [*menu, poured_drink(existing, body.kind, {drink["id"] for drink in menu})]
    bottle = PartyBottle(id=uuid4().hex, event_id=event.id, guest=guest, name=body.name, kind=body.kind,
                         brand=body.brand, type=type_id, quantity=body.quantity, ingredient_id=existing["id"],
                         created=utcnow())
    db.add(bottle)
    await db.flush()
    refresh_brought(event, await event_bottles(db, event.id))
    await settle_counts(db, event)
    event.recipe_revision = recipe_revision(event) + 1
    event.menu_version += 1
    opened = [] if already else [recipe.name for recipe in opened_by(existing, before, recipes_for(event))]
    detail = amount(body.kind, body.quantity, body.colour)
    if opened:
        detail = f"Opens up {opened[0]}" + (f" and {len(opened) - 1} more" if len(opened) > 1 else "")
    add_moment(db, event.id, "brought", f"{body.name} brought {body.brand}", detail)
    return bottle, opened


async def bring_view(db, event: PartyEvent, guest: str | None) -> dict:
    bottles = await event_bottles(db, event.id)
    left = {item["id"]: item.get("left") for item in event.ingredients or [] if item.get("count")}
    return {
        "mine": [bottle_view(row, True, left.get(row.ingredient_id)) for row in bottles if guest and row.guest == guest],
        "all": [bottle_view(row, bool(guest) and row.guest == guest, left.get(row.ingredient_id)) for row in bottles[:60]],
        "max": PER_GUEST,
        "open": event.state != "closed",
    }


async def guest_bottle(db, request: Request, public_id: str, write: bool = True) -> tuple[PartyEvent, PartySession]:
    if write:
        check_browser_write(request)
    event = await get_event(db, public_id, public=True)
    guest = await get_session(db, request, event, "guest")
    event = await lock_event(db, event.id)
    if event.state == "closed":
        raise HTTPException(409, "The party has ended.")
    return event, guest


@router.post("/guest/{public_id}/bring", status_code=201)
async def guest_bring(public_id: str, body: BottleIn, request: Request):
    limit(request, "party-bring", 30)
    async with AsyncSessionLocal.begin() as db:
        event, guest = await guest_bottle(db, request, public_id)
        bottle, opened = await bring(db, event, guest.guest_key, body)
        return {**await bring_view(db, event, guest.guest_key), "added": bottle.id, "opened": opened[:12],
                "openedCount": len(opened)}


@router.post("/guest/{public_id}/bring/{bottle_id}")
async def guest_finish(public_id: str, bottle_id: str, change: BottleChange, request: Request):
    limit(request, "party-bring", 30)
    async with AsyncSessionLocal.begin() as db:
        event, guest = await guest_bottle(db, request, public_id)
        bottle = await db.get(PartyBottle, bottle_id)
        if bottle is None or bottle.event_id != event.id or bottle.guest != guest.guest_key:
            raise HTTPException(404, "That is no longer on your list.")
        if bottle.finished != change.finished:
            bottle.finished = change.finished
            await db.flush()
            initialize_stock(event)
            refresh_brought(event, await event_bottles(db, event.id))
            await settle_counts(db, event)
            event.menu_version += 1
        return await bring_view(db, event, guest.guest_key)


@router.get("/host/{event_id}/bring")
async def host_bottles(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        return await host_bring_view(db, event)


async def host_bring_view(db, event: PartyEvent) -> dict:
    bottles = await event_bottles(db, event.id)
    menu = recipes_for(event)
    ingredients = ingredients_for(event)
    recent = utcnow() - timedelta(hours=3)
    fresh = []
    for bottle in bottles:
        created = bottle.created if bottle.created.tzinfo else bottle.created.replace(tzinfo=recent.tzinfo)
        item = next((row for row in ingredients if row["id"] == bottle.ingredient_id), None)
        if bottle.finished or created < recent or item is None or not item.get("available") or not item.get("brought"):
            continue
        opened = opened_by(item, [row for row in ingredients if row["id"] != item["id"]], menu)
        if opened:
            fresh.append({"bottle": bottle.id, "name": bottle.name, "brand": bottle.brand,
                          "drinks": [{"id": recipe.id, "name": recipe.name} for recipe in opened[:40]]})
        if len(fresh) >= 6:
            break
    left = {item["id"]: item.get("left") for item in ingredients if item.get("count")}
    return {"bottles": [bottle_view(row, False, left.get(row.ingredient_id)) for row in bottles], "fresh": fresh}


@router.delete("/host/{event_id}/bring/{bottle_id}")
async def host_remove_bottle(event_id: str, bottle_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        initialize_stock(event)
        removed = await db.execute(delete(PartyBottle).where(PartyBottle.id == bottle_id, PartyBottle.event_id == event_id))
        if not removed.rowcount:
            raise HTTPException(404, "That is no longer on the list.")
        refresh_brought(event, await event_bottles(db, event.id))
        await settle_counts(db, event)
        event.recipe_revision = recipe_revision(event) + 1
        event.menu_version += 1
        return await host_bring_view(db, event)


assert BROUGHT not in MENU_CATEGORY.values()


async def recent_moments(db, event_id: str) -> list[dict]:
    since = utcnow() - timedelta(minutes=10)
    rows = list(await db.scalars(select(PartyMoment).where(PartyMoment.event_id == event_id, PartyMoment.created >= since)
                                 .order_by(PartyMoment.id.desc()).limit(8)))
    return [{"id": row.id, "kind": row.kind, "title": row.title, "detail": row.detail} for row in reversed(rows)]


def credit(menu: list[dict], ingredients: list[dict]) -> list[dict]:
    """Add a "credit" line to drinks made with something a guest brought, for the guest menu and the TV."""
    brought = {item["id"]: item for item in ingredients
               if item.get("brought") and item.get("broughtBy") and item.get("available", True)}
    if not brought:
        return menu
    out = []
    for drink in menu:
        if drink["category"] != BROUGHT:
            own = [brought[stock_id] for stock_id in drink.get("stockIds", []) if stock_id in brought]
            options = [brought[stock_id] for group in drink["groups"] for choice in group["choices"]
                       for stock_id in choice.get("stockIds", []) if stock_id in brought and choice["available"]]
            if own:
                drink = {**drink, "credit": f"Made with {own[0]['broughtBy']}’s {own[0]['label']}"}
            elif options:
                drink = {**drink, "credit": f"Try it with {options[0]['broughtBy']}’s {options[0]['label']}"}
        out.append(drink)
    return out
