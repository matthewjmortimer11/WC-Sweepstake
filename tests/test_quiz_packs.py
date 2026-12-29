"""Curated quiz banks — pack choice and Mayhem easy deck."""


def test_mayhem_pack_has_ten_rounds():
    from party.quiz_pack_mayhem import PACK_ID, QUESTIONS, ROUND_COUNT, ROUND_SIZE

    assert PACK_ID.startswith("christmas-mayhem")
    assert len(QUESTIONS) == ROUND_COUNT * ROUND_SIZE == 100


import pytest

from tests.test_christmas_party import browser, pair, provision, sign_in


@pytest.mark.asyncio
async def test_pack_choice_isolated_banks(client, monkeypatch):
    await provision(monkeypatch)
    async with browser() as host, browser() as tv:
        await sign_in(host)
        await pair(host, tv)
        host_path = "/christmas/api/host/christmas"
        switched = await host.put(host_path + "/quiz/pack", json={"pack": "mayhem"})
        assert switched.status_code == 200, switched.text
        bank = switched.json()["bank"]
        assert bank["pack"] == "mayhem"
        assert bank["title"] == "Mayhem · nice & easy"
        assert bank["roundsTotal"] == 10
        opened = await host.post(host_path + "/quiz")
        assert opened.status_code == 201, opened.text
        quiz = opened.json()
        assert quiz["packKicker"] == "Mayhem quiz"
        from party.quiz_pack_mayhem import round_question_ids

        assert quiz["question"]["id"] == round_question_ids(1)[0]
        quiz_id = quiz["id"]
        assert (await host.post(f"{host_path}/quiz/{quiz_id}/dismiss")).status_code == 200
        back = await host.put(host_path + "/quiz/pack", json={"pack": "unusual"})
        assert back.json()["bank"]["pack"] == "unusual"