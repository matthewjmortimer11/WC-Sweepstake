"""Curated quiz packs the host can choose from."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from party import quiz_pack as unusual
from party import quiz_pack_mayhem as mayhem

PackKey = str


@dataclass(frozen=True)
class PackChoice:
    key: PackKey
    title: str
    kicker: str
    module: Any


PACKS: tuple[PackChoice, ...] = (
    PackChoice("unusual", "Unusual Christmas", "Christmas quiz", unusual),
    PackChoice("mayhem", "Mayhem · nice & easy", "Mayhem quiz", mayhem),
)
_BY_KEY = {choice.key: choice for choice in PACKS}
_BY_ID = {choice.module.PACK_ID: choice for choice in PACKS}
DEFAULT_KEY = "unusual"


def pack_key_for_event(settings: dict | None, quiz_used: dict | list | None = None) -> PackKey:
    if isinstance(settings, dict):
        key = settings.get("quizPack")
        if isinstance(key, str) and key in _BY_KEY:
            return key
    if isinstance(quiz_used, dict):
        pack_id = quiz_used.get("packId")
        if pack_id in _BY_ID:
            return _BY_ID[pack_id].key
    return DEFAULT_KEY


def pack_choice(key: PackKey | None = None) -> PackChoice:
    if key and key in _BY_KEY:
        return _BY_KEY[key]
    return _BY_KEY[DEFAULT_KEY]


def pack_meta(key: PackKey | None = None) -> dict:
    choice = pack_choice(key)
    mod = choice.module
    return {
        "key": choice.key,
        "title": choice.title,
        "kicker": choice.kicker,
        "id": mod.PACK_ID,
        "roundsTotal": mod.ROUND_COUNT,
        "roundSize": mod.ROUND_SIZE,
    }


def banks_catalog() -> list[dict]:
    return [pack_meta(choice.key) for choice in PACKS]


def module_for_pack_id(pack_id: str | None):
    if pack_id and pack_id in _BY_ID:
        return _BY_ID[pack_id].module
    if pack_id == "family":
        return None
    return pack_choice().module


def question_by_id(pack_id: str | None, question_id: str) -> dict:
    mod = module_for_pack_id(pack_id) or pack_choice().module
    return mod.question_by_id(question_id)


def practice_question_ids(pack_id: str | None) -> list[str]:
    mod = module_for_pack_id(pack_id) or pack_choice().module
    return mod.practice_question_ids()


def pick_round(pack_id: str | None, used: set[str], size: int | None = None) -> tuple[int, list[str], bool]:
    mod = module_for_pack_id(pack_id) or pack_choice().module
    round_size = size if size is not None else mod.ROUND_SIZE
    return mod.pick_round(used, round_size)


def unused_rounds(pack_id: str | None, used: set[str]) -> list[int]:
    mod = module_for_pack_id(pack_id) or pack_choice().module
    return mod.unused_rounds(used)


def round_count(pack_id: str | None) -> int:
    mod = module_for_pack_id(pack_id) or pack_choice().module
    return mod.ROUND_COUNT


def kicker_for_pack_id(pack_id: str | None) -> str:
    if pack_id == "family":
        return "Family quiz"
    choice = _BY_ID.get(pack_id or "")
    return choice.kicker if choice else pack_choice().kicker