"""Shared helpers for curated quiz pack modules."""

from __future__ import annotations

from typing import Any, Callable


def _validate_pack(questions: list[dict], round_count: int, round_size: int) -> None:
    assert len(questions) == round_count * round_size
    seen: set[str] = set()
    rounds: dict[int, int] = {}
    for question in questions:
        assert question["id"] not in seen, question["id"]
        seen.add(question["id"])
        ids = [option["id"] for option in question["options"]]
        assert ids == ["a", "b", "c", "d"], question["id"]
        assert question["correct"] in ids, question["id"]
        assert 1 <= question["round"] <= round_count, question["id"]
        rounds[question["round"]] = rounds.get(question["round"], 0) + 1
        assert len(question["text"]) <= 140, question["id"]
        assert all(len(option["text"]) <= 48 for option in question["options"]), question["id"]
    assert rounds == {n: round_size for n in range(1, round_count + 1)}


def bind_pack(
    pack_id: str,
    questions: list[dict],
    round_count: int,
    round_size: int,
    practice_size: int,
) -> dict[str, Any]:
    _validate_pack(questions, round_count, round_size)
    by_id = {q["id"]: q for q in questions}

    def round_question_ids(round_number: int) -> list[str]:
        return [q["id"] for q in questions if q["round"] == round_number]

    def practice_question_ids() -> list[str]:
        return round_question_ids(1)[:practice_size]

    def question_by_id(question_id: str) -> dict:
        return by_id[question_id]

    def unused_in_round(round_number: int, used: set[str]) -> list[str]:
        return [qid for qid in round_question_ids(round_number) if qid not in used]

    def unused_rounds(used: set[str]) -> list[int]:
        return [number for number in range(1, round_count + 1) if unused_in_round(number, used)]

    def pick_round(used: set[str], size: int = round_size) -> tuple[int, list[str], bool]:
        reset = False
        active = set(used)
        leftover = unused_rounds(active)
        if not leftover:
            active = set()
            leftover = list(range(1, round_count + 1))
            reset = True
        chosen: list[str] = []
        round_number = leftover[0]
        for number in leftover:
            for qid in unused_in_round(number, active):
                if len(chosen) >= size:
                    break
                chosen.append(qid)
            if len(chosen) >= size:
                break
        if not chosen:
            round_number, chosen, reset = 1, round_question_ids(1)[:size], True
        return round_number, chosen, reset

    return {
        "PACK_ID": pack_id,
        "QUESTIONS": questions,
        "ROUND_COUNT": round_count,
        "ROUND_SIZE": round_size,
        "PRACTICE_SIZE": practice_size,
        "question_by_id": question_by_id,
        "practice_question_ids": practice_question_ids,
        "round_question_ids": round_question_ids,
        "unused_in_round": unused_in_round,
        "unused_rounds": unused_rounds,
        "pick_round": pick_round,
    }


def used_id_set(raw: list | dict | None) -> set[str]:
    if not raw:
        return set()
    if isinstance(raw, dict):
        return {str(item) for item in (raw.get("ids") or [])}
    return {str(item) for item in raw}