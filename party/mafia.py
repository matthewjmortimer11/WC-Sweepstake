"""Mafia / Werewolf for the party phones — roles, night actions and day votes."""

from __future__ import annotations

import random
from copy import deepcopy
from typing import Any, Literal

ROLES = ("werewolf", "villager", "medic")
Role = Literal["werewolf", "villager", "medic"]
ROLE_NAME = {"werewolf": "Werewolf", "villager": "Villager", "medic": "Medic"}
MAX_PLAYERS = 12
MIN_PLAYERS = 4
LOG_KEEP = 30


class MafiaError(Exception):
    """A move that is not allowed right now."""


def new_table() -> dict:
    return {
        "phase": "closed",
        "step": 0,
        "round": 0,
        "players": [],
        "night": {"stage": None, "wolfVotes": {}, "protect": None, "ready": False},
        "dayVotes": {},
        "winner": None,
        "lastDawn": None,
        "log": [],
        "logId": 0,
    }


def copy_state(state: dict) -> dict:
    return deepcopy(state)


def _wolf_count(alive: int) -> int:
    if alive < 7:
        return 1
    if alive < 10:
        return 2
    return 3


def _deal_roles(count: int, rng: random.Random) -> list[Role]:
    wolves = _wolf_count(count)
    medic = 1 if count >= 5 else 0
    villagers = count - wolves - medic
    if villagers < 1:
        raise MafiaError("Need at least four players for a fair game.")
    roles: list[Role] = ["werewolf"] * wolves + (["medic"] * medic) + ["villager"] * villagers
    rng.shuffle(roles)
    return roles


class Mafia:
    def __init__(self, state: dict, rng: random.Random | None = None):
        self.s = state
        self.rng = rng or random.SystemRandom()

    @property
    def players(self) -> list[dict]:
        return self.s["players"]

    def name(self, seat: int) -> str:
        return self.players[seat]["name"]

    def alive(self) -> list[int]:
        return [player["seat"] for player in self.players if player["alive"]]

    def wolves_alive(self) -> list[int]:
        return [p["seat"] for p in self.players if p["alive"] and p["role"] == "werewolf"]

    def medic_alive(self) -> int | None:
        for player in self.players:
            if player["alive"] and player["role"] == "medic":
                return player["seat"]
        return None

    def seat_of(self, key: str) -> int | None:
        for player in self.players:
            if player.get("key") == key:
                return player["seat"]
        return None

    def log(self, text: str, kind: str = "info") -> None:
        self.s["logId"] += 1
        self.s["log"].append({"id": self.s["logId"], "text": text, "kind": kind})
        if len(self.s["log"]) > LOG_KEEP:
            self.s["log"] = self.s["log"][-LOG_KEEP:]

    def join(self, key: str, name: str) -> int:
        if self.s["phase"] != "lobby":
            raise MafiaError("The game has already started.")
        if len(self.players) >= MAX_PLAYERS:
            raise MafiaError("The game is full.")
        if any(player["name"].casefold() == name.casefold() for player in self.players):
            raise MafiaError("That name is already at the table.")
        if self.seat_of(key) is not None:
            raise MafiaError("You are already in.")
        seat = len(self.players)
        self.players.append({"seat": seat, "key": key, "name": name.strip(), "alive": True, "role": None})
        self.s["step"] += 1
        return seat

    def leave(self, seat: int) -> None:
        if self.s["phase"] != "lobby":
            raise MafiaError("You can only leave before the game starts.")
        if seat < 0 or seat >= len(self.players):
            raise MafiaError("Not at the table.")
        self.players.pop(seat)
        for index, player in enumerate(self.players):
            player["seat"] = index
        self.s["step"] += 1

    def remove(self, seat: int) -> None:
        if self.s["phase"] == "closed":
            raise MafiaError("Open the game first.")
        if seat < 0 or seat >= len(self.players):
            raise MafiaError("Unknown seat.")
        name = self.name(seat)
        self.players.pop(seat)
        for index, player in enumerate(self.players):
            player["seat"] = index
        self.log(f"{name} left the game.", "host")
        if self.s["phase"] != "lobby":
            self._check_winner()
        self.s["step"] += 1

    def open_lobby(self) -> None:
        self.s.update({**new_table(), "phase": "lobby"})
        self.s["step"] = 1

    def start(self) -> None:
        if self.s["phase"] != "lobby":
            raise MafiaError("Open the lobby first.")
        if len(self.players) < MIN_PLAYERS:
            raise MafiaError(f"Need at least {MIN_PLAYERS} players.")
        roles = _deal_roles(len(self.players), self.rng)
        for player, role in zip(self.players, roles, strict=True):
            player["role"] = role
        self.s["round"] = 1
        self._begin_night()
        self.log("Night falls. Close your eyes.", "night")
        self.s["step"] += 1

    def _begin_night(self) -> None:
        self.s["phase"] = "night"
        self.s["dayVotes"] = {}
        wolves = self.wolves_alive()
        if not wolves:
            self._check_winner()
            return
        self.s["night"] = {"stage": "wolf", "wolfVotes": {}, "protect": None, "ready": False}
        self.log(f"Night {self.s['round']} · The wolves choose.", "night")

    def _begin_day(self) -> None:
        self.s["phase"] = "day"
        self.s["night"] = {"stage": None, "wolfVotes": {}, "protect": None, "ready": False}
        self.s["dayVotes"] = {}
        self.log(f"Day {self.s['round']} · Vote to eliminate someone.", "day")
        if self._check_winner():
            return

    def _wolf_target(self) -> int | None:
        tally: dict[int, int] = {}
        for seat, target in self.s["night"]["wolfVotes"].items():
            if target is None:
                continue
            tally[target] = tally.get(target, 0) + 1
        if not tally:
            return None
        best = max(tally.values())
        leaders = [seat for seat, count in tally.items() if count == best]
        return self.rng.choice(leaders)

    def _advance_night(self) -> None:
        night = self.s["night"]
        if night["stage"] == "wolf":
            wolves = self.wolves_alive()
            votes = {int(k): v for k, v in night["wolfVotes"].items()}
            if wolves and len(votes) < len(wolves):
                return
            if self.medic_alive() is not None:
                night["stage"] = "medic"
                self.log("The Medic wakes up.", "night")
            else:
                night["stage"] = "ready"
                night["ready"] = True
        elif night["stage"] == "medic":
            if night["protect"] is None and self.medic_alive() is not None:
                return
            night["stage"] = "ready"
            night["ready"] = True

    def night_pick(self, seat: int, target: int) -> None:
        if self.s["phase"] != "night":
            raise MafiaError("It is not night.")
        player = self.players[seat]
        if not player["alive"]:
            raise MafiaError("You are out.")
        night = self.s["night"]
        if target not in self.alive():
            raise MafiaError("Pick someone who is still in.")
        if night["stage"] == "wolf":
            if target == seat:
                raise MafiaError("Pick someone else who is still in.")
            if player["role"] != "werewolf":
                raise MafiaError("Only the wolves choose now.")
            night["wolfVotes"][str(seat)] = target
            self._advance_night()
        elif night["stage"] == "medic":
            if player["role"] != "medic":
                raise MafiaError("Only the Medic chooses now.")
            night["protect"] = target
            self._advance_night()
        else:
            raise MafiaError("Nothing to do right now — wait for dawn.")
        self.s["step"] += 1

    def resolve_night(self) -> None:
        if self.s["phase"] != "night":
            raise MafiaError("It is not night.")
        night = self.s["night"]
        if night["stage"] != "ready" and not night["ready"]:
            self._advance_night()
        if not night["ready"]:
            raise MafiaError("Night actions are not finished yet.")
        victim = self._wolf_target()
        protected = night["protect"]
        killed = None
        saved = False
        if victim is not None and victim != protected and self.players[victim]["alive"]:
            self.players[victim]["alive"] = False
            killed = victim
            self.log(f"{self.name(victim)} was killed in the night.", "death")
        elif victim is not None and victim == protected:
            saved = True
            self.log(f"Someone was saved in the night.", "dawn")
        else:
            self.log("Nobody died in the night.", "dawn")
        self.s["lastDawn"] = {"killed": killed, "saved": saved, "protected": protected, "target": victim}
        self._begin_day()
        self.s["step"] += 1

    def day_vote(self, seat: int, target: int | None) -> None:
        if self.s["phase"] != "day":
            raise MafiaError("It is not day.")
        if not self.players[seat]["alive"]:
            raise MafiaError("You are out.")
        if target is not None:
            if target not in self.alive() or target == seat:
                raise MafiaError("Pick someone else who is still in.")
        self.s["dayVotes"][str(seat)] = target
        alive = self.alive()
        if len(self.s["dayVotes"]) < len(alive):
            return
        self.resolve_day()

    def resolve_day(self) -> None:
        if self.s["phase"] != "day":
            raise MafiaError("It is not day.")
        tally: dict[int, int] = {}
        for vote in self.s["dayVotes"].values():
            if vote is None:
                continue
            tally[vote] = tally.get(vote, 0) + 1
        eliminated = None
        if tally:
            best = max(tally.values())
            leaders = [seat for seat, count in tally.items() if count == best]
            if len(leaders) == 1:
                eliminated = leaders[0]
                self.players[eliminated]["alive"] = False
                self.log(f"{self.name(eliminated)} was voted out.", "death")
            else:
                self.log("The vote was tied. Nobody goes.", "day")
        else:
            self.log("Nobody was voted out.", "day")
        if self._check_winner():
            self.s["step"] += 1
            return
        self.s["round"] += 1
        self._begin_night()
        self.s["step"] += 1

    def hurry_night(self) -> None:
        if self.s["phase"] != "night":
            raise MafiaError("It is not night.")
        night = self.s["night"]
        for seat in self.wolves_alive():
            night["wolfVotes"].setdefault(str(seat), None)
        medic = self.medic_alive()
        if medic is not None and night["protect"] is None:
            night["protect"] = medic
        night["stage"] = "ready"
        night["ready"] = True
        self.s["step"] += 1

    def hurry_day(self) -> None:
        if self.s["phase"] != "day":
            raise MafiaError("It is not day.")
        for seat in self.alive():
            self.s["dayVotes"].setdefault(str(seat), None)
        self.resolve_day()

    def _check_winner(self) -> bool:
        wolves = len(self.wolves_alive())
        town = len([s for s in self.alive() if self.players[s]["role"] != "werewolf"])
        if wolves == 0:
            self.s["phase"] = "over"
            self.s["winner"] = "town"
            self.log("The village wins.", "win")
            return True
        if wolves >= town:
            self.s["phase"] = "over"
            self.s["winner"] = "wolves"
            self.log("The wolves win.", "win")
            return True
        return False

    def again(self) -> None:
        names = [(p["key"], p["name"]) for p in self.players]
        self.s.update({**new_table(), "phase": "lobby"})
        for key, name in names:
            self.join(key, name)
        self.s["step"] += 1

    def close(self) -> None:
        self.s["phase"] = "closed"
        self.s["players"] = []

    def title_detail(self) -> tuple[str, str]:
        phase = self.s["phase"]
        if phase == "lobby":
            return "Mafia / Werewolf", "Join on your phone"
        if phase == "night":
            night = self.s["night"]
            if night["stage"] == "wolf":
                return "Night", "Wolves are choosing"
            if night["stage"] == "medic":
                return "Night", "The Medic is choosing"
            if night["ready"]:
                return "Night", "Ready for dawn"
            return "Night", "Everyone sleeps"
        if phase == "day":
            return f"Day {self.s['round']}", "Vote someone out"
        if phase == "over":
            win = "The wolves win" if self.s["winner"] == "wolves" else "The village wins"
            return win, "Game over"
        return "Mafia / Werewolf", ""

    def public(self) -> dict:
        title, detail = self.title_detail()
        players = [{
            "seat": p["seat"], "name": p["name"], "alive": p["alive"],
        } for p in self.players]
        return {
            "phase": self.s["phase"], "step": self.s["step"], "round": self.s["round"],
            "title": title, "detail": detail, "players": players,
            "nightReady": self.s["night"]["ready"], "winner": self.s["winner"],
            "lastDawn": self.s["lastDawn"], "log": self.s["log"], "logId": self.s["logId"],
        }

    def private(self, seat: int | None) -> dict | None:
        if seat is None:
            return None
        player = self.players[seat]
        role = player["role"]
        pack = [self.name(p["seat"]) for p in self.players
                if p["alive"] and p["role"] == "werewolf" and p["seat"] != seat] if role == "werewolf" else []
        night = self.s["night"]
        nightAct = None
        if self.s["phase"] == "night" and player["alive"]:
            if night["stage"] == "wolf" and role == "werewolf":
                nightAct = {"kind": "wolf", "chosen": night["wolfVotes"].get(str(seat))}
            elif night["stage"] == "medic" and role == "medic":
                nightAct = {"kind": "medic", "chosen": night["protect"]}
        dayVote = self.s["dayVotes"].get(str(seat)) if self.s["phase"] == "day" and player["alive"] else None
        packVotes: list[dict[str, Any]] = []
        if role == "werewolf" and player["alive"] and self.s["phase"] == "night" and night["stage"] == "wolf":
            for wolf in self.wolves_alive():
                key = str(wolf)
                if key not in night["wolfVotes"]:
                    continue
                pick = night["wolfVotes"][key]
                packVotes.append({
                    "wolf": self.name(wolf),
                    "target": None if pick is None else self.name(pick),
                })
        reveal = role if self.s["phase"] != "lobby" else None
        return {
            "seat": seat, "name": player["name"], "alive": player["alive"],
            "role": reveal, "pack": pack if role == "werewolf" and player["alive"] else [],
            "packVotes": packVotes,
            "nightAct": nightAct, "dayVote": dayVote,
            "out": not player["alive"],
        }