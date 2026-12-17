"""Host-driven Christmas quiz for the shared TV and guest phones."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit, utc
from party.models import PartyEvent, PartyProfile, PartyQuizAnswer, utcnow
from party.orders import lock_event
from party.quiz_pack import pack, question_at, question_count
from party.schema import Label, Payload
from party.screen import screen_event, screen_view

router = APIRouter(prefix="/api")

QUESTION_SECONDS = 30
Phase = Literal["show", "locked", "reveal", "ended"]


class QuizAnswerBody(Payload):
    choice: Literal["a", "b", "c", "d"]
    name: Label


class QuizRevealBody(Payload):
    shoutWinner: Label | None = None


def current_quiz(event: PartyEvent, quiz_id: UUID) -> dict:
    quiz = event.quiz
    if not quiz or quiz["id"] != str(quiz_id):
        raise HTTPException(409, "This quiz has changed. Check the latest round.")
    return quiz


def lock_if_expired(event: PartyEvent) -> bool:
    """Pens-down when the on-screen countdown hits zero."""
    quiz = event.quiz
    if not quiz or quiz.get("phase") != "show":
        return False
    ends = quiz.get("questionEndsAt")
    if not ends:
        return False
    try:
        deadline = datetime.fromisoformat(str(ends).replace("Z", "+00:00"))
    except ValueError:
        return False
    if utc(deadline) > utcnow():
        return False
    event.quiz = {**quiz, "phase": "locked", "questionEndsAt": None}
    flag_modified(event, "quiz")
    return True


async def clear_quiz(db: AsyncSession, event: PartyEvent) -> None:
    if event.quiz:
        await db.execute(delete(PartyQuizAnswer).where(PartyQuizAnswer.event_id == event.id))
        event.quiz = None


async def prepare_quiz_screen(db: AsyncSession, event: PartyEvent) -> None:
    from party.polls import clear_poll

    await clear_poll(db, event)
    event.screen = {**screen_view(event), "rules": None, "toast": None}


def public_question(index: int) -> dict:
    question = question_at(index)
    return {
        "id": question["id"],
        "text": question["text"],
        "options": [{"id": option["id"], "text": option["text"]} for option in question["options"]],
    }


async def answer_rows(db: AsyncSession, event: PartyEvent, quiz: dict, question_id: str | None = None) -> list[PartyQuizAnswer]:
    filters = [PartyQuizAnswer.event_id == event.id, PartyQuizAnswer.quiz_id == quiz["id"]]
    if question_id is not None:
        filters.append(PartyQuizAnswer.question_id == question_id)
    return list(await db.scalars(select(PartyQuizAnswer).where(*filters)))


def leaderboard(scores: dict) -> list[dict]:
    ranked = sorted(
        scores.values(),
        key=lambda entry: (-entry["points"], entry.get("tie") or "9999", entry["name"].casefold()),
    )
    return [{"name": entry["name"], "points": entry["points"]} for entry in ranked[:5]]


async def quiz_view(
    db: AsyncSession,
    event: PartyEvent,
    *,
    voter: str | None = None,
    host: bool = False,
    commit_expiry: bool = True,
) -> dict | None:
    if lock_if_expired(event) and commit_expiry:
        await db.commit()
    quiz = event.quiz
    if not quiz or event.state == "closed":
        return None
    index = quiz["index"]
    phase: Phase = quiz["phase"]
    total = question_count()
    scores = quiz.get("scores") or {}
    view: dict = {
        "id": quiz["id"],
        "phase": phase,
        "index": index,
        "total": total,
        "questionEndsAt": quiz.get("questionEndsAt"),
        "shoutWinner": quiz.get("shoutWinner"),
        "answered": 0,
        "counts": None,
        "choice": None,
        "result": None,
        "correct": None,
        "payoff": None,
        "leaderboard": leaderboard(scores) if phase == "ended" or host else None,
        "question": None,
    }
    if phase == "ended":
        view["leaderboard"] = leaderboard(scores)
        return view

    if index < 0 or index >= total:
        # Pack changed under a live quiz — park on the scoreboard instead of 500ing the TV.
        event.quiz = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None}
        flag_modified(event, "quiz")
        if commit_expiry:
            await db.commit()
        view["phase"] = "ended"
        view["questionEndsAt"] = None
        view["leaderboard"] = leaderboard(scores)
        return view

    question = question_at(index)
    view["question"] = public_question(index)
    rows = await answer_rows(db, event, quiz, question["id"])
    view["answered"] = len(rows)
    if phase in ("locked", "reveal"):
        counts = {option["id"]: 0 for option in question["options"]}
        for row in rows:
            if row.choice in counts:
                counts[row.choice] += 1
        view["counts"] = counts
    if phase == "reveal" or host:
        view["correct"] = question["correct"]
        view["payoff"] = question["payoff"]
    if voter:
        ballot = next((row for row in rows if row.voter == voter), None)
        if ballot:
            view["choice"] = ballot.choice
            if phase == "reveal":
                view["result"] = "correct" if ballot.choice == question["correct"] else "wrong"
    return view


def award_scores(quiz: dict, rows: list[PartyQuizAnswer], correct: str) -> dict:
    scores = {key: dict(value) for key, value in (quiz.get("scores") or {}).items()}
    for row in rows:
        if row.choice != correct:
            continue
        entry = scores.get(row.voter) or {"name": row.name, "points": 0, "tie": None}
        entry["name"] = row.name
        entry["points"] = int(entry["points"]) + 1
        stamp = utc(row.answered).isoformat()
        if entry["tie"] is None or stamp < entry["tie"]:
            entry["tie"] = stamp
        scores[row.voter] = entry
    return scores


@router.post("/host/{event_id}/quiz", status_code=201)
async def start_quiz(event_id: str, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        if event.quiz:
            raise HTTPException(409, "End or dismiss the current quiz first.")
        await prepare_quiz_screen(db, event)
        now = utcnow()
        event.quiz = {
            "id": str(uuid4()),
            "packId": pack()["id"],
            "index": 0,
            "phase": "show",
            "shoutWinner": None,
            "scores": {},
            "questionEndsAt": (now + timedelta(seconds=QUESTION_SECONDS)).isoformat(),
        }
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/lock")
async def lock_quiz(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] != "show":
            raise HTTPException(409, "Only an open question can be locked.")
        event.quiz = {**quiz, "phase": "locked", "questionEndsAt": None}
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/reveal")
async def reveal_quiz(event_id: str, quiz_id: UUID, body: QuizRevealBody, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] == "reveal":
            event.quiz = {**quiz, "shoutWinner": body.shoutWinner}
            return await quiz_view(db, event, host=True, commit_expiry=False)
        if quiz["phase"] not in ("show", "locked"):
            raise HTTPException(409, "Reveal the current question before moving on.")
        question = question_at(quiz["index"])
        rows = await answer_rows(db, event, quiz, question["id"])
        event.quiz = {
            **quiz,
            "phase": "reveal",
            "questionEndsAt": None,
            "shoutWinner": body.shoutWinner,
            "scores": award_scores(quiz, rows, question["correct"]),
        }
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/next")
async def next_question(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] == "ended":
            raise HTTPException(409, "This quiz has ended.")
        nxt = quiz["index"] + 1
        if nxt >= question_count():
            event.quiz = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None}
            return await quiz_view(db, event, host=True, commit_expiry=False)
        if quiz["phase"] in ("show", "locked"):
            question = question_at(quiz["index"])
            await db.execute(delete(PartyQuizAnswer).where(
                PartyQuizAnswer.event_id == event.id,
                PartyQuizAnswer.quiz_id == quiz["id"],
                PartyQuizAnswer.question_id == question["id"],
            ))
        now = utcnow()
        event.quiz = {
            **quiz,
            "index": nxt,
            "phase": "show",
            "shoutWinner": None,
            "questionEndsAt": (now + timedelta(seconds=QUESTION_SECONDS)).isoformat(),
        }
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/end")
async def end_quiz(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        event.quiz = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None}
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/dismiss")
async def dismiss_quiz(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        current_quiz(event, quiz_id)
        await clear_quiz(db, event)
        return {"dismissed": True}


@router.put("/guest/{public_id}/quiz/{quiz_id}/answer")
async def answer_quiz(public_id: str, quiz_id: UUID, body: QuizAnswerBody, request: Request):
    check_browser_write(request)
    limit(request, "party-quiz-answer", 240)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        lock_if_expired(event)
        quiz = current_quiz(event, quiz_id)
        if event.state == "closed" or quiz["phase"] != "show":
            raise HTTPException(409, "Answers are closed for this question.")
        question = question_at(quiz["index"])
        if not any(option["id"] == body.choice for option in question["options"]):
            raise HTTPException(422, "Choose one of the answers on screen.")
        profile_name = None
        if guest.profile_id:
            profile = await db.get(PartyProfile, guest.profile_id)
            profile_name = profile.name if profile else None
        name = profile_name or body.name
        identity = (event.id, quiz["id"], question["id"], guest.vote_key)
        ballot = await db.get(PartyQuizAnswer, identity)
        now = utcnow()
        if ballot:
            # Keep the first answer time so late flips don't steal the tie-break.
            ballot.choice = body.choice
            ballot.name = name
        else:
            db.add(PartyQuizAnswer(
                event_id=event.id, quiz_id=quiz["id"], question_id=question["id"],
                voter=guest.vote_key, choice=body.choice, name=name, answered=now,
            ))
        await db.flush()
        return await quiz_view(db, event, voter=guest.vote_key, commit_expiry=False)
