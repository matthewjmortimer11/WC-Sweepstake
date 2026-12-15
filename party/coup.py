"""Naughty or Nice: the rules of Coup, Christmas themed, as a pure state machine.

The whole game lives in one JSON friendly dict so it can be stored on the
party and advanced by any request. Nothing here touches the database or the
clock: callers pass ``now`` (epoch seconds) and a random source.

Characters map onto Coup's court: Santa is the Duke, the Naughty Elf the
Assassin, Krampus the Captain, the Reindeer the Ambassador and the Snowman the
Contessa. The rules follow the Coup rulebook:

* 2 to 6 players, two hidden cards and 2 coins each, 50 coins in all. In a two
  player game the starting player begins with 1 coin.
* Starting a turn with 10 or more coins forces a naughty list (a coup).
* Any character action can be challenged by any other player still in. A
  challenged player who holds the card shows it, shuffles it into the sack and
  draws a replacement, and the challenger loses a card. Otherwise the claimant
  loses a card, the action fails and any coins paid for it come back.
* Blocks are claims too and can be challenged by anyone but the blocker. A
  blocked action fails and coal stays paid for.
* Challenges are settled before the action or block they target, so a target
  who loses a challenge can still block, and can lose two cards in one turn.
* A player with no cards left is out: their cards stay face up and their coins
  go back to the bank. The last player with a card wins.
"""

from __future__ import annotations

import random
from copy import deepcopy
from typing import Any

ROLES = ("santa", "elf", "krampus", "reindeer", "snowman")
ROLE_NAME = {"santa": "Santa", "elf": "the Naughty Elf", "krampus": "Krampus",
             "reindeer": "the Reindeer", "snowman": "the Snowman"}
ROLE_TITLE = {"santa": "Santa", "elf": "Naughty Elf", "krampus": "Krampus",
              "reindeer": "Reindeer", "snowman": "Snowman"}
TOTAL_COINS = 50
MAX_PLAYERS = 6
MUST_NAUGHTY_LIST = 10
LOSE_SECONDS = 30
SWAP_SECONDS = 45
LOG_KEEP = 40

# kind: (cost, claimed character, needs a target, characters that block, who may block)
ACTIONS: dict[str, dict[str, Any]] = {
    "income": {"cost": 0, "claim": None, "target": False, "blockers": (), "blockBy": None},
    "aid": {"cost": 0, "claim": None, "target": False, "blockers": ("santa",), "blockBy": "anyone"},
    "naughty": {"cost": 7, "claim": None, "target": True, "blockers": (), "blockBy": None},
    "tax": {"cost": 0, "claim": "santa", "target": False, "blockers": (), "blockBy": None},
    "steal": {"cost": 0, "claim": "krampus", "target": True, "blockers": ("krampus", "reindeer"), "blockBy": "target"},
    "coal": {"cost": 3, "claim": "elf", "target": True, "blockers": ("snowman",), "blockBy": "target"},
    "swap": {"cost": 0, "claim": "reindeer", "target": False, "blockers": (), "blockBy": None},
}
ACTION_ORDER = ("income", "aid", "tax", "steal", "coal", "swap", "naughty")


class CoupError(Exception):
    """A move that is not allowed right now. The message is shown to the player."""


def new_table(respond: int = 12, turn: int = 90) -> dict:
    return {
        "phase": "lobby", "step": 0, "round": 0, "players": [], "deck": [], "bank": TOTAL_COINS,
        "turn": None, "action": None, "block": None, "window": None, "losing": None, "swap": None,
        "queue": [], "turnDeadline": None, "winner": None, "log": [], "logId": 0, "wins": {},
        "settings": {"respond": respond, "turn": turn},
    }


class Coup:
    def __init__(self, state: dict, rng: random.Random | None = None):
        self.s = state
        self.rng = rng or random.SystemRandom()

    # ── helpers ────────────────────────────────────────────────────────────
    @property
    def players(self) -> list[dict]:
        return self.s["players"]

    def name(self, seat: int) -> str:
        return self.players[seat]["name"]

    def alive(self, seat: int) -> bool:
        return not self.players[seat]["out"]

    def alive_seats(self) -> list[int]:
        return [seat for seat, _ in enumerate(self.players) if self.alive(seat)]

    def live_cards(self, seat: int) -> list[int]:
        return [slot for slot, card in enumerate(self.players[seat]["cards"]) if not card["lost"]]

    def holds(self, seat: int, role: str) -> int | None:
        for slot in self.live_cards(seat):
            if self.players[seat]["cards"][slot]["role"] == role:
                return slot
        return None

    def seat_of(self, key: str) -> int | None:
        for seat, player in enumerate(self.players):
            if player["key"] == key:
                return seat
        return None

    def bump(self) -> None:
        self.s["step"] += 1

    def log(self, text: str, **extra: Any) -> dict:
        self.s["logId"] += 1
        entry = {"id": self.s["logId"], "text": text, **extra}
        self.s["log"] = (self.s["log"] + [entry])[-LOG_KEEP:]
        return entry

    def pay(self, source: int | str, target: int | str, amount: int) -> int:
        """Move coins between the bank and seats, never more than the source holds."""
        held = self.s["bank"] if source == "bank" else self.players[source]["coins"]
        amount = max(0, min(amount, held))
        if amount:
            if source == "bank":
                self.s["bank"] -= amount
            else:
                self.players[source]["coins"] -= amount
            if target == "bank":
                self.s["bank"] += amount
            else:
                self.players[target]["coins"] += amount
        return amount

    def shuffle_in(self, role: str) -> None:
        self.s["deck"].append(role)
        self.rng.shuffle(self.s["deck"])

    def draw(self) -> str:
        if not self.s["deck"]:
            raise CoupError("The sack is empty.")
        return self.s["deck"].pop()

    def action_text(self, action: dict) -> str:
        actor, kind = self.name(action["actor"]), action["kind"]
        target = self.name(action["target"]) if action.get("target") is not None else ""
        return {
            "income": f"{actor} takes 1",
            "aid": f"{actor} takes 2",
            "tax": f"{actor} takes 3",
            "steal": f"{actor} pinches 2 from {target}",
            "coal": f"{actor} gives {target} coal",
            "swap": f"{actor} swaps cards",
            "naughty": f"{actor} puts {target} on the naughty list",
        }[kind]

    # ── lobby ──────────────────────────────────────────────────────────────
    def join(self, key: str, name: str) -> int:
        if self.s["phase"] != "lobby":
            raise CoupError("This game has already started. Watch the TV and join the next one.")
        seat = self.seat_of(key)
        name = " ".join(name.split())[:20]
        if not name:
            raise CoupError("Enter your name.")
        if any(p["name"].casefold() == name.casefold() and p["key"] != key for p in self.players):
            raise CoupError("Someone at the table already has that name. Add an initial.")
        if seat is not None:
            self.players[seat]["name"] = name
        else:
            if len(self.players) >= MAX_PLAYERS:
                raise CoupError("The table is full. Six is the most that can play.")
            self.players.append({"key": key, "name": name, "coins": 0, "cards": [], "out": False})
            seat = len(self.players) - 1
        self.bump()
        return seat

    def leave(self, key: str) -> None:
        if self.s["phase"] != "lobby":
            raise CoupError("The game has started.")
        seat = self.seat_of(key)
        if seat is not None:
            self.players.pop(seat)
            self.bump()

    def start(self, now: float) -> None:
        if self.s["phase"] != "lobby":
            raise CoupError("The game has already started.")
        if len(self.players) < 2:
            raise CoupError("Two players are needed to start.")
        self.rng.shuffle(self.players)
        deck = [role for role in ROLES for _ in range(3)]
        self.rng.shuffle(deck)
        self.s.update({"deck": deck, "bank": TOTAL_COINS, "winner": None, "queue": [], "action": None,
                       "block": None, "window": None, "losing": None, "swap": None, "log": []})
        for player in self.players:
            player["out"] = False
            player["coins"] = 0
            player["cards"] = [{"role": deck.pop(), "lost": False}, {"role": deck.pop(), "lost": False}]
            self.pay("bank", self.players.index(player), 2)
        first = self.rng.randrange(len(self.players))
        if len(self.players) == 2:
            self.pay(first, "bank", 1)
        self.s["round"] += 1
        self.log("The cards are dealt", kind="deal")
        self.begin_turn(first, now)

    def again(self) -> None:
        """Back to the lobby with the same players, ready for a rematch."""
        for player in self.players:
            player.update({"coins": 0, "cards": [], "out": False})
        self.s.update({"phase": "lobby", "turn": None, "action": None, "block": None, "window": None,
                       "losing": None, "swap": None, "queue": [], "turnDeadline": None, "winner": None,
                       "deck": [], "bank": TOTAL_COINS, "log": []})
        self.bump()

    # ── turns ──────────────────────────────────────────────────────────────
    def begin_turn(self, seat: int, now: float) -> None:
        turn_seconds = self.s["settings"]["turn"]
        self.s.update({"phase": "turn", "turn": seat, "action": None, "block": None, "window": None,
                       "losing": None, "swap": None, "queue": [],
                       "turnDeadline": now + turn_seconds if turn_seconds else None})
        self.bump()

    def next_seat(self, seat: int) -> int:
        count = len(self.players)
        for offset in range(1, count + 1):
            candidate = (seat + offset) % count
            if self.alive(candidate):
                return candidate
        return seat

    def options(self, seat: int) -> list[dict]:
        player = self.players[seat]
        forced = player["coins"] >= MUST_NAUGHTY_LIST
        choices = []
        for kind in ACTION_ORDER:
            rule = ACTIONS[kind]
            reason = ""
            if forced and kind != "naughty":
                reason = "With 10 coins you must use the naughty list"
            elif player["coins"] < rule["cost"]:
                reason = f"Needs {rule['cost']} coins"
            choices.append({
                "kind": kind, "cost": rule["cost"], "claim": rule["claim"], "target": rule["target"],
                "allowed": not reason, "reason": reason,
                "bluff": bool(rule["claim"]) and self.holds(seat, rule["claim"]) is None,
            })
        return choices

    def act(self, seat: int, kind: str, target: int | None, now: float) -> None:
        if self.s["phase"] != "turn" or self.s["turn"] != seat:
            raise CoupError("It is not your turn.")
        if kind not in ACTIONS:
            raise CoupError("Choose one of the moves.")
        rule = ACTIONS[kind]
        choice = next(option for option in self.options(seat) if option["kind"] == kind)
        if not choice["allowed"]:
            raise CoupError(choice["reason"] + ".")
        if rule["target"]:
            if target is None or not 0 <= target < len(self.players) or target == seat or not self.alive(target):
                raise CoupError("Choose another player who is still in.")
        else:
            target = None
        paid = self.pay(seat, "bank", rule["cost"])
        action = {"kind": kind, "actor": seat, "target": target, "claim": rule["claim"], "paid": paid}
        self.s.update({"action": action, "block": None, "turnDeadline": None})
        moves = [{"from": seat, "to": "bank", "n": paid}] if paid else []
        if kind == "income":
            got = self.pay("bank", seat, 1)
            self.log(self.action_text(action), kind="action", actor=seat,
                     moves=[{"from": "bank", "to": seat, "n": got}])
            self.s["queue"] = [{"do": "end"}]
            return self.run(now)
        self.log(self.action_text(action), kind="action", actor=seat, target=target, moves=moves)
        if kind == "naughty":
            self.s["queue"] = [{"do": "lose", "seat": target, "why": "naughty"}, {"do": "end"}]
            return self.run(now)
        self.open_window("action", [s for s in self.alive_seats() if s != seat], now)

    # ── response windows ───────────────────────────────────────────────────
    def open_window(self, kind: str, eligible: list[int], now: float) -> None:
        self.s.update({"phase": "respond", "losing": None, "swap": None, "window": {
            "kind": kind, "eligible": eligible, "passed": [], "declined": [],
            "deadline": now + self.s["settings"]["respond"],
        }})
        self.bump()
        self.s["window"]["id"] = self.s["step"]

    def can_respond(self, seat: int) -> dict:
        """What this seat may do in the open window."""
        window, action, block = self.s["window"], self.s["action"], self.s["block"]
        none = {"challenge": False, "block": [], "pass": False}
        if self.s["phase"] != "respond" or not window or seat not in window["eligible"] or seat in window["passed"]:
            return none
        rule = ACTIONS[action["kind"]]
        if window["kind"] == "block":
            return {"challenge": True, "block": [], "pass": True}
        may_block = rule["blockBy"] == "anyone" or (rule["blockBy"] == "target" and seat == action["target"])
        return {
            "challenge": window["kind"] == "action" and rule["claim"] is not None,
            "block": list(rule["blockers"]) if may_block else [],
            "pass": True,
        }

    def respond(self, seat: int, choice: str, role: str | None, now: float) -> None:
        allowed = self.can_respond(seat)
        if not allowed["pass"]:
            raise CoupError("Too late. The table has moved on.")
        window, action = self.s["window"], self.s["action"]
        if choice == "pass":
            window["passed"].append(seat)
            if action["target"] == seat and window["kind"] in ("action", "target"):
                window["declined"].append(seat)
            self.bump()
            if all(s in window["passed"] for s in window["eligible"]):
                self.close_window(now)
            return
        if choice == "challenge":
            if not allowed["challenge"]:
                raise CoupError("There is nothing to challenge.")
            return self.challenge(seat, now)
        if choice == "block":
            if role not in allowed["block"]:
                raise CoupError("You cannot block this.")
            return self.declare_block(seat, role, now)
        raise CoupError("Choose challenge, block or let it go.")

    def close_window(self, now: float) -> None:
        """Everyone let it go, or the time ran out."""
        window = self.s["window"]
        self.s["window"] = None
        if window["kind"] == "block":
            block = self.s["block"]
            self.log(f"{self.name(self.s['action']['actor'])} is blocked", kind="blocked",
                     actor=self.s["action"]["actor"], blocker=block["by"])
            self.s["queue"] = [{"do": "end"}]
        else:
            self.s["queue"] = [{"do": "resolve"}, {"do": "end"}]
        self.run(now)

    def challenge(self, challenger: int, now: float) -> None:
        window, action = self.s["window"], self.s["action"]
        self.s["window"] = None
        if window["kind"] == "block":
            claimant, role = self.s["block"]["by"], self.s["block"]["role"]
        else:
            claimant, role = action["actor"], action["claim"]
        declined = window["declined"]
        slot = self.holds(claimant, role)
        if slot is not None:
            self.log(f"{self.name(challenger)} challenges and {self.name(claimant)} shows the card",
                     kind="proved", challenger=challenger, claimant=claimant, role=role, slot=slot)
            self.players[claimant]["cards"][slot]["role"] = None
            self.shuffle_in(role)
            self.players[claimant]["cards"][slot]["role"] = self.draw()
            queue: list[dict] = [{"do": "lose", "seat": challenger, "why": "challenge"}]
            if window["kind"] == "block":
                queue.append({"do": "end"})
            else:
                queue += [{"do": "block-chance", "declined": declined}, {"do": "end"}]
        else:
            self.log(f"{self.name(challenger)} challenges and {self.name(claimant)} was bluffing",
                     kind="caught", challenger=challenger, claimant=claimant, role=role)
            queue = [{"do": "lose", "seat": claimant, "why": "bluff"}]
            if window["kind"] == "block":
                self.s["block"] = None
                queue += [{"do": "resolve"}, {"do": "end"}]
            else:
                if action["paid"]:
                    back = self.pay("bank", action["actor"], action["paid"])
                    self.s["log"][-1]["moves"] = [{"from": "bank", "to": action["actor"], "n": back}]
                    action["paid"] = 0
                queue.append({"do": "end"})
        self.s["queue"] = queue
        self.run(now)

    def declare_block(self, blocker: int, role: str, now: float) -> None:
        self.s["block"] = {"by": blocker, "role": role}
        self.s["window"] = None
        self.log(f"{self.name(blocker)} blocks", kind="block", blocker=blocker, role=role)
        self.open_window("block", [s for s in self.alive_seats() if s != blocker], now)

    # ── the queue of things that happen next ───────────────────────────────
    def run(self, now: float) -> None:
        while self.s["queue"]:
            if self.s["phase"] == "over":
                self.s["queue"] = []
                return
            step = self.s["queue"].pop(0)
            todo = step["do"]
            if todo == "lose":
                if self.start_loss(step["seat"], step["why"], now):
                    return
            elif todo == "resolve":
                if self.resolve(now):
                    return
            elif todo == "block-chance":
                action = self.s["action"]
                target = action["target"]
                rule = ACTIONS[action["kind"]]
                if (rule["blockBy"] == "target" and target is not None and self.alive(target)
                        and target not in step["declined"]):
                    # The target heard the challenge settle and may still block.
                    # Closing or answering this window sets what happens next.
                    self.s["queue"] = []
                    return self.open_window("target", [target], now)
                self.s["queue"].insert(0, {"do": "resolve"})
            elif todo == "end":
                self.end_turn(now)
                return

    def start_loss(self, seat: int, why: str, now: float) -> bool:
        """Begin a card loss. Returns True when the player must choose."""
        live = self.live_cards(seat)
        if not live:
            return False
        if len(live) == 1:
            self.reveal(seat, live[0], why)
            return False
        self.s.update({"phase": "lose", "window": None,
                       "losing": {"seat": seat, "why": why, "deadline": now + LOSE_SECONDS}})
        self.bump()
        return True

    def reveal(self, seat: int, slot: int, why: str) -> None:
        card = self.players[seat]["cards"][slot]
        card["lost"] = True
        self.log(f"{self.name(seat)} loses a card", kind="lose", seat=seat, slot=slot,
                 role=card["role"], why=why)
        if not self.live_cards(seat):
            self.players[seat]["out"] = True
            back = self.pay(seat, "bank", self.players[seat]["coins"])
            self.log(f"{self.name(seat)} is out", kind="out", seat=seat,
                     moves=[{"from": seat, "to": "bank", "n": back}] if back else [])
            alive = self.alive_seats()
            if len(alive) == 1:
                self.finish(alive[0])

    def cancel_swap(self) -> None:
        """Put drawn cards back in the sack when a swap cannot finish."""
        swap = self.s["swap"]
        if swap:
            for role in swap["options"][swap["keep"]:]:
                self.shuffle_in(role)
            self.s["swap"] = None

    def finish(self, winner: int) -> None:
        self.cancel_swap()
        player = self.players[winner]
        tally = self.s["wins"].setdefault(player["key"], {"name": player["name"], "n": 0})
        tally["name"] = player["name"]
        tally["n"] += 1
        self.s.update({"phase": "over", "winner": winner, "queue": [], "window": None, "losing": None,
                       "swap": None, "turnDeadline": None})
        self.log(f"{player['name']} wins", kind="win", seat=winner)
        self.bump()

    def choose_loss(self, seat: int, slot: int, now: float) -> None:
        losing = self.s["losing"]
        if self.s["phase"] != "lose" or not losing or losing["seat"] != seat:
            raise CoupError("You do not need to lose a card.")
        if slot not in self.live_cards(seat):
            raise CoupError("Choose one of your face down cards.")
        self.s["losing"] = None
        self.reveal(seat, slot, losing["why"])
        self.bump()
        self.run(now)

    def resolve(self, now: float) -> bool:
        """Carry out the action. Returns True when the actor must choose cards."""
        action = self.s["action"]
        actor, kind, target = action["actor"], action["kind"], action["target"]
        if not self.alive(actor):
            return False
        if kind == "aid":
            got = self.pay("bank", actor, 2)
            self.log(f"{self.name(actor)} takes 2", kind="gain", moves=[{"from": "bank", "to": actor, "n": got}])
        elif kind == "tax":
            got = self.pay("bank", actor, 3)
            self.log(f"{self.name(actor)} takes 3", kind="gain", moves=[{"from": "bank", "to": actor, "n": got}])
        elif kind == "steal":
            got = self.pay(target, actor, 2)
            text = (f"{self.name(actor)} pinches {got} from {self.name(target)}" if got
                    else f"{self.name(target)} has nothing to pinch")
            self.log(text, kind="gain", moves=[{"from": target, "to": actor, "n": got}] if got else [])
        elif kind == "coal":
            if self.alive(target):
                self.s["queue"].insert(0, {"do": "lose", "seat": target, "why": "coal"})
        elif kind == "swap":
            drawn = [self.draw(), self.draw()]
            hand = [self.players[actor]["cards"][slot]["role"] for slot in self.live_cards(actor)]
            self.s.update({"phase": "swap", "window": None, "swap": {
                "options": hand + drawn, "keep": len(hand), "deadline": now + SWAP_SECONDS,
            }})
            self.log(f"{self.name(actor)} draws 2 from the sack", kind="draw", seat=actor)
            self.bump()
            return True
        return False

    def choose_swap(self, seat: int, keep: list[int], now: float) -> None:
        swap = self.s["swap"]
        if self.s["phase"] != "swap" or not swap or self.s["action"]["actor"] != seat:
            raise CoupError("You are not swapping cards.")
        if len(keep) != swap["keep"] or len(set(keep)) != len(keep) or any(not 0 <= i < len(swap["options"]) for i in keep):
            raise CoupError(f"Choose {swap['keep']} {'card' if swap['keep'] == 1 else 'cards'} to keep.")
        options = swap["options"]
        kept = [options[i] for i in keep]
        returned = [role for i, role in enumerate(options) if i not in keep]
        for slot, role in zip(self.live_cards(seat), kept):
            self.players[seat]["cards"][slot]["role"] = role
        for role in returned:
            self.shuffle_in(role)
        self.s["swap"] = None
        self.log(f"{self.name(seat)} puts 2 back in the sack", kind="return", seat=seat)
        self.bump()
        self.run(now)

    def end_turn(self, now: float) -> None:
        if self.s["phase"] == "over":
            return
        self.begin_turn(self.next_seat(self.s["action"]["actor"] if self.s["action"] else self.s["turn"]), now)

    # ── clocks, host controls ──────────────────────────────────────────────
    def deadline(self) -> float | None:
        phase = self.s["phase"]
        if phase == "turn":
            return self.s["turnDeadline"]
        if phase == "respond":
            return self.s["window"]["deadline"]
        if phase == "lose":
            return self.s["losing"]["deadline"]
        if phase == "swap":
            return self.s["swap"]["deadline"]
        return None

    def expire(self, now: float) -> None:
        """Apply what happens when the current clock runs out."""
        phase = self.s["phase"]
        if phase == "turn":
            seat = self.s["turn"]
            if self.players[seat]["coins"] >= MUST_NAUGHTY_LIST:
                target = self.rng.choice([s for s in self.alive_seats() if s != seat])
                self.act(seat, "naughty", target, now)
            else:
                self.act(seat, "income", None, now)
        elif phase == "respond":
            self.close_window(now)
        elif phase == "lose":
            seat = self.s["losing"]["seat"]
            self.choose_loss(seat, self.rng.choice(self.live_cards(seat)), now)
        elif phase == "swap":
            self.choose_swap(self.s["action"]["actor"], list(range(self.s["swap"]["keep"])), now)

    def tick(self, now: float) -> bool:
        """Run every clock that has run out. Returns True if anything changed."""
        changed = False
        for _ in range(64):
            due = self.deadline()
            if due is None or due > now:
                break
            self.expire(now)
            changed = True
        return changed

    def remove(self, seat: int, now: float) -> None:
        """The host takes a player out, for example someone who has gone home."""
        if not 0 <= seat < len(self.players):
            raise CoupError("That seat is empty.")
        if self.s["phase"] == "lobby":
            self.players.pop(seat)
            self.bump()
            return
        if self.s["phase"] == "over" or not self.alive(seat):
            raise CoupError("That player is already out.")
        involved = self.involved(seat)
        if self.s["phase"] == "swap" and self.s["action"]["actor"] == seat:
            self.cancel_swap()
        for slot in self.live_cards(seat):
            self.reveal(seat, slot, "left")
            if self.s["phase"] == "over":
                return
        self.bump()
        if involved:
            self.begin_turn(self.next_seat(self.s["turn"]), now)
        elif self.s["phase"] == "respond":
            window = self.s["window"]
            window["eligible"] = [s for s in window["eligible"] if s != seat]
            if all(s in window["passed"] for s in window["eligible"]):
                self.close_window(now)

    def involved(self, seat: int) -> bool:
        """Whether the current turn cannot carry on without this player."""
        action, phase = self.s["action"], self.s["phase"]
        if phase == "turn":
            return self.s["turn"] == seat
        if action and action["actor"] == seat:
            return True
        if self.s["block"] and self.s["block"]["by"] == seat:
            return True
        if phase == "lose":
            return self.s["losing"]["seat"] == seat
        return False

    # ── views ──────────────────────────────────────────────────────────────
    def headline(self) -> tuple[str, str]:
        phase, action, block = self.s["phase"], self.s["action"], self.s["block"]
        if phase == "lobby":
            count = len(self.players)
            return "Naughty or Nice", f"{count} at the table" if count else "Join from the party menu on your phone"
        if phase == "over":
            return f"{self.name(self.s['winner'])} wins", "Last one on the nice list"
        if phase == "turn":
            seat = self.s["turn"]
            forced = self.players[seat]["coins"] >= MUST_NAUGHTY_LIST
            return f"{self.name(seat)}’s turn", "Must use the naughty list" if forced else "Choosing a move"
        if phase == "respond":
            window = self.s["window"]
            if window["kind"] == "block":
                return f"{self.name(block['by'])} blocks", "Challenge or let it go"
            if window["kind"] == "target":
                return self.action_text(action), f"{self.name(action['target'])} can block"
            rule = ACTIONS[action["kind"]]
            if rule["blockBy"] == "anyone":
                return self.action_text(action), "Anyone can block"
            if rule["blockBy"] == "target":
                return self.action_text(action), f"Challenge, or {self.name(action['target'])} can block"
            return self.action_text(action), "Challenge or let it go"
        if phase == "lose":
            losing = self.s["losing"]
            why = {"challenge": "Lost the challenge", "bluff": "Caught bluffing", "coal": "Got coal",
                   "naughty": "On the naughty list"}.get(losing["why"], "Choosing which one")
            return f"{self.name(losing['seat'])} loses a card", why
        if phase == "swap":
            return self.action_text(action), "Choosing which cards to keep"
        return "", ""

    def public(self, now: float) -> dict:
        window = self.s["window"]
        title, detail = self.headline()
        return {
            "phase": self.s["phase"], "step": self.s["step"], "round": self.s["round"],
            "title": title, "detail": detail,
            "players": [{
                "seat": seat, "name": player["name"], "coins": player["coins"], "out": player["out"],
                "cards": [{"lost": card["lost"], "role": card["role"] if card["lost"] else None}
                          for card in player["cards"]],
            } for seat, player in enumerate(self.players)],
            "bank": self.s["bank"], "sack": len(self.s["deck"]), "turn": self.s["turn"],
            "action": {key: self.s["action"][key] for key in ("kind", "actor", "target", "claim")} if self.s["action"] else None,
            "block": self.s["block"],
            "window": {"id": window.get("id", self.s["step"]), "kind": window["kind"], "eligible": window["eligible"],
                       "passed": window["passed"]} if window else None,
            "losing": self.s["losing"]["seat"] if self.s["losing"] else None,
            "deadline": self.deadline(), "winner": self.s["winner"],
            "wins": sorted(({"name": tally["name"], "n": tally["n"]} for tally in self.s["wins"].values()),
                           key=lambda tally: -tally["n"]),
            "log": [{key: value for key, value in entry.items()} for entry in self.s["log"][-12:]],
            "logId": self.s["logId"], "settings": self.s["settings"], "serverNow": now,
        }

    def private(self, seat: int, now: float) -> dict:
        player = self.players[seat]
        phase = self.s["phase"]
        mine: dict[str, Any] = {
            "seat": seat, "name": player["name"], "coins": player["coins"], "out": player["out"],
            "cards": [{"role": card["role"], "lost": card["lost"]} for card in player["cards"]],
            "respond": self.can_respond(seat), "act": None, "lose": False, "swap": None,
        }
        if phase == "turn" and self.s["turn"] == seat:
            mine["act"] = self.options(seat)
        if phase == "lose" and self.s["losing"]["seat"] == seat:
            mine["lose"] = True
        if phase == "swap" and self.s["action"]["actor"] == seat:
            mine["swap"] = {"options": self.s["swap"]["options"], "keep": self.s["swap"]["keep"]}
        return mine


def copy_state(state: dict) -> dict:
    return deepcopy(state)
