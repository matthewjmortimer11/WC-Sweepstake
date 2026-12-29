"""Host-driven Christmas quiz for the shared TV and guest phones."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import Field, StringConstraints, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from db import AsyncSessionLocal
from party.access import check_browser_write, get_event, get_session, limit, utc
from party.models import PartyEvent, PartyProfile, PartyQuizAnswer, PartySession, utcnow
from party.orders import lock_event
from party.quiz_banks import (
    PackKey,
    banks_catalog,
    kicker_for_pack_id,
    pack_key_for_event,
    pack_meta,
    pick_round,
    practice_question_ids,
    question_by_id,
    round_count,
    unused_rounds,
)
from party.quiz_pack_core import used_id_set
from party.schema import Label, Payload
from party.screen import screen_event, screen_view

router = APIRouter(prefix="/api")

QUESTION_SECONDS = 30
AUTO_REVEAL_SECONDS = 12
ACTIVE_GUEST_SECONDS = 90
Phase = Literal["show", "locked", "reveal", "ended"]


class QuizAnswerBody(Payload):
    choice: Literal["a", "b", "c", "d"]
    name: Label
    questionId: str | None = None


class QuizRevealBody(Payload):
    shoutWinner: Label | None = None


class QuizAutoBody(Payload):
    auto: bool


class CustomOption(Payload):
    id: Literal["a", "b", "c", "d"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=90)]


class CustomQuestion(Payload):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=220)]
    options: list[CustomOption] = Field(min_length=2, max_length=4)
    correct: Literal["a", "b", "c", "d"]
    payoff: Annotated[str, StringConstraints(strip_whitespace=True, max_length=220)] = ""

    @model_validator(mode="after")
    def correct_is_an_option(self):
        ids = [option.id for option in self.options]
        if len(set(ids)) != len(ids) or self.correct not in ids:
            raise ValueError("The correct answer must be one of the options.")
        return self


class QuizStartBody(Payload):
    """Optional family questions typed in by the host instead of the curated bank."""
    custom: list[CustomQuestion] = Field(min_length=1, max_length=30)


class QuizPackBody(Payload):
    pack: PackKey


class QuizNextBody(Payload):
    """Host Next/Skip — `index` is the question the host thinks they are leaving."""
    index: int | None = None


def current_quiz(event: PartyEvent, quiz_id: UUID) -> dict:
    quiz = event.quiz
    if not quiz or quiz["id"] != str(quiz_id):
        raise HTTPException(409, "This quiz has changed. Check the latest round.")
    return quiz


def parse_when(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return utc(datetime.fromisoformat(str(value).replace("Z", "+00:00")))
    except ValueError:
        return None


def quiz_question_ids(quiz: dict) -> list[str]:
    ids = quiz.get("questionIds")
    if not isinstance(ids, list) or not ids:
        return []
    return [str(item) for item in ids]


def quiz_total(quiz: dict) -> int:
    return len(quiz_question_ids(quiz))


def question_for(quiz: dict, index: int | None = None) -> dict:
    ids = quiz_question_ids(quiz)
    at = quiz["index"] if index is None else index
    if at < 0 or at >= len(ids):
        raise HTTPException(409, "This quiz has moved on.")
    custom = quiz.get("custom")
    if custom:
        for question in custom:
            if question["id"] == ids[at]:
                return question
        raise HTTPException(409, "This quiz has changed. Check the latest round.")
    return question_by_id(quiz.get("packId"), ids[at])


def active_pack_id(event: PartyEvent, quiz: dict | None = None) -> str:
    if quiz and quiz.get("packId") and quiz.get("packId") != "family":
        return str(quiz["packId"])
    key = pack_key_for_event(event.settings, event.quiz_used)
    return pack_meta(key)["id"]


def used_store(event: PartyEvent) -> dict:
    raw = event.quiz_used if isinstance(event.quiz_used, dict) else {}
    pack_id = active_pack_id(event)
    if raw.get("packId") and raw.get("packId") != pack_id:
        return {"packId": pack_id, "ids": []}
    return {
        "packId": raw.get("packId") or pack_id,
        "ids": list(used_id_set(raw)),
    }


def played_question_ids(quiz: dict) -> list[str]:
    """Questions that were actually revealed — early end does not burn the rest of the round."""
    ids = quiz_question_ids(quiz)
    through = quiz.get("playedThrough")
    if through is None:
        return []
    try:
        last = int(through)
    except (TypeError, ValueError):
        return []
    if last < 0:
        return []
    return ids[: last + 1]


def mark_quiz_used(event: PartyEvent, quiz: dict) -> None:
    if quiz.get("practice") or quiz.get("custom"):
        return
    played = played_question_ids(quiz)
    if not played:
        return
    store = used_store(event)
    known = set(store["ids"])
    known.update(played)
    event.quiz_used = {"packId": quiz["packId"], "ids": sorted(known)}
    flag_modified(event, "quiz_used")


def bank_summary(event: PartyEvent) -> dict:
    key = pack_key_for_event(event.settings, event.quiz_used)
    meta = pack_meta(key)
    store = used_store(event)
    used = set(store["ids"])
    pack_id = meta["id"]
    free = unused_rounds(pack_id, used)
    total = round_count(pack_id)
    return {
        "pack": key,
        "title": meta["title"],
        "kicker": meta["kicker"],
        "roundsTotal": total,
        "roundsLeft": len(free),
        "nextRound": free[0] if free else 1,
        "usedCount": len(used),
    }


def lock_if_expired(event: PartyEvent) -> bool:
    """Pens-down when the on-screen countdown hits zero (manual mode)."""
    quiz = event.quiz
    if not quiz or quiz.get("auto") or quiz.get("phase") != "show":
        return False
    deadline = parse_when(quiz.get("questionEndsAt"))
    if not deadline or deadline > utcnow():
        return False
    event.quiz = {**quiz, "phase": "locked", "questionEndsAt": None}
    flag_modified(event, "quiz")
    return True


async def active_guest_count(db: AsyncSession, event_id: str) -> int:
    """Guests polling the party recently — not every 24h session that ever joined."""
    cutoff = utcnow() - timedelta(seconds=ACTIVE_GUEST_SECONDS)
    return int(await db.scalar(
        select(func.count()).select_from(PartySession).where(
            PartySession.event_id == event_id,
            PartySession.role == "guest",
            PartySession.expires > utcnow(),
            PartySession.last_seen.is_not(None),
            PartySession.last_seen > cutoff,
        )
    ) or 0)


async def clear_quiz(db: AsyncSession, event: PartyEvent) -> None:
    if event.quiz:
        await db.execute(delete(PartyQuizAnswer).where(PartyQuizAnswer.event_id == event.id))
        event.quiz = None


async def prepare_quiz_screen(db: AsyncSession, event: PartyEvent) -> None:
    from party.polls import clear_poll

    await clear_poll(db, event)
    event.screen = {**screen_view(event), "rules": None, "toast": None}


def public_question(question: dict) -> dict:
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


def ranked_scores(scores: dict) -> list[tuple[str, dict]]:
    return sorted(
        scores.items(),
        key=lambda item: (-item[1]["points"], item[1].get("tie") or "9999", item[1]["name"].casefold()),
    )


def leaderboard(scores: dict) -> list[dict]:
    return [{"name": entry["name"], "points": entry["points"]} for _, entry in ranked_scores(scores)[:5]]


def personal_score(scores: dict, voter: str | None) -> dict | None:
    if not voter or voter not in scores:
        return None
    for rank, (key, entry) in enumerate(ranked_scores(scores), start=1):
        if key == voter:
            return {"name": entry["name"], "points": entry["points"], "rank": rank}
    return None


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


def open_question(quiz: dict, index: int, now: datetime) -> dict:
    return {
        **quiz,
        "index": index,
        "phase": "show",
        "shoutWinner": None,
        "questionEndsAt": (now + timedelta(seconds=QUESTION_SECONDS)).isoformat(),
        "autoAt": None,
    }


async def reveal_current(db: AsyncSession, event: PartyEvent, quiz: dict, *, shout: str | None = None) -> dict:
    question = question_for(quiz)
    rows = await answer_rows(db, event, quiz, question["id"])
    now = utcnow()
    next_quiz = {
        **quiz,
        "phase": "reveal",
        "questionEndsAt": None,
        "shoutWinner": shout if shout is not None else quiz.get("shoutWinner"),
        "scores": award_scores(quiz, rows, question["correct"]),
        "playedThrough": quiz["index"],
    }
    if quiz.get("auto"):
        next_quiz["autoAt"] = (now + timedelta(seconds=AUTO_REVEAL_SECONDS)).isoformat()
    else:
        next_quiz["autoAt"] = None
    return next_quiz


async def advance_after_reveal(db: AsyncSession, event: PartyEvent, quiz: dict) -> dict:
    nxt = quiz["index"] + 1
    if nxt >= quiz_total(quiz):
        ended = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None, "autoAt": None}
        mark_quiz_used(event, ended)
        return ended
    next_quiz = open_question(quiz, nxt, utcnow())
    if quiz.get("auto"):
        next_quiz["expected"] = await active_guest_count(db, event.id)
    return next_quiz


async def maybe_auto_step(db: AsyncSession, event: PartyEvent) -> bool:
    """Drive auto quizzes forward from any poll or answer."""
    quiz = event.quiz
    if not quiz or event.state == "closed":
        return False
    if not quiz_question_ids(quiz):
        # Corrupt / empty blob must not 409 every host/TV/guest poll.
        await clear_quiz(db, event)
        return True
    if not quiz.get("auto"):
        return False
    phase = quiz.get("phase")
    now = utcnow()
    total = quiz_total(quiz)

    if phase == "show":
        index = quiz["index"]
        if index < 0 or index >= total:
            ended = {**quiz, "phase": "ended", "questionEndsAt": None, "autoAt": None}
            mark_quiz_used(event, ended)
            event.quiz = ended
            flag_modified(event, "quiz")
            return True
        question = question_for(quiz)
        rows = await answer_rows(db, event, quiz, question["id"])
        deadline = parse_when(quiz.get("questionEndsAt"))
        timed_out = deadline is not None and deadline <= now
        expected = int(quiz.get("expected") or 0)
        if not timed_out and expected > 0 and len(rows) >= expected:
            # Phones wake up after the round starts — wait for everyone now in the room.
            live = await active_guest_count(db, event.id)
            if live > expected:
                expected = live
                quiz = {**quiz, "expected": live}
                event.quiz = quiz
                flag_modified(event, "quiz")
        all_in = expected > 0 and len(rows) >= expected
        if not timed_out and not all_in:
            return False
        event.quiz = await reveal_current(db, event, quiz)
        flag_modified(event, "quiz")
        return True

    if phase == "locked":
        event.quiz = await reveal_current(db, event, quiz)
        flag_modified(event, "quiz")
        return True

    if phase == "reveal":
        auto_at = parse_when(quiz.get("autoAt"))
        if not auto_at or auto_at > now:
            return False
        event.quiz = await advance_after_reveal(db, event, quiz)
        flag_modified(event, "quiz")
        return True

    return False


def quiz_step_due(quiz: dict | None, now: datetime) -> bool:
    """Whether a read could move the quiz on, so polls only take the event lock when they must."""
    if not quiz:
        return False
    ids = quiz_question_ids(quiz)
    if not ids:
        return True
    phase = quiz.get("phase")
    if phase == "ended":
        return False
    index = int(quiz.get("index") or 0)
    if index < 0 or index >= len(ids):
        return True
    if phase == "show":
        deadline = parse_when(quiz.get("questionEndsAt"))
        return deadline is not None and deadline <= now
    if not quiz.get("auto"):
        return False
    if phase == "locked":
        return True
    if phase == "reveal":
        auto_at = parse_when(quiz.get("autoAt"))
        return auto_at is not None and auto_at <= now
    return False


async def quiz_view(
    db: AsyncSession,
    event: PartyEvent,
    *,
    voter: str | None = None,
    host: bool = False,
    commit_expiry: bool = True,
) -> dict | None:
    # Poll GETs can auto-advance / lock on expiry — take the same event lock as host writes
    # so concurrent phones don't commit a stale show→reveal over a newer step.
    changed = False
    if not commit_expiry:
        changed = await maybe_auto_step(db, event)
        if not changed:
            changed = lock_if_expired(event)
    elif event.state != "closed" and quiz_step_due(event.quiz, utcnow()):
        event = await lock_event(db, event.id)
        changed = await maybe_auto_step(db, event)
        if not changed:
            changed = lock_if_expired(event)
        if changed:
            await db.commit()
    quiz = event.quiz
    if not quiz or event.state == "closed":
        return None
    if not quiz_question_ids(quiz):
        await clear_quiz(db, event)
        if commit_expiry:
            await db.commit()
        return None
    index = quiz["index"]
    phase: Phase = quiz["phase"]
    total = quiz_total(quiz)
    scores = quiz.get("scores") or {}
    bank = bank_summary(event)
    view: dict = {
        "id": quiz["id"],
        "phase": phase,
        "index": index,
        "total": total,
        "round": quiz.get("round"),
        "practice": bool(quiz.get("practice")),
        "family": bool(quiz.get("custom")),
        "packKicker": kicker_for_pack_id(quiz.get("packId")) if not quiz.get("custom") else "Family quiz",
        "questionEndsAt": quiz.get("questionEndsAt"),
        "shoutWinner": quiz.get("shoutWinner"),
        "answered": 0,
        "expected": int(quiz.get("expected") or 0) or None,
        "auto": bool(quiz.get("auto")),
        "autoAt": quiz.get("autoAt"),
        "counts": None,
        "choice": None,
        "result": None,
        "correct": None,
        "payoff": None,
        "leaderboard": leaderboard(scores) if phase == "ended" or host else None,
        "you": personal_score(scores, voter) if phase == "ended" else None,
        "playedThrough": quiz.get("playedThrough"),
        "stoppedEarly": False,
        "question": None,
        "bank": bank if host else None,
    }
    if phase == "ended":
        view["leaderboard"] = leaderboard(scores)
        view["you"] = personal_score(scores, voter)
        through = quiz.get("playedThrough")
        view["stoppedEarly"] = (
            not quiz.get("practice")
            and not quiz.get("custom")
            and total > 0
            and (through is None or int(through) < total - 1)
        )
        return view

    if index < 0 or index >= total:
        ended = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None, "autoAt": None}
        mark_quiz_used(event, ended)
        event.quiz = ended
        flag_modified(event, "quiz")
        if commit_expiry:
            await db.commit()
        view["phase"] = "ended"
        view["questionEndsAt"] = None
        view["autoAt"] = None
        view["leaderboard"] = leaderboard(scores)
        view["you"] = personal_score(scores, voter)
        through = ended.get("playedThrough")
        view["stoppedEarly"] = (
            not ended.get("practice")
            and not ended.get("custom")
            and total > 0
            and (through is None or int(through) < total - 1)
        )
        view["bank"] = bank_summary(event) if host else None
        return view

    question = question_for(quiz)
    view["question"] = public_question(question)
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


def custom_questions(items: list[CustomQuestion]) -> list[dict]:
    return [
        {
            "id": f"family-{number}",
            "text": item.text,
            "options": [option.model_dump() for option in sorted(item.options, key=lambda option: option.id)],
            "correct": item.correct,
            "payoff": item.payoff or "",
        }
        for number, item in enumerate(items, start=1)
    ]


def build_quiz(
    event: PartyEvent, *, auto: bool, practice: bool, expected: int, custom: list[dict] | None = None,
) -> dict:
    now = utcnow()
    key = pack_key_for_event(event.settings, event.quiz_used)
    pack_id = pack_meta(key)["id"]
    if custom:
        question_ids = [question["id"] for question in custom]
        round_number = None
        pack_id = "family"
    elif practice:
        question_ids = practice_question_ids(pack_id)
        round_number = None
    else:
        used = set(used_store(event)["ids"])
        round_number, question_ids, reset = pick_round(pack_id, used)
        if reset:
            event.quiz_used = {"packId": pack_id, "ids": []}
            flag_modified(event, "quiz_used")
    return {
        "id": str(uuid4()),
        "packId": pack_id,
        "index": 0,
        "phase": "show",
        "shoutWinner": None,
        "scores": {},
        "questionEndsAt": (now + timedelta(seconds=QUESTION_SECONDS)).isoformat(),
        "auto": auto,
        "expected": expected,
        "autoAt": None,
        "practice": practice,
        "round": round_number,
        "questionIds": question_ids,
        "playedThrough": None,
        **({"custom": custom, "packId": "family"} if custom else {}),
    }


@router.post("/host/{event_id}/quiz", status_code=201)
async def start_quiz(
    event_id: str,
    request: Request,
    body: QuizStartBody | None = None,
    auto: bool = Query(False),
    practice: bool = Query(False),
):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        if event.quiz:
            raise HTTPException(409, "End or dismiss the current quiz first.")
        await prepare_quiz_screen(db, event)
        expected = await active_guest_count(db, event.id) if auto else 0
        custom = custom_questions(body.custom) if body else None
        event.quiz = build_quiz(event, auto=auto, practice=practice, expected=expected, custom=custom)
        flag_modified(event, "quiz")
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/reset-used")
async def reset_quiz_used(event_id: str, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        pack_id = pack_meta(pack_key_for_event(event.settings))["id"]
        event.quiz_used = {"packId": pack_id, "ids": []}
        flag_modified(event, "quiz_used")
        return {"bank": bank_summary(event)}


@router.get("/host/{event_id}/quiz/bank")
async def quiz_bank(event_id: str, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        return {"bank": bank_summary(event), "banks": banks_catalog()}


@router.put("/host/{event_id}/quiz/pack")
async def set_quiz_pack(event_id: str, body: QuizPackBody, request: Request):
    check_browser_write(request)
    if body.pack not in {item["key"] for item in banks_catalog()}:
        raise HTTPException(422, "Unknown quiz pack.")
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        if event.quiz:
            raise HTTPException(409, "End or dismiss the current quiz before changing the question bank.")
        settings = dict(event.settings or {})
        settings["quizPack"] = body.pack
        event.settings = settings
        flag_modified(event, "settings")
        meta = pack_meta(body.pack)
        store = event.quiz_used if isinstance(event.quiz_used, dict) else {}
        if store.get("packId") != meta["id"]:
            event.quiz_used = {"packId": meta["id"], "ids": []}
            flag_modified(event, "quiz_used")
        return {"bank": bank_summary(event), "banks": banks_catalog()}


@router.post("/host/{event_id}/quiz/{quiz_id}/auto")
async def set_quiz_auto(event_id: str, quiz_id: UUID, body: QuizAutoBody, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] == "ended":
            raise HTTPException(409, "This quiz has ended.")
        next_quiz = {**quiz, "auto": body.auto}
        if body.auto:
            next_quiz["expected"] = max(
                int(next_quiz.get("expected") or 0), await active_guest_count(db, event.id),
            )
            if next_quiz["phase"] == "reveal" and not next_quiz.get("autoAt"):
                next_quiz["autoAt"] = (utcnow() + timedelta(seconds=AUTO_REVEAL_SECONDS)).isoformat()
        else:
            next_quiz["autoAt"] = None
        event.quiz = next_quiz
        flag_modified(event, "quiz")
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/lock")
async def lock_quiz(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] != "show":
            raise HTTPException(409, "Only an open question can be locked.")
        event.quiz = {**quiz, "phase": "locked", "questionEndsAt": None, "autoAt": None}
        flag_modified(event, "quiz")
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/reveal")
async def reveal_quiz(event_id: str, quiz_id: UUID, body: QuizRevealBody, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] == "reveal":
            next_quiz = {**quiz, "shoutWinner": body.shoutWinner}
            if quiz.get("auto") and not quiz.get("autoAt"):
                next_quiz["autoAt"] = (utcnow() + timedelta(seconds=AUTO_REVEAL_SECONDS)).isoformat()
            event.quiz = next_quiz
            flag_modified(event, "quiz")
            return await quiz_view(db, event, host=True, commit_expiry=False)
        if quiz["phase"] not in ("show", "locked"):
            raise HTTPException(409, "Reveal the current question before moving on.")
        event.quiz = await reveal_current(db, event, quiz, shout=body.shoutWinner)
        flag_modified(event, "quiz")
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/next")
async def next_question(event_id: str, quiz_id: UUID, request: Request, body: QuizNextBody | None = None):
    advance = body or QuizNextBody()
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        await maybe_auto_step(db, event)
        quiz = current_quiz(event, quiz_id)
        if quiz["phase"] == "ended":
            return await quiz_view(db, event, host=True, commit_expiry=False)
        # Stale Next after auto already advanced — treat as idempotent.
        if advance.index is not None and quiz["index"] != advance.index:
            return await quiz_view(db, event, host=True, commit_expiry=False)
        nxt = quiz["index"] + 1
        if nxt >= quiz_total(quiz):
            ended = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None, "autoAt": None}
            mark_quiz_used(event, ended)
            event.quiz = ended
            flag_modified(event, "quiz")
            return await quiz_view(db, event, host=True, commit_expiry=False)
        if quiz["phase"] in ("show", "locked"):
            question = question_for(quiz)
            await db.execute(delete(PartyQuizAnswer).where(
                PartyQuizAnswer.event_id == event.id,
                PartyQuizAnswer.quiz_id == quiz["id"],
                PartyQuizAnswer.question_id == question["id"],
            ))
        next_quiz = open_question(quiz, nxt, utcnow())
        if quiz.get("auto"):
            next_quiz["expected"] = await active_guest_count(db, event.id)
        event.quiz = next_quiz
        flag_modified(event, "quiz")
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/end")
async def end_quiz(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        quiz = current_quiz(event, quiz_id)
        ended = {**quiz, "phase": "ended", "questionEndsAt": None, "shoutWinner": None, "autoAt": None}
        mark_quiz_used(event, ended)
        event.quiz = ended
        flag_modified(event, "quiz")
        return await quiz_view(db, event, host=True, commit_expiry=False)


@router.post("/host/{event_id}/quiz/{quiz_id}/dismiss")
async def dismiss_quiz(event_id: str, quiz_id: UUID, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event = await screen_event(db, request, event_id)
        current_quiz(event, quiz_id)
        # Used rounds are recorded when a quiz ends — abandoning mid-round keeps the bank.
        await clear_quiz(db, event)
        return {"dismissed": True, "bank": bank_summary(event)}


@router.put("/guest/{public_id}/quiz/{quiz_id}/answer")
async def answer_quiz(public_id: str, quiz_id: UUID, body: QuizAnswerBody, request: Request):
    check_browser_write(request)
    limit(request, "party-quiz-answer", 240)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        await maybe_auto_step(db, event)
        if not event.quiz or not event.quiz.get("auto"):
            lock_if_expired(event)
        quiz = current_quiz(event, quiz_id)
        if event.state == "closed" or quiz["phase"] != "show":
            raise HTTPException(409, "Answers are closed for this question.")
        question = question_for(quiz)
        if body.questionId and body.questionId != question["id"]:
            raise HTTPException(409, "That question has moved on.")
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
            ballot.choice = body.choice
            ballot.name = name
        else:
            db.add(PartyQuizAnswer(
                event_id=event.id, quiz_id=quiz["id"], question_id=question["id"],
                voter=guest.vote_key, choice=body.choice, name=name, answered=now,
            ))
        await db.flush()
        await maybe_auto_step(db, event)
        return await quiz_view(db, event, voter=guest.vote_key, commit_expiry=False)
