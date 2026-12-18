from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from party.access import utc
from party.models import PartyEvent, PartyNotice, PartyOrder, PartyOrderAction, utcnow
from party.schema import DisplaySettings, OrderAction, OrderDraft, OrderEdit, OrderRequest
from party.stats import drink_alcohols
from party.counts import check_counts, settle_counts
from party.stock import effective_menu, recipes_for, unavailable_stock

ACTIVE = ("new", "accepted", "making", "ready", "needs_change")
# A ready drink is made and only waiting to be collected, so it does not hold up the guest's next order or
# count towards the bar being busy, even if the host forgets to mark it served.
BLOCKING = ("new", "accepted", "making", "needs_change")
HOST_TRANSITIONS = {
    "new": {"accepted", "rejected", "cancelled", "needs_change"},
    "accepted": {"making", "cancelled", "needs_change"},
    "making": {"ready", "cancelled"},
    "ready": {"served", "cancelled"},
    "needs_change": {"cancelled", "rejected"},
}


async def lock_event(db: AsyncSession, event_id: str) -> PartyEvent:
    # A write acquires the same event lock in PostgreSQL and SQLite before
    # availability, idempotency and active order limits are read.
    await db.execute(update(PartyEvent).where(PartyEvent.id == event_id).values(
        next_order=PartyEvent.next_order
    ))
    event = await db.get(PartyEvent, event_id, populate_existing=True)
    if event is None:
        raise HTTPException(404, "Party not found.")
    return event


def ordering_state(event: PartyEvent, now: datetime) -> str:
    if event.state == "open" and event.last_orders_until and utc(event.last_orders_until) <= now:
        return "paused"
    return event.state


def current_items(event: PartyEvent, draft: OrderDraft) -> list[dict]:
    # An older menuVersion is fine: marking a stock item sold out changes the version for everyone, and each
    # drink and option below is checked against the menu as it is now.
    settings = DisplaySettings.model_validate(event.settings)
    if sum(line.quantity for line in draft.items) > settings.maxPerOrder:
        raise HTTPException(422, f"Choose up to {settings.maxPerOrder} drinks per order.")

    drinks = {drink["id"]: drink for drink in effective_menu(recipes_for(event), unavailable_stock(event))}
    items = []
    for line in draft.items:
        drink = drinks.get(line.drink)
        if not drink or not drink["available"]:
            raise HTTPException(409, "A drink in this order is unavailable. Review your choices.")
        groups = {group["id"]: group for group in drink["groups"]}
        if line.choices.keys() - groups.keys():
            raise HTTPException(409, f"Review the options for {drink['name']}.")
        chosen = []
        stock_ids = set(drink.get("stockIds", []))
        for group in groups.values():
            option_id = line.choices.get(group["id"])
            if option_id is None and not group["required"]:
                continue
            option = next((o for o in group["choices"] if o["id"] == option_id and o["available"]), None)
            if option is None:
                raise HTTPException(422, f"Choose an available {group['label'].lower()} for {drink['name']}.")
            chosen.append(option["label"])
            stock_ids.update(option.get("stockIds", []))
        items.append({
            **line.model_dump(),
            "name": drink["name"],
            "description": drink["description"],
            "selected": chosen,
            "stockIds": sorted(stock_ids),
            "alcohols": drink_alcohols(drink, id_field="id"),
        })
    return items


def log_action(db: AsyncSession, order: PartyOrder, actor: str) -> None:
    db.add(PartyOrderAction(order_id=order.id, actor=actor, state=order.state, reason=order.reason))


def add_notice(db: AsyncSession, order: PartyOrder, kind: str) -> None:
    db.add(PartyNotice(event_id=order.event_id, order_id=order.id, order_number=order.number, kind=kind))


def snapshot(order: PartyOrder, menu_version: int) -> dict:
    return {"revision": order.revision, "menuVersion": menu_version,
            "label": order.label, "note": order.note, "items": order.items}


async def create_order(db: AsyncSession, event: PartyEvent, guest: str, draft: OrderRequest,
                       actor: str = "guest") -> PartyOrder:
    key = str(draft.key)
    body = json.dumps(draft.model_dump(mode="json", exclude={"key", "menuVersion"}), sort_keys=True)
    payload_hash = hashlib.sha256(body.encode()).hexdigest()
    existing = await db.scalar(select(PartyOrder).where(
        PartyOrder.event_id == event.id, PartyOrder.guest == guest, PartyOrder.idempotency_key == key
    ))
    if existing is not None:
        if existing.payload_hash != payload_hash:
            raise HTTPException(409, "This submission already belongs to a different order.")
        return existing

    state = ordering_state(event, utcnow())
    if state == "closed" or (state != "open" and actor == "guest"):
        detail = "Last orders have ended." if state == "paused" and event.last_orders_until else "Orders are closed right now."
        raise HTTPException(409, detail)
    items = current_items(event, draft)
    settings = DisplaySettings.model_validate(event.settings)
    active = select(func.count()).select_from(PartyOrder).where(
        PartyOrder.event_id == event.id, PartyOrder.state.in_(BLOCKING)
    )
    if actor == "guest" and await db.scalar(active.where(PartyOrder.guest == guest)) >= settings.maxPerGuest:
        raise HTTPException(409, "You already have a drink on the way. Check it under Your orders — you can order again once it’s served.")
    if await db.scalar(active) >= settings.maxActiveOrders:
        raise HTTPException(409, "The bar is busy. Try again in a few minutes.")
    await check_counts(db, event, items)

    order = PartyOrder(
        id=str(uuid.uuid4()), event_id=event.id, guest=guest, number=event.next_order,
        idempotency_key=key, payload_hash=payload_hash, label=draft.label, note=draft.note,
        items=items, state="new", revision=1, reason="", snapshots=[],
    )
    order.snapshots = [snapshot(order, event.menu_version)]
    event.next_order += 1
    db.add(order)
    await db.flush()
    log_action(db, order, actor)
    add_notice(db, order, "new")
    await settle_counts(db, event)
    return order


async def load_order(db: AsyncSession, event: PartyEvent, order_id: str, revision: int,
                     guest: str | None = None) -> PartyOrder:
    order = await db.get(PartyOrder, order_id)
    if not order or order.event_id != event.id or (guest is not None and order.guest != guest):
        raise HTTPException(404, "Order not found.")
    if order.revision != revision:
        raise HTTPException(409, "This order has changed. Check its latest status and try again.")
    return order


async def edit_order(db: AsyncSession, event: PartyEvent, order_id: str, guest: str,
                     draft: OrderEdit) -> PartyOrder:
    order = await load_order(db, event, order_id, draft.revision, guest)
    if order.state not in ("new", "needs_change") or event.state == "closed":
        raise HTTPException(409, "This order can no longer be edited. Ask the host for help.")
    items = current_items(event, draft)
    await check_counts(db, event, items, skip_order=order.id)
    order.items = items
    order.label = draft.label
    order.note = draft.note
    order.revision += 1
    order.state = "new"
    order.reason = ""
    order.snapshots = [*order.snapshots, snapshot(order, event.menu_version)]
    log_action(db, order, "guest")
    add_notice(db, order, "changed")
    await settle_counts(db, event)
    return order


async def change_order(db: AsyncSession, event: PartyEvent, order_id: str, change: OrderAction,
                       guest: str | None = None) -> PartyOrder:
    order = await load_order(db, event, order_id, change.revision, guest)
    allowed = HOST_TRANSITIONS.get(order.state, set())
    if guest is not None:
        allowed = {"cancelled"} if order.state in ("new", "needs_change") else set()
    if change.action not in allowed:
        raise HTTPException(409, "That action is unavailable for this order.")
    if guest is None and change.action in ("needs_change", "rejected", "cancelled") and not change.reason:
        raise HTTPException(422, "Give the guest a short reason.")
    order.revision += 1
    order.state = change.action
    order.reason = change.reason
    log_action(db, order, "host" if guest is None else "guest")
    if order.state == "ready":
        add_notice(db, order, "ready")
    if order.state in ("cancelled", "rejected"):
        await settle_counts(db, event)
    return order


def affected_items(order: PartyOrder, menu: list[dict], unavailable: set[str]) -> list[str]:
    if order.state not in ACTIVE:
        return []
    drinks = {drink["id"]: drink for drink in menu}
    affected = []
    for line in order.items:
        drink = drinks.get(line["drink"])
        if not drink or not drink["available"] or not unavailable.isdisjoint(line.get("stockIds", [])):
            affected.append(line["name"])
            continue
        available = {
            (group["id"], choice["id"])
            for group in drink["groups"] for choice in group["choices"] if choice["available"]
        }
        if any(choice not in available for choice in line["choices"].items()):
            affected.append(line["name"])
    return affected


def order_view(order: PartyOrder) -> dict:
    return {
        **{k: getattr(order, k) for k in ("id", "number", "label", "note", "state", "revision", "reason", "created")},
        "items": [{k: value for k, value in item.items() if k != "stockIds"} for item in order.items],
    }
