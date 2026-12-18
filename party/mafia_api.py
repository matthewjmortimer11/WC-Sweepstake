"""Mafia / Werewolf — secret roles on phones, public story on the TV."""

from __future__ import annotations

import time

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field
from sqlalchemy.orm.attributes import flag_modified

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit
from party.mafia import Mafia, MafiaError, copy_state, new_table
from party.models import PartyEvent, PartyMafia, PartySession
from party.orders import lock_event
from party.schema import Label, Payload

router = APIRouter(prefix="/api")


class MafiaJoin(Payload):
    name: Label


class MafiaPick(Payload):
    step: int = Field(ge=0)
    target: int = Field(ge=0, le=11)


class MafiaVote(Payload):
    step: int = Field(ge=0)
    target: int | None = None


class MafiaSeat(Payload):
    seat: int = Field(ge=0, le=11)


def clock() -> float:
    return time.time()


def seat_for(game: Mafia, guest: PartySession | None) -> int | None:
    if guest is None:
        return None
    for key in (guest.guest_key, guest.digest, guest.profile_id):
        if key:
            seat = game.seat_of(key)
            if seat is not None:
                return seat
    return None


async def load(db, event: PartyEvent) -> PartyMafia | None:
    return await db.get(PartyMafia, event.id, populate_existing=True)


def save(row: PartyMafia, game: Mafia) -> None:
    row.game = game.s
    row.version += 1
    flag_modified(row, "game")


def table_view(row: PartyMafia | None) -> dict | None:
    if row is None or row.game["phase"] == "closed":
        return None
    return {**Mafia(row.game).public(), "version": row.version}


def unchanged(row: PartyMafia | None, since: int | None) -> bool:
    return row is not None and since is not None and since == row.version


def summary(row: PartyMafia | None, seat: int | None = None) -> dict | None:
    if row is None or row.game["phase"] == "closed":
        return None
    game = row.game
    needs_you = False
    if seat is not None:
        mine = Mafia(game).private(seat)
        if mine and mine["alive"]:
            night = mine.get("nightAct")
            if night and night["chosen"] is None:
                needs_you = True
            if game["phase"] == "day" and str(seat) not in game["dayVotes"]:
                needs_you = True
    return {
        "phase": game["phase"],
        "players": len(game["players"]),
        "seated": seat is not None,
        "needsYou": needs_you,
        "version": row.version,
    }


async def table_summary(db, event: PartyEvent) -> dict | None:
    return summary(await load(db, event))


async def guest_table(db, event: PartyEvent, guest: PartySession | None) -> dict | None:
    row = await load(db, event)
    if row is None:
        return None
    seat = seat_for(Mafia(row.game), guest) if guest else None
    return summary(row, seat)


def seated(seat: int | None) -> int:
    if seat is None:
        raise MafiaError("Join the game first.")
    return seat


def on_step(game: Mafia, step: int) -> None:
    if step != game.s["step"]:
        raise MafiaError("Too late. The game has moved on.")


@router.get("/guest/{public_id}/mafia")
async def guest_mafia(public_id: str, request: Request, since: int | None = None):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        closed = event.state == "closed"
        row = await load(db, event)
    if unchanged(row, since):
        return {"version": row.version, "same": True, "serverNow": clock()}
    table = table_view(row)
    if table is None:
        return {"table": None, "me": None, "version": row.version if row else 0}
    game = Mafia(row.game)
    seat = seat_for(game, guest)
    return {
        "table": table,
        "version": row.version,
        "serverNow": clock(),
        "me": game.private(seat),
        "canJoin": game.s["phase"] == "lobby" and len(game.players) < 12 and not closed,
    }


async def guest_move(public_id: str, request: Request, move):
    check_browser_write(request)
    limit(request, "mafia", 900)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        await lock_event(db, event.id)
        row = await load(db, event)
        if row is None or row.game["phase"] == "closed":
            raise HTTPException(409, "The game is closed.")
        game = Mafia(copy_state(row.game))
        now = clock()
        try:
            move(game, seat_for(game, guest), guest)
        except MafiaError as error:
            raise HTTPException(409, str(error)) from error
        save(row, game)
        await db.flush()
        seat = seat_for(game, guest)
        return {
            "table": table_view(row),
            "version": row.version,
            "serverNow": now,
            "me": game.private(seat),
        }


@router.post("/guest/{public_id}/mafia/join")
async def join_game(public_id: str, body: MafiaJoin, request: Request):
    def move(game, seat, guest):
        game.join(guest.guest_key, body.name)

    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/mafia/leave")
async def leave_game(public_id: str, request: Request):
    def move(game, seat, guest):
        game.leave(seated(seat))

    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/mafia/night")
async def night_action(public_id: str, body: MafiaPick, request: Request):
    def move(game, seat, guest):
        on_step(game, body.step)
        game.night_pick(seated(seat), body.target)

    return await guest_move(public_id, request, move)


@router.post("/guest/{public_id}/mafia/vote")
async def day_action(public_id: str, body: MafiaVote, request: Request):
    def move(game, seat, guest):
        on_step(game, body.step)
        game.day_vote(seated(seat), body.target)

    return await guest_move(public_id, request, move)


@router.get("/display/{event_id}/mafia")
async def display_mafia(event_id: str, since: int | None = None):
    async with AsyncSessionLocal() as db:
        event = await db.get(PartyEvent, event_id)
        if event is None:
            raise HTTPException(404, "Unknown event.")
        row = await load(db, event)
    if unchanged(row, since):
        return {"version": row.version, "same": True}
    return {"table": table_view(row), "version": row.version if row else 0}


async def host_move(event_id: str, request: Request, move):
    check_browser_write(request)
    limit(request, "mafia", 300)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event.id)
        row = await load(db, event)
        state = copy_state(row.game) if row else new_table()
        game = Mafia(state)
        try:
            game = move(game)
        except MafiaError as error:
            raise HTTPException(409, str(error)) from error
        if row is None:
            row = PartyMafia(event_id=event.id, game=game.s, version=1)
            db.add(row)
        else:
            save(row, game)
        await db.flush()
        return {"table": table_view(row), "version": row.version, "serverNow": clock()}


def need(game: Mafia) -> Mafia:
    if game.s["phase"] == "closed":
        raise MafiaError("Open the game first.")
    return game


@router.get("/host/{event_id}/mafia")
async def host_mafia(event_id: str, request: Request, since: int | None = None):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        row = await load(db, event)
    if unchanged(row, since):
        return {"version": row.version, "same": True, "serverNow": clock()}
    return {"table": table_view(row), "version": row.version if row else 0, "serverNow": clock()}


@router.post("/host/{event_id}/mafia/open")
async def open_game(event_id: str, request: Request):
    def move(game):
        if game.s["phase"] not in ("closed", "over"):
            raise MafiaError("The game is already open.")
        fresh = Mafia(new_table())
        fresh.open_lobby()
        return fresh

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/start")
async def start_game(event_id: str, request: Request):
    def move(game):
        need(game)
        game.start()
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/dawn")
async def dawn(event_id: str, request: Request):
    def move(game):
        need(game)
        game.resolve_night()
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/hurry-night")
async def hurry_night(event_id: str, request: Request):
    def move(game):
        need(game)
        game.hurry_night()
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/hurry-day")
async def hurry_day(event_id: str, request: Request):
    def move(game):
        need(game)
        game.hurry_day()
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/remove")
async def remove_player(event_id: str, body: MafiaSeat, request: Request):
    def move(game):
        need(game)
        game.remove(body.seat)
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/again")
async def play_again(event_id: str, request: Request):
    def move(game):
        need(game)
        if game.s["phase"] not in ("over", "lobby"):
            raise MafiaError("Finish or end this game first.")
        game.again()
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/end")
async def end_to_lobby(event_id: str, request: Request):
    def move(game):
        need(game)
        game.again()
        return game

    return await host_move(event_id, request, move)


@router.post("/host/{event_id}/mafia/close")
async def close_game(event_id: str, request: Request):
    def move(game):
        need(game)
        game.close()
        return game

    return await host_move(event_id, request, move)