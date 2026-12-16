"""Count down brought beer and cider as people order it, and stop orders once it has all gone."""

from __future__ import annotations

from collections import Counter

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from party.models import PartyEvent, PartyOrder

GONE = ("cancelled", "rejected")


def counted(event: PartyEvent) -> dict[str, dict]:
    return {item["id"]: item for item in event.ingredients or [] if item.get("count")}


async def used_counts(db: AsyncSession, event: PartyEvent, skip_order: str | None = None) -> Counter:
    tracked = counted(event)
    used: Counter = Counter()
    if not tracked:
        return used
    orders = await db.scalars(select(PartyOrder).where(PartyOrder.event_id == event.id, PartyOrder.state.not_in(GONE)))
    for order in orders:
        if order.id == skip_order:
            continue
        for line in order.items:
            for stock_id in set(line.get("stockIds", [])) & tracked.keys():
                used[stock_id] += line.get("quantity", 1)
    return used


async def check_counts(db: AsyncSession, event: PartyEvent, items: list[dict], skip_order: str | None = None) -> None:
    """Refuse an order that wants more of a counted bottle than is left."""
    tracked = counted(event)
    wanted: Counter = Counter()
    for line in items:
        for stock_id in set(line.get("stockIds", [])) & tracked.keys():
            wanted[stock_id] += line.get("quantity", 1)
    if not wanted:
        return
    used = await used_counts(db, event, skip_order)
    for stock_id, want in wanted.items():
        item = tracked[stock_id]
        left = max(item["count"] - used[stock_id], 0)
        if want > left:
            detail = f"{item['label']} has all gone." if not left else f"Only {left} {item['label']} left."
            raise HTTPException(409, detail)


async def settle_counts(db: AsyncSession, event: PartyEvent) -> None:
    """Write how many of each counted bottle are left, and take it off the menu at zero."""
    tracked = counted(event)
    if not tracked:
        return
    used = await used_counts(db, event)
    changed = False
    updated = []
    for item in event.ingredients:
        if item["id"] in tracked:
            left = max(item["count"] - used[item["id"]], 0)
            if item.get("left") != left:
                was = item.get("left")
                item = {**item, "left": left}
                if left == 0:
                    item["available"] = False
                elif was == 0 and not item.get("finished"):
                    item["available"] = True
                changed = True
        updated.append(item)
    if changed:
        event.ingredients = updated
        event.menu_version += 1
