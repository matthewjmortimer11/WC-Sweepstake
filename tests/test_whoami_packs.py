"""Who Am I? identity packs."""

from whoami.packs import (
    characters_for_packs,
    normalize_pack_ids,
    pack_label,
    pack_meta,
    words_for_pack,
)


def test_default_pack_is_uk_celebs():
    assert normalize_pack_ids(None) == ["uk_celebs"]
    assert normalize_pack_ids([]) == ["uk_celebs"]


def test_normalize_merges_valid_packs():
    ids = normalize_pack_ids(["marvel", "cartoons", "nope", "marvel"])
    assert ids == ["marvel", "cartoons"]


def test_characters_merge_without_duplicates():
    pool = characters_for_packs(["uk_celebs", "marvel"])
    assert "Ed Sheeran" in pool
    assert "Spider-Man" in pool
    assert len(pool) == len(set(pool))


def test_notorious_pack_has_hitler_and_mao():
    words = words_for_pack("notorious")
    assert "Adolf Hitler" in words
    assert "Mao Zedong" in words


def test_pack_meta_lists_all_selectable():
    meta = pack_meta()
    ids = {p["id"] for p in meta}
    assert "uk_celebs" in ids
    assert "objects" in ids
    assert "marvel" in ids
    assert "cartoons" in ids
    assert "notorious" in ids
    notorious = next(p for p in meta if p["id"] == "notorious")
    assert notorious["tier"] == "mature"


def test_pack_label_single_and_multi():
    assert pack_label(["uk_celebs"]) == "UK Celebs"
    assert "Marvel" in pack_label(["uk_celebs", "marvel", "cartoons", "objects"])


def test_enough_identities_for_typical_game():
    pool = characters_for_packs(["uk_celebs", "objects", "marvel", "cartoons", "notorious"])
    assert len(pool) >= 50


# Each expansion pack can independently serve the maximum supported room size.
EXPANSION_IDS = ["actors", "screen_characters", "gaming_icons", "sport_legends", "famous_brands"]


def test_expansion_packs_have_sixty_new_unique_identities():
    import unicodedata

    def key(word):
        return "".join(c for c in unicodedata.normalize("NFKD", word.casefold()) if c.isalnum())

    old = characters_for_packs(["uk_celebs", "objects", "marvel", "cartoons", "notorious"])
    previous = {key(w) for w in old}
    metadata = {p["id"]: p for p in pack_meta()}
    assert len(metadata) == 10
    for pid in EXPANSION_IDS:
        words = words_for_pack(pid)
        keys = {key(w) for w in words}
        assert len(words) == len(keys) == 60
        assert all(w and w == w.strip() for w in words)
        assert not keys & previous
        previous |= keys
        assert metadata[pid]["count"] == 60
        assert metadata[pid]["tier"] == "family"
        assert metadata[pid]["name"] and metadata[pid]["blurb"]
    assert len(characters_for_packs(EXPANSION_IDS)) == 300


def test_each_expansion_pack_can_deal_a_full_room():
    import random

    from whoami.game import MAX_PLAYERS, Settings, WhoAmIGame

    players = [f"player-{i}" for i in range(MAX_PLAYERS)]
    for pid in EXPANSION_IDS:
        game = WhoAmIGame(settings=Settings(pack_ids=[pid]))
        game.start_game(players, random.Random(12))
        assigned = set(game.char_by_pid.values())
        assert len(assigned) == MAX_PLAYERS
        assert assigned <= set(words_for_pack(pid))
        own = next(card for card in game.view(players[0])["cards"] if card["id"] == players[0])
        assert own["character"] is None and own["hidden"]
