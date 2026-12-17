"""Unusual Christmas quiz — stolen from the deep cuts of online pub quizzes.

Sources mined for least-common, shoutable rounds:
- trivia near me hard Christmas MC
- quiz trivia games unusual Christmas
- world Christmas traditions rounds
"""

from __future__ import annotations

PACK_ID = "christmas-unusual-2026"

QUESTIONS: list[dict] = [
    {
        "id": "radish-night",
        "text": "Every 23 December, Oaxaca’s Night of the Radishes carves nativity scenes from what?",
        "options": [
            {"id": "a", "text": "Pumpkins"},
            {"id": "b", "text": "Ice"},
            {"id": "c", "text": "Radishes"},
            {"id": "d", "text": "Chocolate"},
        ],
        "correct": "c",
        "payoff": "Radishes — Noche de Rábanos, and somehow the whole city turns up.",
    },
    {
        "id": "norad-sears",
        "text": "NORAD’s Santa tracker began when a store ad’s phone number rang a military command centre. Which store?",
        "options": [
            {"id": "a", "text": "Macy’s"},
            {"id": "b", "text": "Sears"},
            {"id": "c", "text": "Gimbels"},
            {"id": "d", "text": "Montgomery Ward"},
        ],
        "correct": "b",
        "payoff": "Sears — a misprinted Santa hotline that NORAD never hung up.",
    },
    {
        "id": "ukraine-webs",
        "text": "In Ukraine, people hang fake spider webs on the tree instead of what?",
        "options": [
            {"id": "a", "text": "Candy canes"},
            {"id": "b", "text": "Tinsel"},
            {"id": "c", "text": "Fairy lights"},
            {"id": "d", "text": "Baubles"},
        ],
        "correct": "b",
        "payoff": "Tinsel — a poor family’s spiders decorated the tree; luck followed.",
    },
    {
        "id": "japan-kfc",
        "text": "Which fast-food chain is a traditional Christmas meal in Japan?",
        "options": [
            {"id": "a", "text": "McDonald’s"},
            {"id": "b", "text": "Burger King"},
            {"id": "c", "text": "KFC"},
            {"id": "d", "text": "Pizza Hut"},
        ],
        "correct": "c",
        "payoff": "KFC — book weeks ahead or you’re queuing in the cold.",
    },
    {
        "id": "venezuela-skate",
        "text": "In which country do cities shut main streets so people can rollerskate on Christmas Eve?",
        "options": [
            {"id": "a", "text": "Colombia"},
            {"id": "b", "text": "Venezuela"},
            {"id": "c", "text": "Chile"},
            {"id": "d", "text": "Portugal"},
        ],
        "correct": "b",
        "payoff": "Venezuela — Caracas clears the roads for midnight mass on wheels.",
    },
    {
        "id": "iceland-potatoes",
        "text": "In Iceland, naughty children risk finding what in their shoes?",
        "options": [
            {"id": "a", "text": "Coal"},
            {"id": "b", "text": "Rotting potatoes"},
            {"id": "c", "text": "A birch switch"},
            {"id": "d", "text": "Wet wool socks"},
        ],
        "correct": "b",
        "payoff": "Rotting potatoes — courtesy of the Yule Lads’ darker moods.",
    },
    {
        "id": "befana",
        "text": "What is the name of Italy’s Christmas witch who delivers gifts on Epiphany Eve?",
        "options": [
            {"id": "a", "text": "Krampus"},
            {"id": "b", "text": "Perchta"},
            {"id": "c", "text": "La Befana"},
            {"id": "d", "text": "Frau Holle"},
        ],
        "correct": "c",
        "payoff": "La Befana — broomstick, soot, and a bag of sweets (or coal).",
    },
    {
        "id": "norway-broom",
        "text": "What do Norwegians traditionally hide before Christmas to keep witches from flying?",
        "options": [
            {"id": "a", "text": "Hats"},
            {"id": "b", "text": "Brooms"},
            {"id": "c", "text": "Shoes"},
            {"id": "d", "text": "Keys"},
        ],
        "correct": "b",
        "payoff": "Brooms — no transport, no midwinter mischief.",
    },
    {
        "id": "apollo-genesis",
        "text": "On Christmas Eve 1968, Apollo 8’s crew read aloud from which book of the Bible while orbiting the Moon?",
        "options": [
            {"id": "a", "text": "Psalms"},
            {"id": "b", "text": "Luke"},
            {"id": "c", "text": "Genesis"},
            {"id": "d", "text": "Exodus"},
        ],
        "correct": "c",
        "payoff": "Genesis — “In the beginning…” broadcast back to Earth.",
    },
    {
        "id": "gavle-goat",
        "text": "Which country builds a giant straw goat in town each year — often doomed to arson?",
        "options": [
            {"id": "a", "text": "Norway"},
            {"id": "b", "text": "Finland"},
            {"id": "c", "text": "Denmark"},
            {"id": "d", "text": "Sweden"},
        ],
        "correct": "d",
        "payoff": "Sweden — the Gävle Goat, Christmas’s most flammable celebrity.",
    },
    {
        "id": "schmutzli",
        "text": "Schmutzli is Saint Nicholas’s soot-faced companion. Where is he from?",
        "options": [
            {"id": "a", "text": "Austria"},
            {"id": "b", "text": "Switzerland"},
            {"id": "c", "text": "Belgium"},
            {"id": "d", "text": "Germany"},
        ],
        "correct": "b",
        "payoff": "Switzerland — Samichlaus brings the gifts; Schmutzli brings the side-eye.",
    },
    {
        "id": "caganer",
        "text": "In a Catalan nativity scene, what is the cheeky ‘caganer’ figure doing?",
        "options": [
            {"id": "a", "text": "Sleeping"},
            {"id": "b", "text": "Pooping"},
            {"id": "c", "text": "Stealing a sheep"},
            {"id": "d", "text": "Playing the bagpipes"},
        ],
        "correct": "b",
        "payoff": "Pooping — for luck and a good harvest. Really.",
    },
]


def pack() -> dict:
    return {"id": PACK_ID, "questions": QUESTIONS}


def question_at(index: int) -> dict:
    return QUESTIONS[index]


def question_count() -> int:
    return len(QUESTIONS)
