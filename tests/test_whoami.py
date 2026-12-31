"""The Who Am I? party game (/whoami)."""

import pytest
from starlette.testclient import TestClient

import main


@pytest.fixture
def client():
    with TestClient(main.app) as c:
        yield c


def test_whoami_page_served(client):
    r = client.get("/whoami")
    assert r.status_code == 200
    assert "Who Am I?" in r.text


def test_whoami_has_game_surface(client):
    t = client.get("/whoami").text
    assert "/whoami/assets/app.js" in t
    js = client.get("/whoami/assets/app.js").text
    for marker in (
        "Create room", "Share game link", "confirmGuess", "claimGotIt",
        "They got it!", "I got it!", "Change photo", "newRound",
        "packToggleGrid", "Identity packs", "/whoami/api/packs", "identityCount",
        "renderLocal", "#/local", "One phone",
    ):
        assert marker in js, f"missing Who Am I? JS marker: {marker!r}"


def test_whoami_has_multiplayer_api(client):
    r = client.post("/whoami/api/rooms", json={"packIds": ["uk_celebs", "marvel"]})
    assert r.status_code == 200
    body = r.json()
    assert "code" in body
    assert body.get("packIds") == ["uk_celebs", "marvel"]


def test_whoami_packs_api(client):
    r = client.get("/whoami/api/packs")
    assert r.status_code == 200
    packs = r.json()["packs"]
    ids = {p["id"] for p in packs}
    assert "uk_celebs" in ids
    assert "notorious" in ids


def test_character_pool_api(client):
    r = client.get("/whoami/api/character-pool?packIds=marvel")
    assert r.status_code == 200
    body = r.json()
    assert body["packIds"] == ["marvel"]
    assert "Spider-Man" in body["characters"]
    assert body["count"] == len(body["characters"])


def test_games_hub_lists_all_party_games(client):
    t = client.get("/games").text
    for marker in ("Who Am I?", "Cipher", "Imposter", "Dial", "Charades", 'href="/whoami"'):
        assert marker in t, f"missing games hub marker: {marker!r}"


def test_expansion_packs_are_available_in_local_and_online_modes(client):
    from whoami.packs import words_for_pack

    new_ids = ["actors", "screen_characters", "gaming_icons", "sport_legends", "famous_brands"]
    metadata = {p["id"]: p for p in client.get("/whoami/api/packs").json()["packs"]}
    assert all(metadata[pid]["count"] == 60 for pid in new_ids)

    response = client.get("/whoami/api/character-pool", params={"packIds": ",".join(new_ids)})
    assert response.status_code == 200
    pool = response.json()
    assert pool["packIds"] == new_ids
    expected = {word for pid in new_ids for word in words_for_pack(pid)}
    assert pool["count"] == len(expected) == 300
    assert set(pool["characters"]) == expected

    response = client.post("/whoami/api/rooms", json={"packIds": new_ids})
    assert response.status_code == 200
    assert response.json()["packIds"] == new_ids
    assert response.json()["packName"] == "Film & TV Stars + Film & TV Characters + Gaming Icons +2"
