"""Host controls for live overlays on the shared display."""

from datetime import datetime, timedelta
from math import ceil
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, StringConstraints

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, utc
from party.models import PartyEvent, utcnow
from party.orders import lock_event
from party.schema import Payload, Short

router = APIRouter(prefix="/api/host/{event_id}/screen")


class RulesCard(Payload):
    title: Short
    illustration: Literal["poker", "coup", "deduction", "shithead", "switch", "rummy"] | None = None
    lines: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=220)]] = Field(
        min_length=1, max_length=10,
    )


class RulesUpdate(Payload):
    card: RulesCard | None


class ToastCard(Payload):
    name: Short
    line: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""


class ToastUpdate(Payload):
    toast: ToastCard | None


class TimerStart(Payload):
    label: Short
    seconds: int = Field(ge=5, le=10_800)


def new_timer(label: str, seconds: int, now: datetime) -> dict:
    return {"label": label, "seconds": seconds, "remaining": seconds, "endsAt": (now + timedelta(seconds=seconds)).isoformat()}


SNOW_SECONDS = 20


def screen_view(event: PartyEvent) -> dict:
    state = event.screen or {}
    view = {"rules": state.get("rules"), "timer": state.get("timer")}
    if state.get("toast"):
        view["toast"] = state["toast"]
    if state.get("snow"):
        view["snow"] = state["snow"]
    return view


def start_snow(event: PartyEvent, label: str, cooldown: int, now: datetime) -> dict:
    """Record a guest's snow burst for the TV, unless the last one is still cooling down."""
    state = screen_view(event)
    last = state.get("snow")
    if last:
        ready = utc(datetime.fromisoformat(last["at"])) + timedelta(seconds=cooldown)
        if ready > now:
            wait = ceil((ready - now).total_seconds())
            raise HTTPException(409, f"It’s already snowing. Try again in {wait} seconds.")
    snow = {
        "id": int((last or {}).get("id", 0)) + 1, "label": label, "at": now.isoformat(),
        "until": (now + timedelta(seconds=SNOW_SECONDS)).isoformat(),
    }
    event.screen = {**state, "snow": snow}
    return snow


async def screen_event(db, request: Request, event_id: str):
    check_browser_write(request)
    event = await get_event(db, event_id)
    await get_session(db, request, event, "host")
    event = await lock_event(db, event_id)
    if event.state == "closed":
        raise HTTPException(409, "This party has ended.")
    return event


@router.put("/rules")
async def set_rules(event_id: str, body: RulesUpdate, request: Request):
    async with AsyncSessionLocal.begin() as db:
        from party.quiz import clear_quiz

        event = await screen_event(db, request, event_id)
        if body.card is not None:
            await clear_quiz(db, event)
            event.screen = {**screen_view(event), "rules": body.card.model_dump(exclude_none=True), "toast": None}
            if event.game_poll:
                event.game_poll = {**event.game_poll, "onScreen": False}
        else:
            event.screen = {**screen_view(event), "rules": None}
        return event.screen


@router.put("/toast")
async def set_toast(event_id: str, body: ToastUpdate, request: Request):
    async with AsyncSessionLocal.begin() as db:
        from party.quiz import clear_quiz

        event = await screen_event(db, request, event_id)
        if body.toast is not None:
            await clear_quiz(db, event)
            event.screen = {
                **screen_view(event),
                "toast": body.toast.model_dump(),
                "rules": None,
            }
        else:
            event.screen = {**screen_view(event), "toast": None}
        return event.screen


@router.put("/timer")
async def start_timer(event_id: str, body: TimerStart, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        timer = new_timer(body.label, body.seconds, utcnow())
        event.screen = {**screen_view(event), "timer": timer}
        return event.screen


@router.post("/timer/{action}")
async def change_timer(event_id: str, action: Literal["pause", "resume", "restart", "clear"], request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        state = screen_view(event)
        timer = state["timer"]
        now = utcnow()
        if action == "clear":
            timer = None
        elif timer is None:
            raise HTTPException(409, "Start a timer first.")
        elif action == "pause" and timer["endsAt"]:
            remaining = max(0, ceil((utc(datetime.fromisoformat(timer["endsAt"])) - now).total_seconds()))
            timer = {**timer, "remaining": remaining, "endsAt": None}
        elif action == "resume" and not timer["endsAt"] and timer["remaining"] > 0:
            timer = {**timer, "endsAt": (now + timedelta(seconds=timer["remaining"])).isoformat()}
        elif action == "restart":
            timer = {**timer, "remaining": timer["seconds"], "endsAt": (now + timedelta(seconds=timer["seconds"])).isoformat()}
        event.screen = {**state, "timer": timer}
        return event.screen
