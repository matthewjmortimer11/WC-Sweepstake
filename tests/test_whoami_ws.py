"""Integration tests for Who Am I? HTTP + game logic."""

import base64

import pytest
from starlette.testclient import TestClient

import main
from whoami.manager import manager


@pytest.fixture
def client():
    with TestClient(main.app) as c:
        yield c


def _room_with_players(code: str, n: int = 4):
    room = manager.get(code)
    pids = [f"p{i}" for i in range(1, n + 1)]
    for i, pid in enumerate(pids):
        manager.join(room, pid, f"Player {i + 1}")
        room.players[pid].connected = True
    return room, pids


_TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


def test_create_room(client):
    r = client.post("/whoami/api/rooms")
    assert r.status_code == 200
    assert manager.get(r.json()["code"]) is not None


def test_own_identity_hidden(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 3)
    manager.start_game(room)
    view = room.state_for(pids[0])["room"]["game"]
    own = next(c for c in view["cards"] if c["id"] == room.players[pids[0]].public_id)
    other = next(c for c in view["cards"] if c["id"] == room.players[pids[1]].public_id)
    assert own["hidden"] is True
    assert own["character"] is None
    assert other["hidden"] is False
    assert other["character"]


def test_confirm_then_claim(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 3)
    manager.start_game(room)
    game = room.game
    target, confirmer, _other = pids
    game.confirm_guess(confirmer, target)
    assert game.can_claim(target)
    game.claim_got_it(target)
    assert target in game.claimed


def test_claim_requires_confirmation(client):
    from whoami.game import MoveError

    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 2)
    manager.start_game(room)
    with pytest.raises(MoveError, match="confirm"):
        room.game.claim_got_it(pids[0])


def test_avatar_upload_and_serve(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 1)
    data_url = "data:image/png;base64," + base64.b64encode(_TINY_PNG).decode()
    manager.set_avatar(room, pids[0], data_url)
    r = client.get(f"/whoami/api/rooms/{code}/avatar/{room.players[pids[0]].public_id}")
    assert r.status_code == 200
    assert r.content == _TINY_PNG


def test_variable_player_count(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 5)
    manager.start_game(room)
    assert len(room.game.player_ids) == 5
    assert len(set(room.game.char_by_pid.values())) == 5


def test_own_identity_revealed_after_claim(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 2)
    manager.start_game(room)
    a, b = pids
    room.game.confirm_guess(b, a)
    room.game.claim_got_it(a)
    own = next(c for c in room.state_for(a)["room"]["game"]["cards"] if c["id"] == room.players[a].public_id)
    assert own["hidden"] is False
    assert own["character"]


def test_disconnect_does_not_block_round(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 3)
    manager.start_game(room)
    a, b, c = pids
    room.game.confirm_guess(b, a)
    room.game.claim_got_it(a)
    room.game.confirm_guess(a, b)
    room.game.claim_got_it(b)
    room.players[c].connected = False
    connected = {p.id for p in room.players.values() if p.connected}
    assert room.game.all_claimed(connected)


def test_two_player_start_via_websocket(client):
    import time

    code = client.post("/whoami/api/rooms").json()["code"]
    with client.websocket_connect(f"/whoami/ws/{code}?pid=h1&name=Host") as host, \
         client.websocket_connect(f"/whoami/ws/{code}?pid=h2&name=Guest") as guest:
        host.receive_json()
        host.receive_json()
        guest.receive_json()
        guest.receive_json()
        host.receive_json()
        host.send_json({"type": "start"})
        time.sleep(0.05)
        playing = None
        for _ in range(8):
            msg = host.receive_json()
            if msg.get("type") == "state" and msg["room"]["game"]["status"] == "playing":
                playing = msg
                break
        assert playing is not None
        assert len(playing["room"]["game"]["playerIds"]) == 2


def test_mid_game_join_blocked(client):
    from whoami.game import MoveError

    code = client.post("/whoami/api/rooms").json()["code"]
    room, _ = _room_with_players(code, 2)
    manager.start_game(room)
    with pytest.raises(MoveError, match="in progress"):
        manager.join(room, "newbie", "Latecomer")


def test_reconnect_blocked_if_missed_round(client):
    from whoami.game import MoveError

    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 3)
    room.players[pids[2]].connected = False
    manager.start_game(room)
    assert pids[2] not in room.game.player_ids
    with pytest.raises(MoveError, match="already started"):
        manager.join(room, pids[2], "Player 3")


def test_unconfirm_guess(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    room, pids = _room_with_players(code, 2)
    manager.start_game(room)
    a, b = pids
    room.game.confirm_guess(b, a)
    assert room.game.can_claim(a)
    room.game.unconfirm_guess(b, a)
    assert not room.game.can_claim(a)


def test_deal_uses_selected_packs():
    import random

    from whoami.game import Settings, WhoAmIGame
    from whoami.packs import words_for_pack

    marvel = set(words_for_pack("marvel"))
    game = WhoAmIGame(settings=Settings(pack_ids=["marvel"]))
    game.start_game(["a", "b"], random.Random(0))
    for pid in ("a", "b"):
        assert game.char_by_pid[pid] in marvel


def test_settings_pack_change_in_lobby(client):
    code = client.post("/whoami/api/rooms", json={"packIds": ["uk_celebs"]}).json()["code"]
    room, pids = _room_with_players(code, 1)
    host_id = pids[0]
    for p in room.players.values():
        p.is_host = p.id == host_id
    from whoami.router import _dispatch
    _dispatch(room, room.players[host_id], "settings", {"settings": {"packIds": ["cartoons", "marvel"]}})
    assert room.settings.pack_ids == ["cartoons", "marvel"]
    state = room.state_for(host_id)
    assert state["room"]["settings"]["packIds"] == ["cartoons", "marvel"]
    assert state["room"]["settings"]["identityCount"] > 0


def test_start_blocked_when_pool_too_small(client):
    from whoami.game import MAX_PLAYERS, MoveError
    from whoami.packs import PACKS, characters_for_packs

    # Use the smallest pack and field one more player than it has identities,
    # so the guard trips regardless of how the rosters grow over time.
    smallest = min(PACKS, key=lambda pid: len(PACKS[pid]["words"]))
    pool = len(characters_for_packs([smallest]))
    players = pool + 1
    assert players <= MAX_PLAYERS, (
        f"smallest pack {smallest!r} ({pool}) is too big to outnumber under "
        f"MAX_PLAYERS={MAX_PLAYERS}"
    )

    code = client.post("/whoami/api/rooms", json={"packIds": [smallest]}).json()["code"]
    room, pids = _room_with_players(code, players)
    with pytest.raises(MoveError, match="Not enough identities"):
        manager.start_game(room)


def test_public_ids_do_not_expose_reconnect_keys_and_confirmations_work(client):
    import json
    from whoami.game import MoveError
    from whoami.router import _dispatch

    code = client.post("/whoami/api/rooms", json={"packIds": ["gaming_icons"]}).json()["code"]
    room = manager.get(code)
    private_a, private_b = "private-host-unique-key", "private-guest-unique-key"
    host = manager.join(room, private_a, "Host")
    guest = manager.join(room, private_b, "Guest")
    manager.start_game(room)
    snapshot = room.state_for(private_a)
    encoded = json.dumps(snapshot)
    assert private_a not in encoded and private_b not in encoded
    assert snapshot["you"]["id"] == host.public_id
    assert {p["id"] for p in snapshot["room"]["players"]} == {host.public_id, guest.public_id}
    assert {p["id"] for p in snapshot["room"]["game"]["cards"]} == {host.public_id, guest.public_id}
    with pytest.raises(MoveError, match="Invalid reconnect key"):
        manager.join(room, host.public_id, "Other")
    _dispatch(room, host, "confirmGuess", {"playerId": guest.public_id})
    assert room.game.can_claim(private_b)
    _dispatch(room, guest, "claimGotIt", {})
    assert room.game.char_by_pid[private_b] == next(
        card["character"] for card in room.state_for(private_b)["room"]["game"]["cards"]
        if card["id"] == guest.public_id
    )


def test_replaced_socket_cannot_disconnect_current_host(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    url = f"/whoami/ws/{code}?pid=reconnecting-host&name=Host"
    with client.websocket_connect(url) as old:
        old.receive_json()  # hello
        first = old.receive_json()
        public_id = first["you"]["id"]
        with client.websocket_connect(url) as new:
            new.receive_json()
            state = new.receive_json()
            assert state["you"]["id"] == public_id
            old.close()
            new.send_json({"type": "rename", "name": "Host returned"})
            # The close from the superseded socket must not turn the new
            # connection offline or transfer its host flag.
            for _ in range(4):
                state = new.receive_json()
                if state.get("you", {}).get("name") == "Host returned":
                    break
            assert state["you"]["name"] == "Host returned"
            assert state["you"]["isHost"]
            assert next(p for p in state["room"]["players"] if p["id"] == public_id)["connected"]
            assert manager.get(code).players["reconnecting-host"].connected


def test_join_empty_room_reassigns_departed_host():
    from whoami.manager import Manager

    m = Manager()
    room = m.create_room()
    old = m.join(room, "old", "Previous")
    old.connected = False
    new = m.join(room, "new", "New")
    assert new.is_host and room.host_id == "new"
    assert not old.is_host


def test_invalid_settings_get_error_without_socket_disconnect(client):
    code = client.post("/whoami/api/rooms").json()["code"]
    with client.websocket_connect(f"/whoami/ws/{code}?pid=bad-settings-test&name=Host") as host:
        host.receive_json()
        host.receive_json()
        host.send_json({"type": "settings", "settings": {"packIds": 42}})
        assert host.receive_json()["type"] == "error"
        host.send_json({"type": "settings", "settings": {"packIds": ["actors", "famous_brands"]}})
        assert host.receive_json()["room"]["settings"]["packIds"] == ["actors", "famous_brands"]


def test_new_round_requires_two_connected_players():
    import random
    from whoami.game import MoveError, WhoAmIGame

    game = WhoAmIGame()
    game.start_game(["a", "b"], random.Random(1))
    game.confirm_guess("b", "a")
    game.claim_got_it("a")
    with pytest.raises(MoveError, match="at least 2 connected"):
        game.new_round(random.Random(2), {"a"})
    assert game.claimed == {"a"}
