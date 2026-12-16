"""A read-only glance at the bar for the host's phone widget.

It needs no sign-in, so it holds nothing personal: no guest names, notes or
links, only order numbers, drinks, how long each has waited, and whether the
game table is open. Nothing here can change the party.
"""

from __future__ import annotations

from datetime import timezone

from fastapi import APIRouter, Request
from sqlalchemy import select

from db import AsyncSessionLocal
from party.access import get_event, limit
from party.models import PartyCoup, PartyOrder, utcnow
from party.orders import ACTIVE, ordering_state

router = APIRouter(prefix="/api/glance")


def _when(value):
    return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).isoformat()


@router.get("/{event_id}")
async def glance(event_id: str, request: Request):
    limit(request, "glance", 240)
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        orders = (await db.scalars(select(PartyOrder).where(
            PartyOrder.event_id == event.id, PartyOrder.state.in_(ACTIVE)).order_by(PartyOrder.created))).all()
        table = await db.get(PartyCoup, event.id)
        now = utcnow()
        counts = {state: sum(1 for o in orders if o.state == state) for state in ACTIVE}
        return {
            "party": event.state,
            "ordering": ordering_state(event, now),
            "counts": {"waiting": counts["new"], "making": counts["accepted"] + counts["making"],
                       "ready": counts["ready"], "changes": counts["needs_change"]},
            "orders": [{
                "number": o.number, "state": o.state, "at": _when(o.created),
                "drinks": [{"name": item.get("name", "Drink"), "quantity": item.get("quantity", 1)} for item in o.items],
            } for o in orders[:12]],
            "game": None if table is None or table.game.get("phase") == "closed" else {
                "phase": table.game.get("phase"), "players": len(table.game.get("players", []))},
            "now": _when(now),
        }
