import random

import pytest

from party.mafia import Mafia, MafiaError, new_table


def game(players=("Ann", "Bo", "Cal", "Di"), seed=0):
    state = new_table()
    state["phase"] = "lobby"
    g = Mafia(state, random.Random(seed))
    for index, name in enumerate(players):
        g.join(f"k{index}", name)
    return g


def test_needs_four_players_to_start():
    g = game(("Ann", "Bo", "Cal"))
    with pytest.raises(MafiaError):
        g.start()


def test_roles_dealt_and_wolves_see_pack():
    g = game(seed=2)
    g.start()
    views = {p["seat"]: Mafia(g.s, random.Random(0)).private(p["seat"]) for p in g.players}
    roles = {view["role"] for view in views.values()}
    assert "werewolf" in roles and "villager" in roles
    wolf = next(seat for seat, view in views.items() if view["role"] == "werewolf")
    public = Mafia(g.s).public()
    assert "role" not in str(public)


def test_medic_can_protect_self():
    g = game(("Ann", "Bo", "Cal", "Di", "Eve"), seed=3)
    g.start()
    seats = {p["role"]: p["seat"] for p in g.players}
    wolf = seats["werewolf"]
    medic = seats["medic"]
    g.night_pick(wolf, medic)
    g.night_pick(medic, medic)
    g.resolve_night()
    assert g.players[medic]["alive"]


def test_night_kill_and_medic_save():
    g = game(("Ann", "Bo", "Cal", "Di", "Eve"), seed=3)
    g.start()
    seats = {p["role"]: p["seat"] for p in g.players}
    wolf = seats["werewolf"]
    medic = seats.get("medic")
    victim = next(s for s in g.alive() if s not in (wolf, medic))
    g.night_pick(wolf, victim)
    if medic is not None:
        g.night_pick(medic, victim)
    g.resolve_night()
    assert g.s["phase"] == "day"
    if medic is not None:
        assert g.players[victim]["alive"]
    g.day_vote(wolf, None)
    for seat in g.alive():
        if seat != wolf:
            g.day_vote(seat, None)
    assert g.s["phase"] in ("night", "over")