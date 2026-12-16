"""Thank yous: order a drink made with someone's bottle, then thank them on their phone and on the TV."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Request
from pydantic import StringConstraints
from sqlalchemy import func, select, update

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit
from party.bring import add_moment, event_bottles, stamp
from party.models import PartyBottle, PartyEvent, PartyOrder, PartyThanks
from party.orders import lock_event
from party.schema import Label, Payload

router = APIRouter(prefix="/api")

Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
GONE = ("cancelled", "rejected")


class ThanksIn(Payload):
    bottle: str
    name: Label
    message: Message


def who_to_thank(order: PartyOrder, bottles: list[PartyBottle], sender: str) -> list[dict]:
    """The other guests whose bottles went into this order, one entry per person."""
    used = {stock_id for line in order.items for stock_id in line.get("stockIds", [])}
    people: dict[str, dict] = {}
    for bottle in sorted(bottles, key=stamp):
        if bottle.ingredient_id in used and bottle.guest != sender and bottle.guest not in people:
            people[bottle.guest] = {"bottle": bottle.id, "name": bottle.name, "brand": bottle.brand, "guest": bottle.guest}
    return list(people.values())


async def guest_thanks(db, event: PartyEvent, guest: str | None, orders: list[PartyOrder]) -> tuple[dict[str, list], dict]:
    """Per order, who the guest can thank; and the thank yous the guest has been sent."""
    if not guest:
        return {}, {"received": [], "unseen": 0}
    bottles = await event_bottles(db, event.id)
    sent = {(row.order_id, row.recipient): row.message for row in await db.scalars(
        select(PartyThanks).where(PartyThanks.event_id == event.id, PartyThanks.sender == guest))}
    per_order = {}
    for order in orders:
        if order.state in GONE or not bottles:
            continue
        people = who_to_thank(order, bottles, guest)
        if people:
            per_order[order.id] = [{"bottle": row["bottle"], "name": row["name"], "brand": row["brand"],
                                    "sent": sent.get((order.id, row["guest"]))} for row in people]
    received = list(await db.scalars(select(PartyThanks).where(
        PartyThanks.event_id == event.id, PartyThanks.recipient == guest).order_by(PartyThanks.id.desc()).limit(20)))
    return per_order, {
        "received": [{"id": row.id, "from": row.sender_name, "drink": row.drink, "message": row.message,
                      "seen": row.seen, "created": row.created} for row in received],
        "unseen": sum(not row.seen for row in received),
    }


@router.post("/guest/{public_id}/orders/{order_id}/thanks", status_code=201)
async def send_thanks(public_id: str, order_id: str, body: ThanksIn, request: Request):
    check_browser_write(request)
    limit(request, "party-thanks", 30)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        event = await lock_event(db, event.id)
        order = await db.get(PartyOrder, order_id)
        if order is None or order.event_id != event.id or order.guest != guest.guest_key or order.state in GONE:
            raise HTTPException(404, "That order is not yours to thank for.")
        bottle = await db.get(PartyBottle, body.bottle)
        people = who_to_thank(order, await event_bottles(db, event.id), guest.guest_key)
        person = next((row for row in people if bottle is not None and row["guest"] == bottle.guest), None)
        if person is None:
            raise HTTPException(404, "Nobody's bottle went into that order.")
        if await db.scalar(select(func.count()).select_from(PartyThanks).where(
                PartyThanks.order_id == order.id, PartyThanks.sender == guest.guest_key,
                PartyThanks.recipient == person["guest"])):
            raise HTTPException(409, f"You have already thanked {person['name']} for this one.")
        drink = next((line["name"] for line in order.items if bottle.ingredient_id in line.get("stockIds", [])),
                     order.items[0]["name"])
        db.add(PartyThanks(event_id=event.id, order_id=order.id, sender=guest.guest_key, sender_name=body.name,
                           recipient=person["guest"], recipient_name=person["name"], drink=drink[:80],
                           message=body.message))
        add_moment(db, event.id, "thanks", f"{body.name} says thanks to {person['name']}",
                   f"“{body.message}” · {drink}")
        return {"sent": True, "name": person["name"]}


@router.post("/guest/{public_id}/thanks/seen")
async def thanks_seen(public_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        await db.execute(update(PartyThanks).where(PartyThanks.event_id == event.id,
                                                   PartyThanks.recipient == guest.guest_key).values(seen=True))
        return {"ok": True}


async def top_bringers(db, event_id: str) -> list[dict]:
    bottles = await event_bottles(db, event_id)
    thanks = list(await db.scalars(select(PartyThanks).where(PartyThanks.event_id == event_id)))
    people: dict[str, dict] = {}
    for bottle in bottles:
        row = people.setdefault(bottle.guest, {"name": bottle.name, "items": [], "thanks": 0})
        row["items"].append(bottle.brand)
    for item in thanks:
        if item.recipient in people:
            people[item.recipient]["thanks"] += 1
    ranked = sorted(people.values(), key=lambda row: (-row["thanks"], -len(row["items"]), row["name"]))
    return [{"name": row["name"], "items": list(dict.fromkeys(row["items"]))[:6], "count": len(row["items"]),
             "thanks": row["thanks"]} for row in ranked[:10]]
