"""Guest voting and host control for the next game."""

from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit
from party.models import PartyEvent, PartyGameVote, utcnow
from party.orders import lock_event
from party.schema import Key, Payload, Short
from party.screen import RulesCard, new_timer, screen_event, screen_view

router = APIRouter(prefix="/api")

GameKey = Literal["poker", "coup", "deduction", "shithead", "switch", "rummy", "mafia", "custom"]


class GameOption(Payload):
    id: GameKey
    name: Short
    rules: RulesCard | None = None


class PollStart(Payload):
    options: list[GameOption] = Field(min_length=2, max_length=3)

    @model_validator(mode="after")
    def distinct_games(self):
        if len({game.id for game in self.options}) != len(self.options) or len({game.name.casefold() for game in self.options}) != len(self.options):
            raise ValueError("Choose two or three different games.")
        return self


class PollChoice(Payload):
    game: Key


class RoundStart(Payload):
    seconds: int = Field(ge=5, le=10_800)


async def poll_counts(db: AsyncSession, event: PartyEvent, poll: dict) -> dict[str, int]:
    result = await db.execute(select(PartyGameVote.game, func.count()).where(
        PartyGameVote.event_id == event.id, PartyGameVote.poll_id == poll["id"],
    ).group_by(PartyGameVote.game))
    return dict(result.all())


async def poll_view(db: AsyncSession, event: PartyEvent, voter: str | None = None) -> dict | None:
    poll = event.game_poll
    if not poll or event.state == "closed":
        return None
    counts = await poll_counts(db, event, poll)
    ballot = await db.get(PartyGameVote, (event.id, poll["id"], voter)) if voter else None
    reveal = poll["status"] != "open"
    return {
        "id": poll["id"], "status": poll["status"], "winner": poll["winner"], "onScreen": poll["onScreen"],
        "showUntil": poll.get("showUntil"),
        "total": sum(counts.values()), "choice": ballot.game if ballot else None,
        "options": [{"id": game["id"], "name": game["name"], "hasRules": game["rules"] is not None,
                     "votes": counts.get(game["id"], 0) if reveal else None} for game in poll["options"]],
    }


def current_poll(event: PartyEvent, poll_id: UUID) -> dict:
    poll = event.game_poll
    if not poll or poll["id"] != str(poll_id):
        raise HTTPException(409, "This vote has changed. Check the latest choices.")
    return poll


async def clear_poll(db: AsyncSession, event: PartyEvent) -> None:
    if event.game_poll:
        await db.execute(delete(PartyGameVote).where(PartyGameVote.event_id == event.id))
        event.game_poll = None


@router.post("/host/{event_id}/game-poll", status_code=201)
async def open_poll(event_id: str, body: PollStart, request: Request):
    async with AsyncSessionLocal.begin() as db:
        from party.quiz import clear_quiz

        event = await screen_event(db, request, event_id)
        if event.game_poll:
            raise HTTPException(409, "Dismiss the current vote before starting another.")
        await clear_quiz(db, event)
        event.screen = {**screen_view(event), "toast": None}
        event.game_poll = {
            "id": str(uuid4()), "options": [{"id": game.id, "name": game.name,
                         "rules": game.rules.model_dump(exclude_none=True) if game.rules else None}
                        for game in body.options],
            "status": "open", "winner": None, "onScreen": True,
        }
        return await poll_view(db, event)


@router.post("/host/{event_id}/game-poll/{poll_id}/close")
async def close_poll(event_id: str, poll_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        poll = current_poll(event, poll_id)
        if poll["status"] == "open":
            event.game_poll = {**poll, "status": "closed"}
        return await poll_view(db, event)


@router.post("/host/{event_id}/game-poll/{poll_id}/dismiss")
async def dismiss_poll(event_id: str, poll_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        poll = current_poll(event, poll_id)
        if poll["status"] == "open":
            raise HTTPException(409, "Close the vote before dismissing it.")
        await clear_poll(db, event)
        return {"dismissed": True}


@router.put("/guest/{public_id}/game-poll/{poll_id}/vote")
async def cast_vote(public_id: str, poll_id: UUID, body: PollChoice, request: Request):
    check_browser_write(request)
    limit(request, "party-game-vote", 180)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        poll = current_poll(event, poll_id)
        if event.state == "closed" or poll["status"] != "open":
            raise HTTPException(409, "Voting has closed.")
        if not any(game["id"] == body.game for game in poll["options"]):
            raise HTTPException(422, "Choose one of the games in this vote.")
        identity = (event.id, poll["id"], guest.vote_key)
        ballot = await db.get(PartyGameVote, identity)
        if ballot:
            ballot.game = body.game
        else:
            db.add(PartyGameVote(event_id=event.id, poll_id=poll["id"], voter=guest.vote_key, game=body.game))
        await db.flush()
        return await poll_view(db, event, guest.vote_key)


@router.put("/host/{event_id}/game-poll/{poll_id}/winner")
async def confirm_winner(event_id: str, poll_id: UUID, body: PollChoice, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        poll = current_poll(event, poll_id)
        if poll["status"] == "confirmed" and poll["winner"] == body.game:
            return await poll_view(db, event)
        if poll["status"] != "closed":
            raise HTTPException(409, "Close the vote before confirming a winner.")
        counts = await poll_counts(db, event, poll)
        if not any(game["id"] == body.game for game in poll["options"]) or counts.get(body.game, 0) != max(counts.values(), default=0):
            raise HTTPException(422, "Choose one of the games with the most votes.")
        event.game_poll = {
            **poll, "status": "confirmed", "winner": body.game,
            "showUntil": (utcnow() + timedelta(seconds=12)).isoformat(),
        }
        return await poll_view(db, event)


def winning_game(poll: dict) -> dict:
    if poll["status"] != "confirmed":
        raise HTTPException(409, "Confirm the winning game first.")
    return next(game for game in poll["options"] if game["id"] == poll["winner"])


@router.post("/host/{event_id}/game-poll/{poll_id}/rules")
async def show_game_rules(event_id: str, poll_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        from party.quiz import clear_quiz

        event = await screen_event(db, request, event_id)
        poll = current_poll(event, poll_id)
        game = winning_game(poll)
        if game["rules"] is None:
            raise HTTPException(409, "This game has no rules card. Use the custom rules form.")
        await clear_quiz(db, event)
        event.screen = {**screen_view(event), "rules": game["rules"], "toast": None}
        event.game_poll = {**poll, "onScreen": False}
        return await poll_view(db, event)


@router.post("/host/{event_id}/game-poll/{poll_id}/round")
async def start_game_round(event_id: str, poll_id: UUID, body: RoundStart, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        poll = current_poll(event, poll_id)
        game = winning_game(poll)
        screen = screen_view(event)
        timer = screen["timer"]
        now = utcnow()
        if timer and (datetime.fromisoformat(timer["endsAt"]) > now if timer["endsAt"] else timer["remaining"] > 0):
            raise HTTPException(409, "Hide the current timer before starting a new round.")
        event.screen = {**screen, "timer": new_timer(game["name"], body.seconds, now)}
        event.game_poll = {**poll, "onScreen": False}
        return await poll_view(db, event)
