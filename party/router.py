from __future__ import annotations

import os
import secrets
from datetime import timedelta
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy import delete, func, select, update

from db import AsyncSessionLocal
from party.access import (
    COOKIE, check_browser_write, cookie_path, digest, get_event, get_session, issue_session, limit, public_origin, utc,
    verify_host,
)
from party.models import PartyEvent, PartyMusic, PartyNotice, PartyOrder, PartyOrderAction, PartyPairing, PartyProfile, PartySession, PartySong, utcnow
from party.orders import (
    ACTIVE, add_notice, affected_items, change_order, create_order, edit_order, lock_event, order_view, ordering_state,
)
from party.social import google_client_id, router as social_router
from party.stats import menu_with_alcohols, order_stats
from party.stock import effective_menu, ingredients_for, initialize_stock, recipe_revision, recipes_for, unavailable_stock
from party.music import can_request, music_enabled, router as music_router
from party.polls import clear_poll, poll_view, router as poll_router
from party.glance import router as glance_router
from party.library_api import router as library_router
from party.bring import bring_view, credit, recent_moments, router as bring_router
from party.thanks import guest_thanks, router as thanks_router, top_bringers
from party.coup_api import guest_table, router as coup_router, table_summary
from party.mafia_api import guest_table as mafia_guest_table, router as mafia_router, table_summary as mafia_table_summary
from party.quiz import bank_summary, quiz_view, router as quiz_router
from party.screen import router as screen_router, screen_view, start_snow
from party.schema import (
    BulkDrinkAvailability, DisplaySettings, EventState, IngredientCreate, LastOrdersChange, Login, MenuUpdate,
    NoticeDelivery, OrderAction, OrderEdit,
    OrderRequest, PairCode, SettingsUpdate, SnowRequest, StarterApply, StockUpdate,
)
from party.starter import apply_starter_updates, starter_updates

ROOT = Path(__file__).resolve().parents[1] / "static" / "party"


def require_enabled() -> None:
    if os.environ.get("PARTY_ENABLED") != "1":
        raise HTTPException(404, "Party not found.")


router = APIRouter(prefix="/christmas", dependencies=[Depends(require_enabled)])
legacy_router = APIRouter(prefix="/party", dependencies=[Depends(require_enabled)], include_in_schema=False)
api = APIRouter(prefix="/api")


def shell(name):
    page = ROOT / name
    if not page.is_file():
        raise HTTPException(503, "The party display is being prepared.")
    return FileResponse(page, media_type="text/html", headers={"Cache-Control": "no-store"})


@router.get("")
@router.get("/")
async def christmas_home():
    return shell("display.html")


@router.get("/e/{public_id}")
@router.get("/host/{event_id}")
async def party_page():
    return shell("index.html")


@router.get("/sw.js")
@router.get("/display/sw.js")
async def display_worker():
    return FileResponse(ROOT / "sw.js", media_type="text/javascript", headers={"Cache-Control": "no-cache"})


@router.get("/display/{event_id}")
async def party_display():
    return shell("display.html")


@router.get("/manifest.webmanifest")
async def display_manifest():
    return FileResponse(
        ROOT / "manifest.webmanifest", media_type="application/manifest+json",
        headers={"Cache-Control": "no-cache"},
    )


@router.get("/offline-display")
async def offline_display():
    return FileResponse(ROOT / "display.html", media_type="text/html", headers={"Cache-Control": "no-cache"})


@router.get("/assets/{asset:path}")
async def party_asset(asset: str):
    base = ROOT.resolve()
    file = (base / asset).resolve()
    if not file.is_relative_to(base) or not asset.startswith(("bundles/", "photos/", "icons/", "config.json")) or not file.is_file():
        raise HTTPException(404, "Asset not found.")
    cache = "public, max-age=31536000, immutable" if asset.startswith("bundles/") else "public, max-age=3600"
    return FileResponse(file, headers={"Cache-Control": cache})


def ordering_snapshot(event: PartyEvent) -> dict:
    now = utcnow()
    return {
        "state": ordering_state(event, now),
        "lastOrdersUntil": utc(event.last_orders_until) if event.last_orders_until else None,
        "serverNow": now,
    }


def guest_url(request: Request, event: PartyEvent) -> str:
    return f"{public_origin(request)}/christmas/e/{event.public_id}"


def notice_view(notice: PartyNotice) -> dict:
    return {
        "id": notice.id, "number": notice.order_number, "kind": notice.kind, "created": notice.created,
        "delivered": notice.delivered_at is not None, "acknowledged": notice.acknowledged,
    }


async def active_notices(db, event_id):
    return list(await db.scalars(select(PartyNotice).where(
        PartyNotice.event_id == event_id, PartyNotice.acknowledged.is_(False)
    ).order_by(PartyNotice.id.desc()).limit(100)))


async def dismiss_notice(db, notice: PartyNotice) -> None:
    # Clear what was displayed, without hiding a newer change that arrived
    # between the last TV snapshot and the dismissal.
    await db.execute(update(PartyNotice).where(
        PartyNotice.event_id == notice.event_id,
        PartyNotice.order_id == notice.order_id,
        PartyNotice.id <= notice.id,
    ).values(acknowledged=True))


@api.post("/guest/{public_id}/join")
async def guest_join(public_id: str, request: Request, response: Response):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest", required=False)
        if guest:
            guest.last_seen = utcnow()
            return {"joined": True}
        if event.state == "closed":
            return {"joined": False}
        limit(request, "join", 80)
        session = issue_session(db, request, response, event, "guest")
        session.last_seen = utcnow()
    return {"joined": True}


@api.get("/guest/{public_id}")
async def guest_view(public_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest", required=False)
        if guest:
            guest.last_seen = utcnow()
        orders = list(await db.scalars(select(PartyOrder).where(
            PartyOrder.event_id == event.id, PartyOrder.guest == guest.guest_key
        ).order_by(PartyOrder.number.desc()).limit(30))) if guest else []
        settings = DisplaySettings.model_validate(event.settings)
        profile = (await db.execute(select(PartyProfile.id, PartyProfile.name).where(
            PartyProfile.id == guest.profile_id
        ))).one_or_none() if guest and guest.profile_id else None
        to_thank, thanks = await guest_thanks(db, event, guest.guest_key if guest else None, orders)
        payload = {
            "name": event.name, **ordering_snapshot(event), "menuVersion": event.menu_version,
            "menu": credit(effective_menu(recipes_for(event), unavailable_stock(event)), ingredients_for(event)),
            "orders": [{**order_view(order), "thanks": to_thank.get(order.id, [])} for order in orders],
            "thanks": thanks,
            "maxPerOrder": settings.maxPerOrder, "joined": guest is not None, "music": music_enabled(),
            "orderScope": digest(f"order-draft:{event.id}:{guest.guest_key}") if guest else None,
            "signIn": bool(google_client_id()) and event.state != "closed",
            "profile": {"id": profile.id, "name": profile.name} if profile else None,
            "screen": screen_view(event),
            "poll": await poll_view(db, event, guest.vote_key if guest else None),
            "quiz": await quiz_view(db, event, voter=guest.vote_key if guest else None),
            "snowRequests": {"enabled": settings.guestSnow.enabled and event.state != "closed",
                             "cooldown": settings.guestSnow.cooldown},
            "coup": await guest_table(db, event, guest),
            "mafia": await mafia_guest_table(db, event, guest),
            "bring": await bring_view(db, event, guest.guest_key if guest else None),
        }
        await db.commit()
        return payload


@api.post("/guest/{public_id}/snow")
async def guest_snow(public_id: str, body: SnowRequest, request: Request):
    check_browser_write(request)
    limit(request, "snow", 12)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        await get_session(db, request, event, "guest")
        if event.state == "closed":
            raise HTTPException(409, "The party has ended.")
        settings = DisplaySettings.model_validate(event.settings)
        if not settings.guestSnow.enabled:
            raise HTTPException(409, "The host has switched this off for now.")
        return {"snow": start_snow(event, body.label, settings.guestSnow.cooldown, utcnow()),
                "cooldown": settings.guestSnow.cooldown}


@api.post("/guest/{public_id}/orders", status_code=201)
async def guest_order(public_id: str, draft: OrderRequest, request: Request):
    check_browser_write(request)
    limit(request, "order", 150)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        order = await create_order(db, event, guest.guest_key, draft)
        return order_view(order)


@api.patch("/guest/{public_id}/orders/{order_id}")
async def guest_edit(public_id: str, order_id: str, draft: OrderEdit, request: Request):
    check_browser_write(request)
    limit(request, "order", 150)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        order = await edit_order(db, event, order_id, guest.guest_key, draft)
        return order_view(order)


@api.post("/guest/{public_id}/orders/{order_id}/cancel")
async def guest_cancel(public_id: str, order_id: str, change: OrderAction, request: Request):
    check_browser_write(request)
    limit(request, "order", 150)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        order = await change_order(db, event, order_id, change, guest.guest_key)
        return order_view(order)


@api.post("/host/{event_id}/login")
async def host_login(event_id: str, credentials: Login, request: Request, response: Response):
    check_browser_write(request)
    verify_host(request, credentials.secret)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        prior = await get_session(db, request, event, "host", required=False)
        if prior:
            await db.delete(prior)
        issue_session(db, request, response, event, "host")
    return {"signedIn": True}


@api.post("/host/{event_id}/logout")
async def host_logout(event_id: str, request: Request, response: Response):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        host = await get_session(db, request, event, "host", required=False)
        if host:
            await db.delete(host)
    response.delete_cookie(COOKIE["host"], path=cookie_path(request))
    return {"signedIn": False}


@api.get("/host/{event_id}")
async def host_view(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        active = list(await db.scalars(select(PartyOrder).where(
            PartyOrder.event_id == event_id, PartyOrder.state.in_(ACTIVE)
        ).order_by(PartyOrder.number)))
        history = list(await db.scalars(select(PartyOrder).where(
            PartyOrder.event_id == event_id, PartyOrder.state.not_in(ACTIVE)
        ).order_by(PartyOrder.number.desc()).limit(24)))
        displays = list(await db.scalars(select(PartySession).where(
            PartySession.event_id == event_id, PartySession.role == "display", PartySession.expires > utcnow()
        )))
        notices = await active_notices(db, event_id)
        stock = stock_snapshot(event)
        unavailable = unavailable_stock(event)
        waiting_songs = 0
        if music_enabled():
            waiting_songs = int(await db.scalar(select(func.count()).select_from(PartySong).where(
                PartySong.event_id == event_id, PartySong.state.in_(("pending", "uncertain")),
            )) or 0)
        return {
            "name": event.name, **ordering_snapshot(event), "guestUrl": guest_url(request, event), "screen": screen_view(event),
            "messagesEnabled": event.messages_enabled, "poll": await poll_view(db, event),
            "quiz": await quiz_view(db, event, host=True),
            "quizBank": bank_summary(event),
            **stock, "settings": event.settings,
            "settingsVersion": event.settings_version, "openUntil": utc(event.open_until) if event.open_until else None,
            "orders": [{**order_view(order), "affected": affected_items(order, stock["menu"], unavailable)} for order in [*active, *history]],
            "notices": [notice_view(notice) for notice in notices], "music": music_enabled(),
            "musicWaiting": waiting_songs,
            "displayOnline": any(d.last_seen and utc(d.last_seen) > utcnow() - timedelta(seconds=45) for d in displays),
        }


@api.get("/host/{event_id}/stats")
async def host_stats(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        orders = await db.scalars(select(PartyOrder).where(
            PartyOrder.event_id == event_id
        ).order_by(PartyOrder.number))
        return {**order_stats(orders), "bringers": await top_bringers(db, event_id)}


@api.get("/host/{event_id}/orders/{order_id}/actions")
async def action_history(event_id: str, order_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        order = await db.get(PartyOrder, order_id)
        if not order or order.event_id != event_id:
            raise HTTPException(404, "Order not found.")
        actions = await db.scalars(select(PartyOrderAction).where(
            PartyOrderAction.order_id == order_id
        ).order_by(PartyOrderAction.id))
        return [{"actor": a.actor, "state": a.state, "reason": a.reason, "created": a.created} for a in actions]


@api.post("/host/{event_id}/orders", status_code=201)
async def host_order(event_id: str, draft: OrderRequest, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        order = await create_order(db, event, "host", draft, actor="host")
        return order_view(order)


@api.post("/host/{event_id}/orders/{order_id}/actions")
async def host_action(event_id: str, order_id: str, change: OrderAction, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        order = await change_order(db, event, order_id, change)
        return order_view(order)


def stock_snapshot(event: PartyEvent) -> dict:
    recipes = recipes_for(event)
    return {
        "recipeMenu": menu_with_alcohols(recipes),
        "menu": menu_with_alcohols(effective_menu(recipes, unavailable_stock(event))),
        "ingredients": ingredients_for(event),
        "recipeRevision": recipe_revision(event),
        "menuVersion": event.menu_version,
    }


async def stock_event(db, event_id: str, request: Request) -> PartyEvent:
    check_browser_write(request)
    event = await get_event(db, event_id)
    await get_session(db, request, event, "host")
    event = await lock_event(db, event_id)
    initialize_stock(event)
    return event


@api.put("/host/{event_id}/menu")
async def host_menu(event_id: str, change: MenuUpdate, request: Request):
    return await publish_recipes(event_id, change, request, preserve_stock=False)


@api.put("/host/{event_id}/recipes")
async def host_recipes(event_id: str, change: MenuUpdate, request: Request):
    return await publish_recipes(event_id, change, request, preserve_stock=True)


async def publish_recipes(event_id: str, change: MenuUpdate, request: Request, *, preserve_stock: bool):
    async with AsyncSessionLocal.begin() as db:
        event = await stock_event(db, event_id, request)
        expected = recipe_revision(event) if preserve_stock else event.menu_version
        if expected != change.revision:
            raise HTTPException(409, "The menu changed in another tab. Refresh your draft before saving.")
        known = {item["id"] for item in ingredients_for(event)}
        previous = {drink["id"]: drink for drink in recipes_for(event)}
        recipes = []
        for drink in change.drinks:
            recipe = drink.model_dump()
            original = previous.get(drink.id)
            if original and preserve_stock:
                recipe["available"] = original["available"]
            if original and "stockIds" not in drink.model_fields_set:
                recipe["stockIds"] = original.get("stockIds", [])
            previous_choices = {(group["id"], choice["id"]): choice for group in (original or {}).get("groups", [])
                                for choice in group["choices"]}
            for group, group_dump in zip(drink.groups, recipe["groups"]):
                for choice, choice_dump in zip(group.choices, group_dump["choices"]):
                    previous_choice = previous_choices.get((group.id, choice.id))
                    if previous_choice and "stockIds" not in choice.model_fields_set:
                        choice_dump["stockIds"] = previous_choice.get("stockIds", [])
                    if not known.issuperset(choice_dump["stockIds"]):
                        raise HTTPException(422, "Link an ingredient from the stock list.")
            if not known.issuperset(recipe["stockIds"]):
                raise HTTPException(422, "Link an ingredient from the stock list.")
            recipes.append(recipe)
        event.menu = recipes
        event.recipe_revision = recipe_revision(event) + 1
        event.menu_version += 1
        return stock_snapshot(event)


@api.get("/host/{event_id}/menu/house-updates")
async def house_updates(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        return {**starter_updates(event), "revision": recipe_revision(event)}


@api.post("/host/{event_id}/menu/house-updates")
async def apply_house_updates(event_id: str, change: StarterApply, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await stock_event(db, event_id, request)
        if recipe_revision(event) != change.revision:
            raise HTTPException(409, "The menu changed in another tab. Refresh before adding the new drinks.")
        try:
            apply_starter_updates(event, change.drinks, change.options, change.remove)
        except ValueError as error:
            raise HTTPException(409, str(error)) from error
        event.recipe_revision = recipe_revision(event) + 1
        event.menu_version += 1
        return stock_snapshot(event)


@api.post("/host/{event_id}/stock/ingredients", status_code=201)
async def add_ingredient(event_id: str, body: IngredientCreate, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await stock_event(db, event_id, request)
        items = ingredients_for(event)
        if any(item["label"].casefold() == body.label.casefold() for item in items):
            raise HTTPException(409, "That ingredient is already in the stock list.")
        if len(items) >= 150:
            raise HTTPException(409, "The stock list is full.")
        event.ingredients = [*items, {"id": uuid4().hex, "label": body.label, "available": True}]
        return stock_snapshot(event)


@api.put("/host/{event_id}/stock/{kind}/{item_id}")
async def change_stock(event_id: str, kind: Literal["ingredients", "drinks"], item_id: str,
                       change: StockUpdate, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await stock_event(db, event_id, request)
        items = ingredients_for(event) if kind == "ingredients" else recipes_for(event)
        item = next((row for row in items if row["id"] == item_id), None)
        if item is None:
            raise HTTPException(404, "This item is no longer on the list.")
        if item["available"] == change.available:
            return stock_snapshot(event)
        if item["available"] != change.expected:
            raise HTTPException(409, "Stock changed in another tab. Check the latest status.")
        updated = [{**row, "available": change.available} if row["id"] == item_id else row for row in items]
        if kind == "ingredients":
            event.ingredients = updated
        else:
            event.menu = updated
        event.menu_version += 1
        return stock_snapshot(event)


@api.post("/host/{event_id}/stock/drinks/availability")
async def bulk_drink_availability(event_id: str, change: BulkDrinkAvailability, request: Request):
    """Clear or restore drinks for tonight without editing recipes."""
    async with AsyncSessionLocal.begin() as db:
        event = await stock_event(db, event_id, request)
        recipes = recipes_for(event)
        wanted = set(change.ids) if change.ids is not None else None
        if wanted is not None:
            known = {drink["id"] for drink in recipes}
            missing = wanted - known
            if missing:
                raise HTTPException(404, "A drink on that list is no longer on the menu.")
        touched = False
        updated = []
        for drink in recipes:
            if (wanted is None or drink["id"] in wanted) and drink.get("available") != change.available:
                updated.append({**drink, "available": change.available})
                touched = True
            else:
                updated.append(drink)
        if touched:
            event.menu = updated
            event.menu_version += 1
        return stock_snapshot(event)


@api.put("/host/{event_id}/settings")
async def host_settings(event_id: str, change: SettingsUpdate, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        if event.settings_version != change.revision:
            raise HTTPException(409, "The TV settings changed in another tab. Refresh before saving.")
        event.settings = change.settings.model_dump()
        event.settings_version += 1
        return {"settingsVersion": event.settings_version}


@api.put("/host/{event_id}/state")
async def host_state(event_id: str, change: EventState, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        if event.state == "closed" and change.state != "closed":
            raise HTTPException(409, "This party has ended.")
        event.state = change.state
        event.last_orders_until = None
        if event.state == "closed":
            event.open_until = None
            event.screen = None
            await clear_poll(db, event)
        return {"state": event.state}


@api.put("/host/{event_id}/last-orders")
async def host_last_orders(event_id: str, change: LastOrdersChange, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        now = utcnow()
        if ordering_state(event, now) != "open":
            raise HTTPException(409, "Open drink orders before calling last orders.")
        deadline = utc(event.last_orders_until) if event.last_orders_until else None
        if change.action == "start":
            if deadline is not None:
                raise HTTPException(409, "Last orders are already running.")
            event.last_orders_until = now + timedelta(minutes=5)
        else:
            if deadline is None or deadline != change.expectedUntil:
                raise HTTPException(409, "Last orders changed. Check the latest countdown and try again.")
            if change.action == "extend":
                event.last_orders_until = deadline + timedelta(minutes=5)
            else:
                event.last_orders_until = None
                if change.action == "close":
                    event.state = "paused"
        return ordering_snapshot(event)


@api.post("/host/{event_id}/open-menu")
async def host_open_menu(event_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        event.open_until = utcnow() + timedelta(minutes=2.5)
        return {"openUntil": event.open_until}


@api.post("/host/{event_id}/pair-code")
async def host_pair(event_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event_id)
        await db.execute(delete(PartyPairing).where(PartyPairing.event_id == event_id))
        code = "".join(secrets.choice("23456789ABCDEFGHJKLMNPQRSTUVWXYZ") for _ in range(10))
        db.add(PartyPairing(event_id=event_id, digest=digest(code), expires=utcnow() + timedelta(minutes=5)))
        return {"code": f"{code[:5]} {code[5:]}"}


@api.post("/host/{event_id}/unpair")
async def host_unpair(event_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event_id)
        await db.execute(delete(PartyPairing).where(PartyPairing.event_id == event_id))
        await db.execute(delete(PartySession).where(PartySession.event_id == event_id, PartySession.role == "display"))
    return {"paired": False}


@api.post("/host/{event_id}/notices/acknowledge-all")
async def host_notices_clear(event_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event_id)
        await db.execute(update(PartyNotice).where(
            PartyNotice.event_id == event_id, PartyNotice.acknowledged.is_(False),
        ).values(acknowledged=True))
    return {"cleared": True}


@api.post("/host/{event_id}/notices/{notice_id}/{action}")
async def host_notice(event_id: str, notice_id: int, action: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event_id)
        notice = await db.get(PartyNotice, notice_id)
        if notice is None or notice.event_id != event_id or action not in ("acknowledge", "repeat"):
            raise HTTPException(404, "Alert not found.")
        await dismiss_notice(db, notice)
        if action == "repeat":
            order = await db.get(PartyOrder, notice.order_id)
            if order and order.state in ACTIVE:
                add_notice(db, order, notice.kind)
    return {"saved": True}


@api.post("/display/{event_id}/pair")
async def display_pair(event_id: str, pair: PairCode, request: Request, response: Response):
    check_browser_write(request)
    limit(request, "pair", 18)
    async with AsyncSessionLocal.begin() as db:
        event = await lock_event(db, event_id)
        code_hash = digest("".join(pair.code.split()).upper())
        removed = await db.execute(delete(PartyPairing).where(
            PartyPairing.digest == code_hash, PartyPairing.event_id == event_id, PartyPairing.expires > utcnow()
        ))
        if not removed.rowcount:
            raise HTTPException(401, "That pairing code is invalid or expired.")
        issue_session(db, request, response, event, "display")
    return {"paired": True}


@api.post("/display/{event_id}/heartbeat")
async def display_heartbeat(event_id: str, delivery: NoticeDelivery, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        display = await get_session(db, request, event, "display")
        display.last_seen = utcnow()
        if delivery.ids:
            await db.execute(update(PartyNotice).where(
                PartyNotice.event_id == event_id, PartyNotice.id.in_(delivery.ids), PartyNotice.delivered_at.is_(None)
            ).values(delivered_at=utcnow()))
    return {"connected": True}


@api.post("/display/{event_id}/notices/{notice_id}/dismiss")
async def display_dismiss(event_id: str, notice_id: int, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "display")
        notice = await db.get(PartyNotice, notice_id)
        if notice is None or notice.event_id != event_id:
            raise HTTPException(404, "Alert not found.")
        await dismiss_notice(db, notice)
    return {"saved": True}


@api.get("/display/{event_id}")
async def display_view(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "display")
        notices = await active_notices(db, event_id)
        orders = {}
        if notices:
            results = await db.scalars(select(PartyOrder).where(
                PartyOrder.event_id == event_id, PartyOrder.id.in_({notice.order_id for notice in notices})
            ))
            orders = {order.id: order for order in results}
        display_notices = []
        for notice in reversed(notices):
            order = orders.get(notice.order_id)
            if order is None:
                continue
            display_notices.append({
                **notice_view(notice), "label": order.label,
                "items": [{key: item[key] for key in ("name", "quantity", "selected")} for item in order.items],
            })
        return {
            **ordering_snapshot(event), "settings": event.settings, "screen": screen_view(event),
            "openUntil": utc(event.open_until) if event.open_until else None,
            "guestUrl": guest_url(request, event),
            "menu": credit(effective_menu(recipes_for(event), unavailable_stock(event)), ingredients_for(event)),
            "menuVersion": event.menu_version, "notices": display_notices, "poll": await poll_view(db, event),
            "quiz": await quiz_view(db, event),
            "musicRequestsOpen": music_enabled() and can_request(event, await db.get(PartyMusic, event_id)),
            "coup": await table_summary(db, event),
            "mafia": await mafia_table_summary(db, event),
            "moments": await recent_moments(db, event_id),
        }


router.include_router(api)
router.include_router(music_router)
router.include_router(screen_router)
router.include_router(social_router)
router.include_router(poll_router)
router.include_router(quiz_router)
router.include_router(coup_router)
router.include_router(mafia_router)
router.include_router(glance_router)
router.include_router(library_router)
router.include_router(bring_router)
router.include_router(thanks_router)
legacy_router.include_router(api)
legacy_router.add_api_route("/assets/{asset:path}", party_asset, methods=["GET"])
legacy_router.add_api_route("/display/sw.js", display_worker, methods=["GET"])
legacy_router.add_api_route("/offline-display", offline_display, methods=["GET"])


@legacy_router.get("")
@legacy_router.get("/{path:path}")
async def legacy_page(request: Request, path: str = ""):
    target = f"/christmas/{path}"
    if request.url.query:
        target += "?" + request.url.query
    response = RedirectResponse(target)
    # These cookies are already bound to this origin. Copy them to the
    # new path so bookmarked receipts and paired TVs still work.
    for name in COOKIE.values():
        token = request.cookies.get(name, "")
        if 20 < len(token) < 100:
            response.set_cookie(
                name, token, path="/christmas/", httponly=True, samesite="strict",
                secure=urlsplit(public_origin(request)).scheme == "https",
            )
    return response
