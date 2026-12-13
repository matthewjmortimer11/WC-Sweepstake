"""Naughty or Nice follows the Coup rulebook move for move."""

import random
from collections import Counter

import pytest

from party.coup import ACTIONS, ROLES, TOTAL_COINS, Coup, CoupError, new_table

NOW = 1_000_000.0


def table(hands, coins=None, turn=0, deck=None, respond=12, turn_seconds=90, rng=None):
    """A started game with chosen hands so every rule can be checked exactly."""
    game = Coup(new_table(respond=respond, turn=turn_seconds), rng or random.Random(7))
    for index, _ in enumerate(hands):
        game.join(f"key-{index}", f"P{index}")
    game.s["phase"] = "playing"
    used = Counter(role for hand in hands for role in hand)
    rest = deck if deck is not None else [r for r in ROLES for _ in range(3 - used[r])]
    game.s["deck"] = list(rest)
    coins = coins or [2] * len(hands)
    for player, hand, purse in zip(game.players, hands, coins):
        player["cards"] = [{"role": role, "lost": False} for role in hand]
        player["coins"] = purse
    game.s["bank"] = TOTAL_COINS - sum(coins)
    game.s["round"] = 1
    game.begin_turn(turn, NOW)
    check(game)
    return game


def check(game):
    """Coins and cards are never created or destroyed."""
    s = game.s
    assert s["bank"] >= 0 and all(p["coins"] >= 0 for p in game.players)
    if s["phase"] != "lobby":
        assert s["bank"] + sum(p["coins"] for p in game.players) == TOTAL_COINS
        roles = Counter(s["deck"]) + Counter(c["role"] for p in game.players for c in p["cards"])
        if s["phase"] == "swap":
            roles += Counter(s["swap"]["options"][s["swap"]["keep"]:])
        assert roles == Counter({r: 3 for r in ROLES})
        for p in game.players:
            assert p["out"] == all(c["lost"] for c in p["cards"])
            if p["out"]:
                assert p["coins"] == 0


def coins(game):
    return [p["coins"] for p in game.players]


def lost(game, seat):
    return [c["role"] for c in game.players[seat]["cards"] if c["lost"]]


def everyone_passes(game, now=NOW):
    for seat in list(game.s["window"]["eligible"]):
        if seat not in game.s["window"]["passed"] and game.s["phase"] == "respond":
            game.respond(seat, "pass", None, now)


def test_setup_deals_two_cards_and_two_coins_from_fifty():
    game = Coup(new_table(), random.Random(3))
    for name in ("Matt", "Jo", "Ali"):
        game.join(name.lower(), name)
    game.start(NOW)
    assert game.s["phase"] == "turn" and game.s["bank"] == TOTAL_COINS - 6
    assert len(game.s["deck"]) == 9 and all(len(p["cards"]) == 2 and p["coins"] == 2 for p in game.players)
    check(game)


def test_two_player_game_starting_player_has_one_coin():
    game = Coup(new_table(), random.Random(5))
    game.join("a", "A")
    game.join("b", "B")
    game.start(NOW)
    first = game.s["turn"]
    assert game.players[first]["coins"] == 1 and game.players[1 - first]["coins"] == 2
    check(game)


def test_lobby_rules():
    game = Coup(new_table())
    game.join("a", "Matt")
    with pytest.raises(CoupError):
        game.join("b", "matt")
    with pytest.raises(CoupError):
        game.start(NOW)
    for index in range(5):
        game.join(f"k{index}", f"G{index}")
    with pytest.raises(CoupError):
        game.join("seven", "Seven")
    game.join("a", "Matthew")
    assert game.players[0]["name"] == "Matthew" and len(game.players) == 6
    game.leave("k0")
    assert len(game.players) == 5


def test_income_cannot_be_answered_and_passes_the_turn():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "income", None, NOW)
    assert coins(game) == [3, 2, 2] and game.s["phase"] == "turn" and game.s["turn"] == 1
    assert game.s["log"][-1]["text"] == "P0 takes 1"
    check(game)


def test_turn_order_skips_players_who_are_out():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.players[1]["cards"] = [{"role": "krampus", "lost": True}, {"role": "snowman", "lost": True}]
    game.players[1]["out"] = True
    game.s["bank"] += game.players[1]["coins"]
    game.players[1]["coins"] = 0
    game.act(0, "income", None, NOW)
    assert game.s["turn"] == 2


def test_only_the_player_whose_turn_it_is_may_act():
    game = table([["santa", "elf"], ["krampus", "snowman"]])
    with pytest.raises(CoupError):
        game.act(1, "income", None, NOW)
    with pytest.raises(CoupError):
        game.act(0, "steal", 0, NOW)
    with pytest.raises(CoupError):
        game.act(0, "coal", 1, NOW)


def test_christmas_bonus_unblocked_takes_two():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "aid", None, NOW)
    assert game.s["phase"] == "respond"
    assert game.can_respond(1) == {"challenge": False, "block": ["santa"], "pass": True}
    assert game.can_respond(0)["pass"] is False
    everyone_passes(game)
    assert coins(game) == [4, 2, 2] and game.s["turn"] == 1
    check(game)


def test_christmas_bonus_blocked_by_anyone_claiming_santa():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "elf"]])
    game.act(0, "aid", None, NOW)
    game.respond(2, "block", "santa", NOW)
    assert game.s["window"]["kind"] == "block" and game.s["window"]["eligible"] == [0, 1]
    assert game.can_respond(0) == {"challenge": True, "block": [], "pass": True}
    everyone_passes(game)
    assert coins(game) == [2, 2, 2] and game.s["turn"] == 1
    check(game)


def test_bluffed_block_caught_loses_a_card_and_the_action_goes_ahead():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "elf"]])
    game.act(0, "aid", None, NOW)
    game.respond(2, "block", "santa", NOW)
    game.respond(1, "challenge", None, NOW)
    assert game.s["phase"] == "lose" and game.s["losing"]["seat"] == 2
    game.choose_loss(2, 1, NOW)
    assert lost(game, 2) == ["elf"] and coins(game) == [4, 2, 2] and game.s["turn"] == 1
    check(game)


def test_true_block_challenged_costs_the_challenger_and_replaces_the_shown_card():
    deck = ["krampus", "krampus", "reindeer", "reindeer", "snowman", "snowman", "elf", "elf", "santa"]
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]], deck=deck)
    game.act(0, "aid", None, NOW)
    game.respond(2, "block", "santa", NOW)
    game.respond(0, "challenge", None, NOW)
    assert game.s["phase"] == "lose" and game.s["losing"]["seat"] == 0
    assert len(game.s["deck"]) == 9
    game.choose_loss(0, 0, NOW)
    assert lost(game, 0) == ["santa"] and coins(game) == [2, 2, 2] and game.s["turn"] == 1
    entry = next(e for e in game.s["log"] if e["kind"] == "proved")
    assert entry["claimant"] == 2 and entry["role"] == "santa"
    check(game)


def test_tax_truth_beats_a_challenge_and_still_pays():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "tax", None, NOW)
    assert game.s["log"][-1]["text"] == "P0 takes 3"
    game.respond(1, "challenge", None, NOW)
    game.choose_loss(1, 1, NOW)
    assert coins(game) == [5, 2, 2] and lost(game, 1) == ["snowman"] and game.s["turn"] == 1
    check(game)


def test_tax_bluff_caught_loses_a_card_and_gets_nothing():
    game = table([["krampus", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "tax", None, NOW)
    game.respond(2, "challenge", None, NOW)
    game.choose_loss(0, 0, NOW)
    assert coins(game) == [2, 2, 2] and lost(game, 0) == ["krampus"] and game.s["turn"] == 1
    check(game)


def test_a_last_card_is_lost_without_asking():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.players[1]["cards"][0]["lost"] = True
    game.act(0, "tax", None, NOW)
    game.respond(1, "challenge", None, NOW)
    assert game.s["phase"] == "turn" and game.players[1]["out"] and game.players[1]["coins"] == 0
    assert coins(game) == [5, 0, 2]
    assert game.s["turn"] == 2
    check(game)


def test_pinch_takes_two_or_whatever_is_there():
    game = table([["krampus", "elf"], ["santa", "snowman"]], coins=[2, 1])
    game.act(0, "steal", 1, NOW)
    assert game.s["log"][-1]["text"] == "P0 pinches 2 from P1"
    assert game.can_respond(1) == {"challenge": True, "block": ["krampus", "reindeer"], "pass": True}
    everyone_passes(game)
    assert coins(game) == [3, 0]
    check(game)


def test_only_the_target_can_block_a_pinch():
    game = table([["krampus", "elf"], ["santa", "snowman"], ["reindeer", "santa"]])
    game.act(0, "steal", 1, NOW)
    assert game.can_respond(2) == {"challenge": True, "block": [], "pass": True}
    with pytest.raises(CoupError):
        game.respond(2, "block", "reindeer", NOW)
    game.respond(1, "block", "reindeer", NOW)
    everyone_passes(game)
    assert coins(game) == [2, 2, 2]
    check(game)


def test_pinch_bluff_block_caught_then_pinch_happens():
    game = table([["krampus", "elf"], ["santa", "snowman"], ["reindeer", "santa"]])
    game.act(0, "steal", 1, NOW)
    game.respond(1, "block", "krampus", NOW)
    game.respond(0, "challenge", None, NOW)
    game.choose_loss(1, 0, NOW)
    assert coins(game) == [4, 0, 2] and lost(game, 1) == ["santa"]
    check(game)


def test_coal_is_paid_up_front_and_stays_paid_when_blocked():
    game = table([["elf", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    assert coins(game) == [0, 2, 2] and game.s["log"][-1]["text"] == "P0 gives P1 coal"
    game.respond(1, "block", "snowman", NOW)
    everyone_passes(game)
    assert coins(game) == [0, 2, 2] and game.s["turn"] == 1 and not lost(game, 1)
    check(game)


def test_coal_bluff_caught_gets_the_three_coins_back():
    game = table([["krampus", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    game.respond(2, "challenge", None, NOW)
    assert coins(game) == [3, 2, 2]
    game.choose_loss(0, 1, NOW)
    assert lost(game, 0) == ["santa"] and not lost(game, 1) and game.s["turn"] == 1
    check(game)


def test_target_who_wrongly_challenges_coal_can_still_block():
    game = table([["elf", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    game.respond(1, "challenge", None, NOW)
    game.choose_loss(1, 1, NOW)
    assert game.s["phase"] == "respond" and game.s["window"]["kind"] == "target"
    assert game.can_respond(1) == {"challenge": False, "block": ["snowman"], "pass": True}
    assert game.can_respond(2)["pass"] is False
    game.respond(1, "block", "snowman", NOW)
    everyone_passes(game)
    assert lost(game, 1) == ["krampus"] and not game.players[1]["out"]
    check(game)


def test_double_loss_when_a_target_challenges_true_coal_and_does_not_block():
    game = table([["elf", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    game.respond(1, "challenge", None, NOW)
    game.choose_loss(1, 1, NOW)
    game.respond(1, "pass", None, NOW)
    assert game.players[1]["out"] and coins(game) == [0, 0, 2] and game.s["bank"] == TOTAL_COINS - 2
    assert game.s["turn"] == 2
    check(game)


def test_double_loss_when_a_bluffed_snowman_is_caught():
    game = table([["elf", "santa"], ["reindeer", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    game.respond(1, "block", "snowman", NOW)
    game.respond(2, "challenge", None, NOW)
    game.choose_loss(1, 0, NOW)
    assert game.players[1]["out"]
    check(game)


def test_target_who_let_it_go_is_not_asked_again_after_a_failed_challenge():
    game = table([["elf", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    game.respond(1, "pass", None, NOW)
    game.respond(2, "challenge", None, NOW)
    game.choose_loss(2, 0, NOW)
    assert game.s["phase"] == "lose" and game.s["losing"]["seat"] == 1


def test_third_player_challenge_settles_before_the_target_blocks():
    game = table([["elf", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[3, 2, 2])
    game.act(0, "coal", 1, NOW)
    game.respond(2, "challenge", None, NOW)
    game.choose_loss(2, 0, NOW)
    assert game.s["window"]["kind"] == "target"
    game.respond(1, "pass", None, NOW)
    assert game.s["phase"] == "lose" and game.s["losing"]["seat"] == 1


def test_reindeer_swap_keeps_the_right_number_and_returns_the_rest():
    deck = ["krampus", "krampus", "reindeer", "snowman", "snowman", "elf", "elf", "santa", "santa"]
    game = table([["reindeer", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]], deck=deck)
    game.act(0, "swap", None, NOW)
    everyone_passes(game)
    assert game.s["phase"] == "swap"
    options = game.s["swap"]["options"]
    assert options[:2] == ["reindeer", "elf"] and len(options) == 4 and len(game.s["deck"]) == 7
    check(game)
    with pytest.raises(CoupError):
        game.choose_swap(0, [2], NOW)
    with pytest.raises(CoupError):
        game.choose_swap(1, [2, 3], NOW)
    game.choose_swap(0, [2, 3], NOW)
    assert [c["role"] for c in game.players[0]["cards"]] == options[2:]
    assert len(game.s["deck"]) == 9 and game.s["turn"] == 1
    check(game)


def test_swap_with_one_card_left_keeps_one():
    game = table([["reindeer", "elf"], ["krampus", "snowman"]])
    game.players[0]["cards"][1]["lost"] = True
    game.act(0, "swap", None, NOW)
    everyone_passes(game)
    assert game.s["swap"]["keep"] == 1 and len(game.s["swap"]["options"]) == 3
    game.choose_swap(0, [1], NOW)
    assert game.players[0]["cards"][1] == {"role": "elf", "lost": True}
    check(game)


def test_naughty_list_costs_seven_and_cannot_be_answered():
    game = table([["elf", "santa"], ["snowman", "krampus"], ["reindeer", "santa"]], coins=[7, 2, 2])
    game.act(0, "naughty", 2, NOW)
    assert game.s["phase"] == "lose" and coins(game)[0] == 0 and game.s["window"] is None
    game.choose_loss(2, 0, NOW)
    assert lost(game, 2) == ["reindeer"] and game.s["turn"] == 1
    check(game)


def test_ten_coins_forces_the_naughty_list():
    game = table([["elf", "santa"], ["snowman", "krampus"]], coins=[10, 2])
    options = {o["kind"]: o for o in game.options(0)}
    assert [k for k, o in options.items() if o["allowed"]] == ["naughty"]
    with pytest.raises(CoupError):
        game.act(0, "income", None, NOW)
    with pytest.raises(CoupError):
        game.act(0, "naughty", 0, NOW)
    game.act(0, "naughty", 1, NOW)
    check(game)


def test_costs_are_checked_and_bluffs_are_marked():
    game = table([["elf", "santa"], ["snowman", "krampus"]], coins=[2, 2])
    options = {o["kind"]: o for o in game.options(0)}
    assert options["coal"]["allowed"] is False and options["naughty"]["allowed"] is False
    assert options["tax"]["bluff"] is False and options["steal"]["bluff"] is True
    assert options["income"]["bluff"] is False and options["aid"]["bluff"] is False


def test_last_player_standing_wins_and_the_tally_counts():
    game = table([["elf", "santa"], ["snowman", "krampus"]], coins=[7, 2])
    game.players[1]["cards"][0]["lost"] = True
    game.act(0, "naughty", 1, NOW)
    assert game.s["phase"] == "over" and game.s["winner"] == 0
    assert game.public(NOW)["wins"] == [{"name": "P0", "n": 1}]
    with pytest.raises(CoupError):
        game.act(1, "income", None, NOW)
    game.again()
    assert game.s["phase"] == "lobby" and len(game.players) == 2
    game.start(NOW)
    check(game)


def test_late_answers_are_refused():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "tax", None, NOW)
    game.respond(1, "pass", None, NOW)
    with pytest.raises(CoupError):
        game.respond(1, "challenge", None, NOW)
    game.respond(2, "pass", None, NOW)
    with pytest.raises(CoupError):
        game.respond(2, "challenge", None, NOW)
    assert coins(game) == [5, 2, 2]


def test_clocks_answer_for_players_who_do_not():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]], respond=10, turn_seconds=60)
    assert game.deadline() == NOW + 60
    assert not game.tick(NOW + 59)
    assert game.tick(NOW + 60)
    assert coins(game) == [3, 2, 2] and game.s["turn"] == 1
    game.act(1, "tax", None, NOW + 61)
    assert game.tick(NOW + 71) and coins(game)[1] == 5
    game.act(2, "naughty", 0, NOW + 72) if game.players[2]["coins"] >= 7 else None
    check(game)


def test_clock_runs_out_on_a_loss_and_a_swap():
    game = table([["reindeer", "elf"], ["krampus", "snowman"]], coins=[2, 7], turn=1, turn_seconds=0)
    assert game.deadline() is None
    game.act(1, "naughty", 0, NOW)
    assert game.tick(NOW + 30) and len(lost(game, 0)) == 1
    game.act(0, "swap", None, NOW + 31) if lost(game, 0) != ["reindeer"] else game.act(0, "income", None, NOW + 31)
    game.tick(NOW + 31 + 12)
    if game.s["phase"] == "swap":
        before = game.s["swap"]["options"][:1]
        game.tick(NOW + 31 + 12 + 45)
        assert [c["role"] for c in game.players[0]["cards"] if not c["lost"]] == before
    check(game)


def test_forced_naughty_list_when_the_clock_runs_out():
    game = table([["santa", "elf"], ["krampus", "snowman"]], coins=[10, 2], turn_seconds=30)
    game.tick(NOW + 30)
    assert coins(game)[0] == 3 and game.s["phase"] == "lose"


def test_host_can_take_out_a_player_at_any_point():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "tax", None, NOW)
    game.remove(0, NOW)
    assert game.players[0]["out"] and game.s["phase"] == "turn" and game.s["turn"] == 1
    check(game)
    game.act(1, "steal", 2, NOW)
    game.respond(2, "pass", None, NOW)
    assert coins(game) == [0, 4, 0]
    game.act(2, "income", None, NOW)
    game.act(1, "aid", None, NOW)
    game.remove(1, NOW)
    assert game.s["phase"] == "over" and game.s["winner"] == 2
    check(game)


def test_views_never_show_hidden_cards():
    game = table([["santa", "elf"], ["krampus", "snowman"], ["reindeer", "santa"]])
    game.act(0, "tax", None, NOW)
    public = game.public(NOW)
    assert all(card["role"] is None for p in public["players"] for card in p["cards"])
    assert "deck" not in public and "key" not in str(public["players"])
    mine = game.private(1, NOW)
    assert [c["role"] for c in mine["cards"]] == ["krampus", "snowman"]
    assert mine["respond"]["challenge"] is True and mine["act"] is None


@pytest.mark.parametrize("seed", range(600))
def test_random_games_always_balance_and_finish(seed):
    rng = random.Random(seed)
    game = Coup(new_table(respond=10, turn=30), random.Random(seed + 1000))
    for index in range(rng.randint(2, 6)):
        game.join(f"k{index}", f"P{index}")
    now = NOW
    game.start(now)
    for _ in range(4000):
        if game.s["phase"] == "over":
            break
        check(game)
        public = game.public(now)
        assert all(card["role"] is None or card["lost"] for p in public["players"] for card in p["cards"])
        now += rng.choice([0.5, 1, 3])
        phase = game.s["phase"]
        try:
            if rng.random() < 0.05:
                game.tick(now + 120)
                continue
            if phase == "turn":
                seat = game.s["turn"]
                allowed = [o for o in game.options(seat) if o["allowed"]]
                choice = rng.choice(allowed)
                targets = [s for s in game.alive_seats() if s != seat]
                game.act(seat, choice["kind"], rng.choice(targets) if choice["target"] else None, now)
            elif phase == "respond":
                seat = rng.choice(game.s["window"]["eligible"])
                options = game.can_respond(seat)
                if not options["pass"]:
                    continue
                pick = rng.random()
                if options["challenge"] and pick < 0.25:
                    game.respond(seat, "challenge", None, now)
                elif options["block"] and pick < 0.45:
                    game.respond(seat, "block", rng.choice(options["block"]), now)
                else:
                    game.respond(seat, "pass", None, now)
            elif phase == "lose":
                seat = game.s["losing"]["seat"]
                game.choose_loss(seat, rng.choice(game.live_cards(seat)), now)
            elif phase == "swap":
                swap = game.s["swap"]
                game.choose_swap(game.s["action"]["actor"], rng.sample(range(len(swap["options"])), swap["keep"]), now)
            if rng.random() < 0.02 and game.s["phase"] not in ("over",):
                victim = rng.randrange(len(game.players))
                if game.alive(victim):
                    game.remove(victim, now)
        except CoupError as error:  # pragma: no cover - a legal random move must never be refused
            raise AssertionError(f"Legal move refused: {error}") from error
    assert game.s["phase"] == "over"
    check(game)
    assert sum(1 for p in game.players if not p["out"]) == 1


def test_every_action_is_described():
    assert set(ACTIONS) == {"income", "aid", "naughty", "tax", "steal", "coal", "swap"}
