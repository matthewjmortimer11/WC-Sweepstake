"""Curated Christmas in Edinburgh quiz pack for the shared TV."""

from __future__ import annotations

PACK_ID = "christmas-edinburgh-2026"

QUESTIONS: list[dict] = [
    {
        "id": "market-east",
        "text": "Which Christmas market sits at the east end of Princes Street?",
        "options": [
            {"id": "a", "text": "Edinburgh Christmas Market"},
            {"id": "b", "text": "Stockbridge Market"},
            {"id": "c", "text": "Farmers’ Market"},
            {"id": "d", "text": "Castlehill Fayre"},
        ],
        "correct": "a",
        "payoff": "The big one by the Scott Monument — lights, stalls, and a long queue for mulled wine.",
    },
    {
        "id": "hogmanay",
        "text": "What do Scots traditionally call New Year’s Eve?",
        "options": [
            {"id": "a", "text": "Burns Night"},
            {"id": "b", "text": "Hogmanay"},
            {"id": "c", "text": "Yule"},
            {"id": "d", "text": "St Andrew’s Eve"},
        ],
        "correct": "b",
        "payoff": "Hogmanay — then first-footing with a lump of coal if you’re doing it properly.",
    },
    {
        "id": "santa-snack",
        "text": "What should you leave out for Santa in this house?",
        "options": [
            {"id": "a", "text": "Milk and a mince pie"},
            {"id": "b", "text": "Irn-Bru and a Tunnock’s"},
            {"id": "c", "text": "A Ready Salted and a lager"},
            {"id": "d", "text": "Nothing — he brings his own"},
        ],
        "correct": "a",
        "payoff": "Classic milk and a mince pie. The reindeer can negotiate separately.",
    },
    {
        "id": "fake-number-one",
        "text": "Which of these was never a UK Christmas number one?",
        "options": [
            {"id": "a", "text": "Bohemian Rhapsody — Queen"},
            {"id": "b", "text": "Merry Xmas Everybody — Slade"},
            {"id": "c", "text": "Last Christmas — Wham!"},
            {"id": "d", "text": "Fairytale of New York — The Pogues"},
        ],
        "correct": "d",
        "payoff": "Fairytale topped out at number two. Wham! finally got there decades later.",
    },
    {
        "id": "castle-view",
        "text": "From Princes Street Gardens, which fortress looms over the Christmas lights?",
        "options": [
            {"id": "a", "text": "Stirling Castle"},
            {"id": "b", "text": "Edinburgh Castle"},
            {"id": "c", "text": "Blackness Castle"},
            {"id": "d", "text": "Tantallon Castle"},
        ],
        "correct": "b",
        "payoff": "Edinburgh Castle — the backdrop on every postcard and every slightly cold night out.",
    },
    {
        "id": "first-footing",
        "text": "In first-footing tradition, what should the first visitor after midnight ideally bring?",
        "options": [
            {"id": "a", "text": "Salt, coal, and shortbread"},
            {"id": "b", "text": "A Christmas cracker"},
            {"id": "c", "text": "A sprig of mistletoe"},
            {"id": "d", "text": "A new calendar"},
        ],
        "correct": "a",
        "payoff": "Salt, coal, and something to eat — prosperity, warmth, and not going hungry.",
    },
    {
        "id": "advent",
        "text": "How many doors does a traditional Advent calendar have?",
        "options": [
            {"id": "a", "text": "12"},
            {"id": "b", "text": "24"},
            {"id": "c", "text": "25"},
            {"id": "d", "text": "31"},
        ],
        "correct": "b",
        "payoff": "Twenty-four — one a day through to Christmas Eve.",
    },
    {
        "id": "royal-mile",
        "text": "The Royal Mile runs between which two landmarks?",
        "options": [
            {"id": "a", "text": "Castle and Holyrood"},
            {"id": "b", "text": "Waverley and Haymarket"},
            {"id": "c", "text": "Arthur’s Seat and Calton Hill"},
            {"id": "d", "text": "Dean Village and Leith"},
        ],
        "correct": "a",
        "payoff": "Edinburgh Castle at one end, the Palace of Holyroodhouse at the other.",
    },
    {
        "id": "mistletoe",
        "text": "Kissing under mistletoe is meant to bring what?",
        "options": [
            {"id": "a", "text": "Good luck for the new year"},
            {"id": "b", "text": "An end to winter"},
            {"id": "c", "text": "A free round of drinks"},
            {"id": "d", "text": "Forgiveness for burnt roasties"},
        ],
        "correct": "a",
        "payoff": "Good luck — and a slightly awkward pause at every office party.",
    },
    {
        "id": "party-drink",
        "text": "On this party’s TV, what opens on a schedule so guests can order?",
        "options": [
            {"id": "a", "text": "The drinks menu"},
            {"id": "b", "text": "The coat check"},
            {"id": "c", "text": "The taxi rank"},
            {"id": "d", "text": "The karaoke list"},
        ],
        "correct": "a",
        "payoff": "The drinks menu — scan the QR, don’t shout across the room.",
    },
]


def pack() -> dict:
    return {"id": PACK_ID, "questions": QUESTIONS}


def question_at(index: int) -> dict:
    return QUESTIONS[index]


def question_count() -> int:
    return len(QUESTIONS)
