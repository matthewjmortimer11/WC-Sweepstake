"""Unusual Christmas quiz — shoutable deep cuts for a party night.

Sources mined for least-common, fun multiple-choice rounds:
- trivia near me hard Christmas MC
- quiz trivia games unusual Christmas
- world Christmas traditions rounds
"""

from __future__ import annotations

PACK_ID = "christmas-unusual-2026-v3"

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
    {
        "id": "christmas-ban",
        "text": "England banned Christmas festivities in 1647. When did the ban end?",
        "options": [
            {"id": "a", "text": "1653"},
            {"id": "b", "text": "1658"},
            {"id": "c", "text": "1660"},
            {"id": "d", "text": "1688"},
        ],
        "correct": "c",
        "payoff": "1660 — Charles II restored, and Christmas came back with him.",
    },
    {
        "id": "nicholas-bari",
        "text": "In 1087, sailors moved Saint Nicholas’s relics to which Italian port?",
        "options": [
            {"id": "a", "text": "Naples"},
            {"id": "b", "text": "Bari"},
            {"id": "c", "text": "Genoa"},
            {"id": "d", "text": "Palermo"},
        ],
        "correct": "b",
        "payoff": "Bari — still home to his basilica.",
    },
    {
        "id": "christmas-island",
        "text": "The Pacific atoll Cook named Christmas Island in 1777 now belongs to which country?",
        "options": [
            {"id": "a", "text": "Australia"},
            {"id": "b", "text": "Fiji"},
            {"id": "c", "text": "Tonga"},
            {"id": "d", "text": "Kiribati"},
        ],
        "correct": "d",
        "payoff": "Kiribati — Kiritimati, if you’re being precise.",
    },
    {
        "id": "adeste-fideles",
        "text": "‘O Come, All Ye Faithful’ was first written in Latin under what title?",
        "options": [
            {"id": "a", "text": "Gaudete"},
            {"id": "b", "text": "Adeste Fideles"},
            {"id": "c", "text": "Veni Emmanuel"},
            {"id": "d", "text": "Puer Natus"},
        ],
        "correct": "b",
        "payoff": "Adeste Fideles — joyful and triumphant, eventually.",
    },
    {
        "id": "bleak-midwinter",
        "text": "Who wrote the words of ‘In the Bleak Midwinter’?",
        "options": [
            {"id": "a", "text": "Elizabeth Barrett Browning"},
            {"id": "b", "text": "Alfred Tennyson"},
            {"id": "c", "text": "Emily Brontë"},
            {"id": "d", "text": "Christina Rossetti"},
        ],
        "correct": "d",
        "payoff": "Christina Rossetti — Holst set it later.",
    },
    {
        "id": "christmas-truce",
        "text": "In what year did British and German soldiers hold the unofficial Christmas Truce?",
        "options": [
            {"id": "a", "text": "1914"},
            {"id": "b", "text": "1915"},
            {"id": "c", "text": "1916"},
            {"id": "d", "text": "1918"},
        ],
        "correct": "a",
        "payoff": "1914 — football in no man’s land, briefly.",
    },
    {
        "id": "henry-cole",
        "text": "Who commissioned the first commercial Christmas card, in 1843?",
        "options": [
            {"id": "a", "text": "Henry Cole"},
            {"id": "b", "text": "Charles Dickens"},
            {"id": "c", "text": "Prince Albert"},
            {"id": "d", "text": "Rowland Hill"},
        ],
        "correct": "a",
        "payoff": "Henry Cole — too busy to write letters, so he printed a card.",
    },
    {
        "id": "silent-night",
        "text": "Silent Night was first performed on Christmas Eve 1818 in which country?",
        "options": [
            {"id": "a", "text": "Germany"},
            {"id": "b", "text": "Switzerland"},
            {"id": "c", "text": "Austria"},
            {"id": "d", "text": "Poland"},
        ],
        "correct": "c",
        "payoff": "Austria — Oberndorf, Mohr and Gruber, guitar and all.",
    },
    {
        "id": "pandoro",
        "text": "Pandoro, the tall star-shaped Christmas cake, comes from which Italian city?",
        "options": [
            {"id": "a", "text": "Milan"},
            {"id": "b", "text": "Verona"},
            {"id": "c", "text": "Naples"},
            {"id": "d", "text": "Florence"},
        ],
        "correct": "b",
        "payoff": "Verona — powdered sugar like Alpine snow.",
    },
    {
        "id": "pfeffernusse",
        "text": "The German Christmas cookie Pfeffernüsse translates as what?",
        "options": [
            {"id": "a", "text": "Pepper nuts"},
            {"id": "b", "text": "Spice drops"},
            {"id": "c", "text": "Honey bites"},
            {"id": "d", "text": "Ginger stars"},
        ],
        "correct": "a",
        "payoff": "Pepper nuts — small, spicy, dangerously moreish.",
    },
    {
        "id": "oplatek",
        "text": "Before Christmas Eve supper, Polish families share a thin wafer called what?",
        "options": [
            {"id": "a", "text": "Babka"},
            {"id": "b", "text": "Opłatek"},
            {"id": "c", "text": "Pączki"},
            {"id": "d", "text": "Kielbasa"},
        ],
        "correct": "b",
        "payoff": "Opłatek — break, share, wish well.",
    },
    {
        "id": "reveillon",
        "text": "What do French families call their long Christmas Eve feast?",
        "options": [
            {"id": "a", "text": "Galette"},
            {"id": "b", "text": "Soirée"},
            {"id": "c", "text": "Cassoulet"},
            {"id": "d", "text": "Réveillon"},
        ],
        "correct": "d",
        "payoff": "Réveillon — from ‘waking up’, then staying up.",
    },
    {
        "id": "thomas-nast",
        "text": "Which cartoonist’s Harper’s Weekly drawings helped shape the American Santa?",
        "options": [
            {"id": "a", "text": "Thomas Nast"},
            {"id": "b", "text": "Norman Rockwell"},
            {"id": "c", "text": "Haddon Sundblom"},
            {"id": "d", "text": "Charles Dana Gibson"},
        ],
        "correct": "a",
        "payoff": "Thomas Nast — red suit, workshop, the works.",
    },
    {
        "id": "yes-virginia",
        "text": "Which New York newspaper ran ‘Yes, Virginia, there is a Santa Claus’ in 1897?",
        "options": [
            {"id": "a", "text": "The Sun"},
            {"id": "b", "text": "The New York Times"},
            {"id": "c", "text": "The New York Herald"},
            {"id": "d", "text": "The New York Tribune"},
        ],
        "correct": "a",
        "payoff": "The Sun — still the most reprinted editorial in English.",
    },
    {
        "id": "sinterklaas-horse",
        "text": "Dutch children leave a carrot or hay in their shoes for Sinterklaas’s what?",
        "options": [
            {"id": "a", "text": "Reindeer"},
            {"id": "b", "text": "Camel"},
            {"id": "c", "text": "Horse"},
            {"id": "d", "text": "Goat"},
        ],
        "correct": "c",
        "payoff": "Horse — Amerigo, traditionally, not a reindeer in sight.",
    },
    {
        "id": "love-actually-jump",
        "text": "In Love Actually, the PM dances in Number 10 to which song?",
        "options": [
            {"id": "a", "text": "Jump — Pointer Sisters"},
            {"id": "b", "text": "Christmas Wrapping"},
            {"id": "c", "text": "Fairytale of New York"},
            {"id": "d", "text": "All I Want for Christmas Is You"},
        ],
        "correct": "a",
        "payoff": "Jump — Hugh Grant, empty hallway, no notes.",
    },
]


def _validate_pack() -> None:
    seen: set[str] = set()
    for question in QUESTIONS:
        assert question["id"] not in seen, question["id"]
        seen.add(question["id"])
        ids = [option["id"] for option in question["options"]]
        assert ids == ["a", "b", "c", "d"], question["id"]
        assert question["correct"] in ids, question["id"]
        assert len(question["text"]) <= 140, question["id"]
        assert all(len(option["text"]) <= 48 for option in question["options"]), question["id"]


_validate_pack()


def pack() -> dict:
    return {"id": PACK_ID, "questions": QUESTIONS}


def question_at(index: int) -> dict:
    return QUESTIONS[index]


def question_count() -> int:
    return len(QUESTIONS)
