"""Host endpoints for the drink library: what the house can make, adding it to the menu, and naming stock types."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import Field

from db import AsyncSessionLocal
from party.access import get_event, get_session, limit
from party.library import by_id, library_view, menu_drink, on_menu
from party.library_types import LABEL
from party.schema import Key, Payload
from party.stock import ingredients_for, recipe_revision, recipes_for

router = APIRouter(prefix="/api")

MAX_DRINKS = 150


class LibraryAdd(Payload):
    revision: int = Field(ge=1)
    ids: list[Key] = Field(min_length=1, max_length=60)


class StockType(Payload):
    type: Key | None = None


def _main():
    from party import router as main  # the main router imports this module

    return main


@router.get("/host/{event_id}/library")
async def host_library(event_id: str, request: Request, q: str = Query(default="", max_length=60)):
    limit(request, "party-library", 120)
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        return {**library_view(ingredients_for(event), recipes_for(event), q.strip()),
                "revision": recipe_revision(event)}


@router.post("/host/{event_id}/library/add")
async def library_add(event_id: str, change: LibraryAdd, request: Request):
    main = _main()
    async with AsyncSessionLocal.begin() as db:
        event = await main.stock_event(db, event_id, request)
        if recipe_revision(event) != change.revision:
            raise HTTPException(409, "The menu changed in another tab. Refresh and try again.")
        menu, ingredients = recipes_for(event), ingredients_for(event)
        taken = {drink["id"] for drink in menu}
        added = []
        for drink_id in dict.fromkeys(change.ids):
            recipe = by_id().get(drink_id)
            if recipe is None:
                raise HTTPException(404, "That drink is not in the library.")
            if on_menu(recipe, [*menu, *added]):
                continue
            drink = menu_drink(recipe, ingredients, taken)
            if drink is None:
                raise HTTPException(409, f"{recipe.name} needs something that is not in stock.")
            taken.add(drink["id"])
            added.append(drink)
        if len(menu) + len(added) > MAX_DRINKS:
            raise HTTPException(409, f"The menu holds {MAX_DRINKS} drinks. Remove some before adding more.")
        if added:
            event.menu = [*menu, *added]
            event.recipe_revision = recipe_revision(event) + 1
            event.menu_version += 1
        return {**main.stock_snapshot(event), "added": [drink["name"] for drink in added]}


@router.put("/host/{event_id}/stock/ingredients/{item_id}/type")
async def stock_type(event_id: str, item_id: str, change: StockType, request: Request):
    if change.type is not None and change.type not in LABEL:
        raise HTTPException(422, "Pick a type from the list.")
    main = _main()
    async with AsyncSessionLocal.begin() as db:
        event = await main.stock_event(db, event_id, request)
        items = ingredients_for(event)
        if not any(item["id"] == item_id for item in items):
            raise HTTPException(404, "This item is no longer on the list.")
        event.ingredients = [{**item, "type": change.type or ""} if item["id"] == item_id else item for item in items]
        return main.stock_snapshot(event)
