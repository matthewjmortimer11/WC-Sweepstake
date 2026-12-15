"""Naughty or Nice endpoints: guests play on their phones, the TV shows the table."""

from __future__ import annotations

import time
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field
from sqlalchemy.orm.attributes import flag_modified

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit
from party.coup import ACTIONS, ROLES, Coup, CoupError, copy_state, new_table
from party.models import PartyCoup, PartyEvent, PartySession
from party.orders import lock_event
from party.schema import Label, Payload
from party.screen import screen_event

router = APIRouter(prefix="/api")

Kind = Literal["income", "aid", "naughty", "tax", "steal", "coal", "swap"]
Role = Literal["santa", "elf", "krampus", "reindeer", "snowman"]
assert set(Kind.__args__) == set(ACTIONS) and set(Role.__args__) == set(ROLES)


class CoupJoin(Payload):
    name: Label


class CoupAct(Payload):
    step: int = Field(ge=0)
    kind: Kind
    target: int | None = Field(default=None, ge=0, le=5)


class CoupRespond(Payload):
    step: int = Field(ge=0)
    choice: Literal["pass", "challenge", "block"]
    role: Role | None = None


class CoupLose(Payload):
    step: int = Field(ge=0)
    slot: int = Field(ge=0, le=1)


class CoupSwap(Payload):
    step: int = Field(ge=0)
    keep: list[int] = Field(min_length=1, max_length=2)


class CoupSettings(Payload):
    respond: int = Field(default=12, ge=6, le=30)
    turn: Literal[0, 45, 60, 90, 120] = 90


class CoupSeat(Payload):
    seat: int = Field(ge=0, le=5)


def clock() -> float:
    return time.time()


def seat_for(game: Coup, guest: PartySession) -> int | None:
    for key in (guest.guest_key, guest.digest, guest.profile_id):
        if key:
            seat = game.seat_of(key)
            if seat is not None:
                return seat
    return None


async def load(db, event: PartyEvent) -> PartyCoup | None:
    return await db.get(PartyCoup, event.id, populate_existing=True)


def save(row: PartyCoup, game: Coup) -> None:
    row.game = game.s
    row.version += 1
    flag_modified(row, "game")


class Snapshot:
    """A detached copy of the table, read after any run out clock is applied."""

    def __init__(self, game: dict, version: int):
        self.game, self.version = game, version


async def settled(event_id: str) -> Snapshot | None:
    async with AsyncSessionLocal() as db:
        row = await db.get(PartyCoup, event_id)
        snapshot = Snapshot(copy_state(row.game), row.version) if row else None
    if snapshot is None:
        return None
    due = Coup(snapshot.game).deadline()
    if due is None or due > clock():
        return snapshot
    async with AsyncSessionLocal.begin() as db:
        await lock_event(db, event_id)
        row = await db.get(PartyCoup, event_id, populate_existing=True)
        if row is None:
            return None
        game = Coup(copy_state(row.game))
        if game.tick(clock()):
            save(row, game)
            await db.flush()
        return Snapshot(copy_state(row.game), row.version)


def table_view(row: PartyCoup | Snapshot | None) -> dict | None:
    if row is None or row.game["phase"] == "closed":
        return None
    return {**Coup(row.game).public(clock()), "version": row.version}


def unchanged(row: PartyCoup | Snapshot | None, since: int | None) -> bool:
    return row is not None and since is not None and since == row.version


def summary(row: PartyCoup | None, seat: int | None = None) -> dict | None:
    """A small flag for the main party views, so pages know to show the table."""
    if row is None or row.game["phase"] == "closed":
        return None
    game = row.game
    needs_you = False
    if seat is not None:
        mine = Coup(game).private(seat, clock())
        needs_you = bool(mine["act"] or mine["respond"]["pass"] or mine["lose"] or mine["swap"])
    return {"phase": game["phase"], "players": len(game["players"]), "seated": seat is not None,
            "needsYou": needs_you, "version": row.version}


async def table_summary(db, event: PartyEvent) -> dict | None:
    return summary(await load(db, event))


async def guest_table(db, event: PartyEvent, guest: PartySession | None) -> dict | None:
    row = await load(db, event)
    if row is None:
        return None
    seat = seat_for(Coup(row.game), guest) if guest else None
    return summary(row, seat)


# ── guests ──────────────────────────────────────────────────────────────────

@router.get("/guest/{public_id}/coup")
async def guest_coup(public_id: str, request: Request, since: int | None = None):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        event_id, closed = event.id, event.state == "closed"
    row = await settled(event_id)
    if unchanged(row, since):
        return {"version": row.version, "same": True, "serverNow": clock()}
    table = table_view(row)
    if table is None:
        return {"table": None, "me": None, "version": row.version if row else 0}
    game = Coup(row.game)
    seat = seat_for(game, guest)
    return {
        "table": table, "version": row.version, "serverNow": clock(),
        "me": game.private(seat, clock()) if seat is not None else None,
        "canJoin": game.s["phase"] == "lobby" and len(game.players) < 6 and not closed,
    }


async def guest_move(public_id: str, request: Request, move):
    check_browser_write(request)
    limit(request, "coup", 900)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        await lock_event(db, event.id)
        row = await load(db, event)
        if row is None or row.game["phase"] == "closed":
            raise HTTPException(409, "The table is closed.")
        game = Coup(copy_state(row.game))
        now = clock()
        game.tick(now)
        try:
            move(game, seat_for(game, guest), guest, now)
        except CoupError as error:
            raise HTTPException(409, str(error)) from error
        save(row, game)
        await db.flush()
        seat = seat_for(game, guest)
        return {"table": {**game.public(now), "version": row.version}, "version": row.version, "serverNow": now,
                "me": game.private(seat, now) if seat is not None else None}


def seated(seat: int | None) -> int:
    if seat is None:
        raise CoupError("You are not at the table.")
    return seat


def on_window(game: Coup, step: int) -> None:
    """Answers are matched to the open window, so others answering first is fine."""
    window = game.s["window"]
    if not window or window.get("id", game.s["step"]) != step:
        raise CoupError("Too late. The table has moved on.")


def on_step(game: Coup, step: int) -> None:
    if step != game.s["step"]:
        raise CoupError("Too late. The table has moved on.")


@router.post("/guest/{public_id}/coup/join")
async def join_table(public_id: str, body: CoupJoin, request: Request):
    def move(game, seat, guest, now):
        game.join(guest.guest_key if seat is None else game.players[seat]["key"], body.name)
    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/coup/leave")
async def leave_table(public_id: str, request: Request):
    def move(game, seat, guest, now):
        game.leave(game.players[seated(seat)]["key"])
    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/coup/act")
async def act(public_id: str, body: CoupAct, request: Request):
    def move(game, seat, guest, now):
        on_step(game, body.step)
        game.act(seated(seat), body.kind, body.target, now)
    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/coup/respond")
async def respond(public_id: str, body: CoupRespond, request: Request):
    def move(game, seat, guest, now):
        on_window(game, body.step)
        game.respond(seated(seat), body.choice, body.role, now)
    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/coup/lose")
async def lose(public_id: str, body: CoupLose, request: Request):
    def move(game, seat, guest, now):
        on_step(game, body.step)
        game.choose_loss(seated(seat), body.slot, now)
    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/coup/swap")
async def swap(public_id: str, body: CoupSwap, request: Request):
    def move(game, seat, guest, now):
        on_step(game, body.step)
        game.choose_swap(seated(seat), body.keep, now)
    return await guest_move(public_id, request, move)


# ── the TV ──────────────────────────────────────────────────────────────────

@router.get("/display/{event_id}/coup")
async def display_coup(event_id: str, request: Request, since: int | None = None):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "display")
    row = await settled(event_id)
    if unchanged(row, since):
        return {"version": row.version, "same": True, "serverNow": clock()}
    return {"table": table_view(row), "version": row.version if row else 0, "serverNow": clock()}


# ── the host ────────────────────────────────────────────────────────────────

@router.get("/host/{event_id}/coup")
async def host_coup(event_id: str, request: Request, since: int | None = None):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
    row = await settled(event_id)
    if unchanged(row, since):
        return {"version": row.version, "same": True, "serverNow": clock()}
    return {"table": table_view(row), "version": row.version if row else 0, "serverNow": clock(),
            "settings": (row.game["settings"] if row else CoupSettings().model_dump())}


async def host_move(event_id: str, request: Request, move, after_close: bool = False):
    async with AsyncSessionLocal.begin() as db:
        if after_close:
            # Ending or closing the table must still work once the party itself has ended.
            check_browser_write(request)
            event = await get_event(db, event_id)
            await get_session(db, request, event, "host")
            event = await lock_event(db, event_id)
        else:
            event = await screen_event(db, request, event_id)
        row = await load(db, event)
        now = clock()
        game = Coup(copy_state(row.game)) if row else None
        if game:
            game.tick(now)
        try:
            game = move(game, now)
        except CoupError as error:
            raise HTTPException(409, str(error)) from error
        if row is None:
            row = PartyCoup(event_id=event.id, game=game.s, version=1)
            db.add(row)
        else:
            save(row, game)
        await db.flush()
        return {"table": table_view(row), "version": row.version, "serverNow": now, "settings": game.s["settings"]}


def need(game: Coup | None) -> Coup:
    if game is None or game.s["phase"] == "closed":
        raise CoupError("Open the table first.")
    return game


@router.post("/host/{event_id}/coup/open")
async def open_table(event_id: str, body: CoupSettings, request: Request):
    def move(game, now):
        if game is not None and game.s["phase"] not in ("closed", "over"):
            raise CoupError("The table is already open.")
        fresh = Coup(new_table(body.respond, body.turn))
        if game is not None:
            fresh.s["wins"] = game.s["wins"]
            fresh.s["round"] = game.s["round"]
            fresh.s["step"] = game.s["step"] + 1
        return fresh
    return await host_move(event_id, request, move)


@router.put("/host/{event_id}/coup/settings")
async def table_settings(event_id: str, body: CoupSettings, request: Request):
    def move(game, now):
        game = need(game)
        game.s["settings"] = body.model_dump()
        return game
    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/coup/start")
async def start_table(event_id: str, request: Request):
    def move(game, now):
        game = need(game)
        game.start(now)
        return game
    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/coup/hurry")
async def hurry(event_id: str, request: Request):
    """Run the current clock out now, for a player who has wandered off."""
    def move(game, now):
        game = need(game)
        if game.deadline() is None:
            raise CoupError("There is nothing to hurry.")
        game.expire(now)
        return game
    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/coup/remove")
async def remove_player(event_id: str, body: CoupSeat, request: Request):
    def move(game, now):
        game = need(game)
        game.remove(body.seat, now)
        return game
    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/coup/again")
async def play_again(event_id: str, request: Request):
    def move(game, now):
        game = need(game)
        if game.s["phase"] not in ("over", "lobby"):
            raise CoupError("Finish or end this game first.")
        game.again()
        return game
    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/coup/end")
async def end_game(event_id: str, request: Request):
    """Stop a game in progress and go back to the lobby with the same players."""
    def move(game, now):
        game = need(game)
        game.cancel_swap()
        game.again()
        return game
    return await host_move(event_id, request, move, after_close=True)


@router.post("/host/{event_id}/coup/close")
async def close_table(event_id: str, request: Request):
    def move(game, now):
        game = need(game)
        game.s.update({"phase": "closed", "players": [], "turnDeadline": None, "window": None,
                       "losing": None, "swap": None, "queue": [], "deck": [], "log": []})
        game.bump()
        return game
    return await host_move(event_id, request, move, after_close=True)
