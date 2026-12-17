"""Unusual Christmas quiz — 10 rounds of 10 for a party night."""

from __future__ import annotations

PACK_ID = "christmas-unusual-2026-v4"
ROUND_COUNT = 10
ROUND_SIZE = 10
PRACTICE_SIZE = 3

QUESTIONS: list[dict] = [
    {
        "id": 'radish-night',
        "round": 1,
        "text": 'Every 23 December, Oaxaca’s Night of the Radishes carves nativity scenes from what?',
        "options": [
            {"id": "a", "text": 'Pumpkins'},
            {"id": "b", "text": 'Ice'},
            {"id": "c", "text": 'Radishes'},
            {"id": "d", "text": 'Chocolate'},
        ],
        "correct": 'c',
        "payoff": 'Radishes — Noche de Rábanos, and somehow the whole city turns up.',
    },
    {
        "id": 'norad-sears',
        "round": 1,
        "text": 'NORAD’s Santa tracker began when a store ad’s phone number rang a military command centre. Which store?',
        "options": [
            {"id": "a", "text": 'Macy’s'},
            {"id": "b", "text": 'Sears'},
            {"id": "c", "text": 'Gimbels'},
            {"id": "d", "text": 'Montgomery Ward'},
        ],
        "correct": 'b',
        "payoff": 'Sears — a misprinted Santa hotline that NORAD never hung up.',
    },
    {
        "id": 'ukraine-webs',
        "round": 1,
        "text": 'In Ukraine, people hang fake spider webs on the tree instead of what?',
        "options": [
            {"id": "a", "text": 'Candy canes'},
            {"id": "b", "text": 'Tinsel'},
            {"id": "c", "text": 'Fairy lights'},
            {"id": "d", "text": 'Baubles'},
        ],
        "correct": 'b',
        "payoff": 'Tinsel — a poor family’s spiders decorated the tree; luck followed.',
    },
    {
        "id": 'japan-kfc',
        "round": 1,
        "text": 'Which fast-food chain is a traditional Christmas meal in Japan?',
        "options": [
            {"id": "a", "text": 'McDonald’s'},
            {"id": "b", "text": 'Burger King'},
            {"id": "c", "text": 'KFC'},
            {"id": "d", "text": 'Pizza Hut'},
        ],
        "correct": 'c',
        "payoff": 'KFC — book weeks ahead or you’re queuing in the cold.',
    },
    {
        "id": 'venezuela-skate',
        "round": 1,
        "text": 'In which country do cities shut main streets so people can rollerskate on Christmas Eve?',
        "options": [
            {"id": "a", "text": 'Colombia'},
            {"id": "b", "text": 'Venezuela'},
            {"id": "c", "text": 'Chile'},
            {"id": "d", "text": 'Portugal'},
        ],
        "correct": 'b',
        "payoff": 'Venezuela — Caracas clears the roads for midnight mass on wheels.',
    },
    {
        "id": 'iceland-potatoes',
        "round": 1,
        "text": 'In Iceland, naughty children risk finding what in their shoes?',
        "options": [
            {"id": "a", "text": 'Coal'},
            {"id": "b", "text": 'Rotting potatoes'},
            {"id": "c", "text": 'A birch switch'},
            {"id": "d", "text": 'Wet wool socks'},
        ],
        "correct": 'b',
        "payoff": 'Rotting potatoes — courtesy of the Yule Lads’ darker moods.',
    },
    {
        "id": 'befana',
        "round": 1,
        "text": 'What is the name of Italy’s Christmas witch who delivers gifts on Epiphany Eve?',
        "options": [
            {"id": "a", "text": 'Krampus'},
            {"id": "b", "text": 'Perchta'},
            {"id": "c", "text": 'La Befana'},
            {"id": "d", "text": 'Frau Holle'},
        ],
        "correct": 'c',
        "payoff": 'La Befana — broomstick, soot, and a bag of sweets (or coal).',
    },
    {
        "id": 'norway-broom',
        "round": 1,
        "text": 'What do Norwegians traditionally hide before Christmas to keep witches from flying?',
        "options": [
            {"id": "a", "text": 'Hats'},
            {"id": "b", "text": 'Brooms'},
            {"id": "c", "text": 'Shoes'},
            {"id": "d", "text": 'Keys'},
        ],
        "correct": 'b',
        "payoff": 'Brooms — no transport, no midwinter mischief.',
    },
    {
        "id": 'apollo-genesis',
        "round": 1,
        "text": 'On Christmas Eve 1968, Apollo 8’s crew read aloud from which book of the Bible while orbiting the Moon?',
        "options": [
            {"id": "a", "text": 'Psalms'},
            {"id": "b", "text": 'Luke'},
            {"id": "c", "text": 'Genesis'},
            {"id": "d", "text": 'Exodus'},
        ],
        "correct": 'c',
        "payoff": 'Genesis — “In the beginning…” broadcast back to Earth.',
    },
    {
        "id": 'gavle-goat',
        "round": 1,
        "text": 'Which country builds a giant straw goat in town each year — often doomed to arson?',
        "options": [
            {"id": "a", "text": 'Norway'},
            {"id": "b", "text": 'Finland'},
            {"id": "c", "text": 'Denmark'},
            {"id": "d", "text": 'Sweden'},
        ],
        "correct": 'd',
        "payoff": 'Sweden — the Gävle Goat, Christmas’s most flammable celebrity.',
    },
    {
        "id": 'schmutzli',
        "round": 2,
        "text": 'Schmutzli is Saint Nicholas’s soot-faced companion. Where is he from?',
        "options": [
            {"id": "a", "text": 'Austria'},
            {"id": "b", "text": 'Switzerland'},
            {"id": "c", "text": 'Belgium'},
            {"id": "d", "text": 'Germany'},
        ],
        "correct": 'b',
        "payoff": 'Switzerland — Samichlaus brings the gifts; Schmutzli brings the side-eye.',
    },
    {
        "id": 'caganer',
        "round": 2,
        "text": 'In a Catalan nativity scene, what is the cheeky ‘caganer’ figure doing?',
        "options": [
            {"id": "a", "text": 'Sleeping'},
            {"id": "b", "text": 'Pooping'},
            {"id": "c", "text": 'Stealing a sheep'},
            {"id": "d", "text": 'Playing the bagpipes'},
        ],
        "correct": 'b',
        "payoff": 'Pooping — for luck and a good harvest. Really.',
    },
    {
        "id": 'christmas-ban',
        "round": 2,
        "text": 'England banned Christmas festivities in 1647. When did the ban end?',
        "options": [
            {"id": "a", "text": '1653'},
            {"id": "b", "text": '1658'},
            {"id": "c", "text": '1660'},
            {"id": "d", "text": '1688'},
        ],
        "correct": 'c',
        "payoff": '1660 — Charles II restored, and Christmas came back with him.',
    },
    {
        "id": 'nicholas-bari',
        "round": 2,
        "text": 'In 1087, sailors moved Saint Nicholas’s relics to which Italian port?',
        "options": [
            {"id": "a", "text": 'Naples'},
            {"id": "b", "text": 'Bari'},
            {"id": "c", "text": 'Genoa'},
            {"id": "d", "text": 'Palermo'},
        ],
        "correct": 'b',
        "payoff": 'Bari — still home to his basilica.',
    },
    {
        "id": 'christmas-island',
        "round": 2,
        "text": 'The Pacific atoll Cook named Christmas Island in 1777 now belongs to which country?',
        "options": [
            {"id": "a", "text": 'Australia'},
            {"id": "b", "text": 'Fiji'},
            {"id": "c", "text": 'Tonga'},
            {"id": "d", "text": 'Kiribati'},
        ],
        "correct": 'd',
        "payoff": 'Kiribati — Kiritimati, if you’re being precise.',
    },
    {
        "id": 'adeste-fideles',
        "round": 2,
        "text": '‘O Come, All Ye Faithful’ was first written in Latin under what title?',
        "options": [
            {"id": "a", "text": 'Gaudete'},
            {"id": "b", "text": 'Adeste Fideles'},
            {"id": "c", "text": 'Veni Emmanuel'},
            {"id": "d", "text": 'Puer Natus'},
        ],
        "correct": 'b',
        "payoff": 'Adeste Fideles — joyful and triumphant, eventually.',
    },
    {
        "id": 'bleak-midwinter',
        "round": 2,
        "text": 'Who wrote the words of ‘In the Bleak Midwinter’?',
        "options": [
            {"id": "a", "text": 'Elizabeth Barrett Browning'},
            {"id": "b", "text": 'Alfred Tennyson'},
            {"id": "c", "text": 'Emily Brontë'},
            {"id": "d", "text": 'Christina Rossetti'},
        ],
        "correct": 'd',
        "payoff": 'Christina Rossetti — Holst set it later.',
    },
    {
        "id": 'christmas-truce',
        "round": 2,
        "text": 'In what year did British and German soldiers hold the unofficial Christmas Truce?',
        "options": [
            {"id": "a", "text": '1914'},
            {"id": "b", "text": '1915'},
            {"id": "c", "text": '1916'},
            {"id": "d", "text": '1918'},
        ],
        "correct": 'a',
        "payoff": '1914 — football in no man’s land, briefly.',
    },
    {
        "id": 'henry-cole',
        "round": 2,
        "text": 'Who commissioned the first commercial Christmas card, in 1843?',
        "options": [
            {"id": "a", "text": 'Henry Cole'},
            {"id": "b", "text": 'Charles Dickens'},
            {"id": "c", "text": 'Prince Albert'},
            {"id": "d", "text": 'Rowland Hill'},
        ],
        "correct": 'a',
        "payoff": 'Henry Cole — too busy to write letters, so he printed a card.',
    },
    {
        "id": 'silent-night',
        "round": 2,
        "text": 'Silent Night was first performed on Christmas Eve 1818 in which country?',
        "options": [
            {"id": "a", "text": 'Germany'},
            {"id": "b", "text": 'Switzerland'},
            {"id": "c", "text": 'Austria'},
            {"id": "d", "text": 'Poland'},
        ],
        "correct": 'c',
        "payoff": 'Austria — Oberndorf, Mohr and Gruber, guitar and all.',
    },
    {
        "id": 'pandoro',
        "round": 3,
        "text": 'Pandoro, the tall star-shaped Christmas cake, comes from which Italian city?',
        "options": [
            {"id": "a", "text": 'Milan'},
            {"id": "b", "text": 'Verona'},
            {"id": "c", "text": 'Naples'},
            {"id": "d", "text": 'Florence'},
        ],
        "correct": 'b',
        "payoff": 'Verona — powdered sugar like Alpine snow.',
    },
    {
        "id": 'pfeffernusse',
        "round": 3,
        "text": 'The German Christmas cookie Pfeffernüsse translates as what?',
        "options": [
            {"id": "a", "text": 'Pepper nuts'},
            {"id": "b", "text": 'Spice drops'},
            {"id": "c", "text": 'Honey bites'},
            {"id": "d", "text": 'Ginger stars'},
        ],
        "correct": 'a',
        "payoff": 'Pepper nuts — small, spicy, dangerously moreish.',
    },
    {
        "id": 'oplatek',
        "round": 3,
        "text": 'Before Christmas Eve supper, Polish families share a thin wafer called what?',
        "options": [
            {"id": "a", "text": 'Babka'},
            {"id": "b", "text": 'Opłatek'},
            {"id": "c", "text": 'Pączki'},
            {"id": "d", "text": 'Kielbasa'},
        ],
        "correct": 'b',
        "payoff": 'Opłatek — break, share, wish well.',
    },
    {
        "id": 'reveillon',
        "round": 3,
        "text": 'What do French families call their long Christmas Eve feast?',
        "options": [
            {"id": "a", "text": 'Galette'},
            {"id": "b", "text": 'Soirée'},
            {"id": "c", "text": 'Cassoulet'},
            {"id": "d", "text": 'Réveillon'},
        ],
        "correct": 'd',
        "payoff": 'Réveillon — from ‘waking up’, then staying up.',
    },
    {
        "id": 'thomas-nast',
        "round": 3,
        "text": 'Which cartoonist’s Harper’s Weekly drawings helped shape the American Santa?',
        "options": [
            {"id": "a", "text": 'Thomas Nast'},
            {"id": "b", "text": 'Norman Rockwell'},
            {"id": "c", "text": 'Haddon Sundblom'},
            {"id": "d", "text": 'Charles Dana Gibson'},
        ],
        "correct": 'a',
        "payoff": 'Thomas Nast — red suit, workshop, the works.',
    },
    {
        "id": 'yes-virginia',
        "round": 3,
        "text": 'Which New York newspaper ran ‘Yes, Virginia, there is a Santa Claus’ in 1897?',
        "options": [
            {"id": "a", "text": 'The Sun'},
            {"id": "b", "text": 'The New York Times'},
            {"id": "c", "text": 'The New York Herald'},
            {"id": "d", "text": 'The New York Tribune'},
        ],
        "correct": 'a',
        "payoff": 'The Sun — still the most reprinted editorial in English.',
    },
    {
        "id": 'sinterklaas-horse',
        "round": 3,
        "text": 'Dutch children leave a carrot or hay in their shoes for Sinterklaas’s what?',
        "options": [
            {"id": "a", "text": 'Reindeer'},
            {"id": "b", "text": 'Camel'},
            {"id": "c", "text": 'Horse'},
            {"id": "d", "text": 'Goat'},
        ],
        "correct": 'c',
        "payoff": 'Horse — Amerigo, traditionally, not a reindeer in sight.',
    },
    {
        "id": 'love-actually-jump',
        "round": 3,
        "text": 'In Love Actually, the PM dances in Number 10 to which song?',
        "options": [
            {"id": "a", "text": 'Jump — Pointer Sisters'},
            {"id": "b", "text": 'Christmas Wrapping'},
            {"id": "c", "text": 'Fairytale of New York'},
            {"id": "d", "text": 'All I Want for Christmas Is You'},
        ],
        "correct": 'a',
        "payoff": 'Jump — Hugh Grant, empty hallway, no notes.',
    },
    {
        "id": 'krampusnacht',
        "round": 3,
        "text": 'Krampusnacht falls on which date?',
        "options": [
            {"id": "a", "text": '5 December'},
            {"id": "b", "text": '6 December'},
            {"id": "c", "text": '24 December'},
            {"id": "d", "text": '31 December'},
        ],
        "correct": 'a',
        "payoff": '5 December — the night before Saint Nicholas Day.',
    },
    {
        "id": 'julenisse',
        "round": 3,
        "text": 'In Norway and Denmark, the farmhouse Christmas gnome is often called what?',
        "options": [
            {"id": "a", "text": 'Tomte'},
            {"id": "b", "text": 'Nisse'},
            {"id": "c", "text": 'Kobold'},
            {"id": "d", "text": 'Brownie'},
        ],
        "correct": 'b',
        "payoff": 'Nisse — leave porridge or he may sour the cows.',
    },
    {
        "id": 'tomte-porridge',
        "round": 4,
        "text": 'Swedish tomten expect a bowl of porridge topped with what?',
        "options": [
            {"id": "a", "text": 'Cinnamon'},
            {"id": "b", "text": 'Honey'},
            {"id": "c", "text": 'Butter'},
            {"id": "d", "text": 'Lingonberries'},
        ],
        "correct": 'c',
        "payoff": 'Butter — skim it and the tomte gets vengeful.',
    },
    {
        "id": 'mari-lwyd',
        "round": 4,
        "text": 'The Mari Lwyd tradition involves a singing horse skull. Where?',
        "options": [
            {"id": "a", "text": 'Cornwall'},
            {"id": "b", "text": 'Wales'},
            {"id": "c", "text": 'Brittany'},
            {"id": "d", "text": 'Isle of Man'},
        ],
        "correct": 'b',
        "payoff": 'Wales — wassail at the door, skull and all.',
    },
    {
        "id": 'hogmanay-first',
        "round": 4,
        "text": 'In Scotland, the ‘first-footer’ should ideally arrive after midnight bearing what?',
        "options": [
            {"id": "a", "text": 'Coal'},
            {"id": "b", "text": 'Whisky only'},
            {"id": "c", "text": 'A Christmas card'},
            {"id": "d", "text": 'Mistletoe'},
        ],
        "correct": 'a',
        "payoff": 'Coal — plus shortbread or whisky if you’re thorough.',
    },
    {
        "id": 'spain-lottery',
        "round": 4,
        "text": 'Spain’s enormous Christmas lottery is nicknamed what?',
        "options": [
            {"id": "a", "text": 'El Gordo'},
            {"id": "b", "text": 'La Flota'},
            {"id": "c", "text": 'El Niño'},
            {"id": "d", "text": 'La Bola'},
        ],
        "correct": 'a',
        "payoff": 'El Gordo — ‘the Fat One’, drawn over days.',
    },
    {
        "id": 'philippines-longest',
        "round": 4,
        "text": 'Which country is often said to have the world’s longest Christmas season?',
        "options": [
            {"id": "a", "text": 'Mexico'},
            {"id": "b", "text": 'Brazil'},
            {"id": "c", "text": 'The Philippines'},
            {"id": "d", "text": 'Italy'},
        ],
        "correct": 'c',
        "payoff": 'The Philippines — carols from September.',
    },
    {
        "id": 'ethiopia-genna',
        "round": 4,
        "text": 'Ethiopian Christmas (Genna) is usually celebrated on which date?',
        "options": [
            {"id": "a", "text": '24 December'},
            {"id": "b", "text": '25 December'},
            {"id": "c", "text": '6 January'},
            {"id": "d", "text": '7 January'},
        ],
        "correct": 'd',
        "payoff": '7 January — following the Julian calendar.',
    },
    {
        "id": 'armenia-old',
        "round": 4,
        "text": 'Until the Soviet era, Armenia traditionally marked Christmas on which date?',
        "options": [
            {"id": "a", "text": '25 December'},
            {"id": "b", "text": '6 January'},
            {"id": "c", "text": '19 January'},
            {"id": "d", "text": '1 January'},
        ],
        "correct": 'b',
        "payoff": '6 January — Epiphany and Nativity together.',
    },
    {
        "id": 'greenland-mattak',
        "round": 4,
        "text": 'A Greenlandic Christmas treat, mattak, is typically whale skin with what?',
        "options": [
            {"id": "a", "text": 'Blubber'},
            {"id": "b", "text": 'Seal liver'},
            {"id": "c", "text": 'Dried fish'},
            {"id": "d", "text": 'Reindeer fat'},
        ],
        "correct": 'a',
        "payoff": 'Blubber — chewy, polar, festive.',
    },
    {
        "id": 'catalonia-tio',
        "round": 4,
        "text": 'Catalonia’s Tió de Nadal is a log children do what to for gifts?',
        "options": [
            {"id": "a", "text": 'Kiss'},
            {"id": "b", "text": 'Paint'},
            {"id": "c", "text": 'Beat with sticks'},
            {"id": "d", "text": 'Carve'},
        ],
        "correct": 'c',
        "payoff": 'Beat with sticks — then it ‘poops’ presents.',
    },
    {
        "id": 'poinsettia-state',
        "round": 4,
        "text": 'The poinsettia is named after a US diplomat from which state?',
        "options": [
            {"id": "a", "text": 'Texas'},
            {"id": "b", "text": 'South Carolina'},
            {"id": "c", "text": 'Virginia'},
            {"id": "d", "text": 'New York'},
        ],
        "correct": 'b',
        "payoff": 'South Carolina — Joel Poinsett, envoy to Mexico.',
    },
    {
        "id": 'poinsettia-species',
        "round": 5,
        "text": 'The poinsettia’s scientific name belongs to which genus?',
        "options": [
            {"id": "a", "text": 'Rosa'},
            {"id": "b", "text": 'Euphorbia'},
            {"id": "c", "text": 'Ilex'},
            {"id": "d", "text": 'Viscum'},
        ],
        "correct": 'b',
        "payoff": 'Euphorbia pulcherrima — pretty, and a bit toxic.',
    },
    {
        "id": 'mistletoe-kiss',
        "round": 5,
        "text": 'Kissing under mistletoe is often traced to which culture’s myths?',
        "options": [
            {"id": "a", "text": 'Roman'},
            {"id": "b", "text": 'Norse'},
            {"id": "c", "text": 'Celtic only'},
            {"id": "d", "text": 'Egyptian'},
        ],
        "correct": 'b',
        "payoff": 'Norse — Frigg and Baldr, then Victorian parlours.',
    },
    {
        "id": 'holly-ivy',
        "round": 5,
        "text": 'In ‘The Holly and the Ivy’, which plant bears the crown?',
        "options": [
            {"id": "a", "text": 'Ivy'},
            {"id": "b", "text": 'Holly'},
            {"id": "c", "text": 'Mistletoe'},
            {"id": "d", "text": 'Yew'},
        ],
        "correct": 'b',
        "payoff": 'Holly — the carol is clear about it.',
    },
    {
        "id": 'yule-log-tv',
        "round": 5,
        "text": 'The Yule Log TV broadcast began in which US city?',
        "options": [
            {"id": "a", "text": 'Chicago'},
            {"id": "b", "text": 'New York'},
            {"id": "c", "text": 'Boston'},
            {"id": "d", "text": 'Philadelphia'},
        ],
        "correct": 'b',
        "payoff": 'New York — WPIX, a loop of a fireplace.',
    },
    {
        "id": 'coca-cola-santa',
        "round": 5,
        "text": 'Haddon Sundblom’s famous Santa ads were painted for which brand?',
        "options": [
            {"id": "a", "text": 'Pepsi'},
            {"id": "b", "text": 'Coca-Cola'},
            {"id": "c", "text": 'Cadbury'},
            {"id": "d", "text": 'Nabisco'},
        ],
        "correct": 'b',
        "payoff": 'Coca-Cola — from the 1930s onward.',
    },
    {
        "id": 'dickens-carol-year',
        "round": 5,
        "text": 'A Christmas Carol was first published in which year?',
        "options": [
            {"id": "a", "text": '1837'},
            {"id": "b", "text": '1843'},
            {"id": "c", "text": '1859'},
            {"id": "d", "text": '1861'},
        ],
        "correct": 'b',
        "payoff": '1843 — Scrooge, Tiny Tim, and a rush print job.',
    },
    {
        "id": 'nutcracker-composer',
        "round": 5,
        "text": 'Who composed the ballet The Nutcracker?',
        "options": [
            {"id": "a", "text": 'Tchaikovsky'},
            {"id": "b", "text": 'Rimsky-Korsakov'},
            {"id": "c", "text": 'Stravinsky'},
            {"id": "d", "text": 'Prokofiev'},
        ],
        "correct": 'a',
        "payoff": 'Tchaikovsky — 1892, sugar-plum earworms included.',
    },
    {
        "id": 'messiah-oratorio',
        "round": 5,
        "text": 'Handel’s Messiah premiered in which city?',
        "options": [
            {"id": "a", "text": 'London'},
            {"id": "b", "text": 'Dublin'},
            {"id": "c", "text": 'Vienna'},
            {"id": "d", "text": 'Leipzig'},
        ],
        "correct": 'b',
        "payoff": 'Dublin — 1742, before London claimed it.',
    },
    {
        "id": 'fairytale-ny',
        "round": 5,
        "text": '‘Fairytale of New York’ was released by The Pogues with whom?',
        "options": [
            {"id": "a", "text": 'Sinéad O’Connor'},
            {"id": "b", "text": 'Kirsty MacColl'},
            {"id": "c", "text": 'Annie Lennox'},
            {"id": "d", "text": 'Kate Bush'},
        ],
        "correct": 'b',
        "payoff": 'Kirsty MacColl — the duet that starts arguments.',
    },
    {
        "id": 'whamageddon',
        "round": 5,
        "text": 'Whamageddon bans hearing which song until Christmas?',
        "options": [
            {"id": "a", "text": 'Last Christmas'},
            {"id": "b", "text": 'Wake Me Up Before You Go-Go'},
            {"id": "c", "text": 'Careless Whisper'},
            {"id": "d", "text": 'Club Tropicana'},
        ],
        "correct": 'a',
        "payoff": 'Last Christmas — one play and you’re out.',
    },
    {
        "id": 'elf-shelf',
        "round": 6,
        "text": 'The modern ‘Elf on the Shelf’ book launched in which decade?',
        "options": [
            {"id": "a", "text": '1980s'},
            {"id": "b", "text": '1990s'},
            {"id": "c", "text": '2000s'},
            {"id": "d", "text": '2010s'},
        ],
        "correct": 'c',
        "payoff": '2000s — 2005, then the surveillance state of December.',
    },
    {
        "id": 'home-alone-year',
        "round": 6,
        "text": 'Home Alone hit cinemas in which year?',
        "options": [
            {"id": "a", "text": '1988'},
            {"id": "b", "text": '1990'},
            {"id": "c", "text": '1992'},
            {"id": "d", "text": '1994'},
        ],
        "correct": 'b',
        "payoff": '1990 — Kevin, the Wet Bandits, and that scream.',
    },
    {
        "id": 'die-hard-city',
        "round": 6,
        "text": 'Die Hard is set at a Christmas party in which city?',
        "options": [
            {"id": "a", "text": 'Los Angeles'},
            {"id": "b", "text": 'New York'},
            {"id": "c", "text": 'Chicago'},
            {"id": "d", "text": 'Tokyo'},
        ],
        "correct": 'a',
        "payoff": 'Los Angeles — Nakatomi Plaza, yippee-ki-yay.',
    },
    {
        "id": 'miracle-34',
        "round": 6,
        "text": 'Miracle on 34th Street centres on which department store?',
        "options": [
            {"id": "a", "text": 'Macy’s'},
            {"id": "b", "text": 'Bloomingdale’s'},
            {"id": "c", "text": 'Saks'},
            {"id": "d", "text": 'Harrods'},
        ],
        "correct": 'a',
        "payoff": 'Macy’s — and a courtroom Santa.',
    },
    {
        "id": 'its-wonderful-life',
        "round": 6,
        "text": 'In It’s a Wonderful Life, George Bailey lives in which town?',
        "options": [
            {"id": "a", "text": 'Bedford Falls'},
            {"id": "b", "text": 'Potterville'},
            {"id": "c", "text": 'Capra City'},
            {"id": "d", "text": 'Elmville'},
        ],
        "correct": 'a',
        "payoff": 'Bedford Falls — unless Potter gets his way.',
    },
    {
        "id": 'grinch-author',
        "round": 6,
        "text": 'Who wrote How the Grinch Stole Christmas!?',
        "options": [
            {"id": "a", "text": 'Dr. Seuss'},
            {"id": "b", "text": 'Roald Dahl'},
            {"id": "c", "text": 'Shel Silverstein'},
            {"id": "d", "text": 'A. A. Milne'},
        ],
        "correct": 'a',
        "payoff": 'Dr. Seuss — green menace, heart three sizes too small.',
    },
    {
        "id": 'rudolph-origin',
        "round": 6,
        "text": 'Rudolph the Red-Nosed Reindeer began as what?',
        "options": [
            {"id": "a", "text": 'A radio play'},
            {"id": "b", "text": 'A department-store booklet'},
            {"id": "c", "text": 'A Coca-Cola ad'},
            {"id": "d", "text": 'A Disney short'},
        ],
        "correct": 'b',
        "payoff": 'A Montgomery Ward giveaway booklet in 1939.',
    },
    {
        "id": 'frosty-song',
        "round": 6,
        "text": '‘Frosty the Snowman’ was first a hit for which act?',
        "options": [
            {"id": "a", "text": 'Bing Crosby'},
            {"id": "b", "text": 'Gene Autry'},
            {"id": "c", "text": 'Perry Como'},
            {"id": "d", "text": 'The Ronettes'},
        ],
        "correct": 'b',
        "payoff": 'Gene Autry — after Rudolph paid off.',
    },
    {
        "id": 'white-christmas-song',
        "round": 6,
        "text": 'Irving Berlin’s ‘White Christmas’ was introduced in which film?',
        "options": [
            {"id": "a", "text": 'Holiday Inn'},
            {"id": "b", "text": 'White Christmas'},
            {"id": "c", "text": 'Sun Valley Serenade'},
            {"id": "d", "text": 'The Jazz Singer'},
        ],
        "correct": 'a',
        "payoff": 'Holiday Inn — 1942, before the later remake.',
    },
    {
        "id": 'jingle-bells-season',
        "round": 6,
        "text": '‘Jingle Bells’ was written for which season originally?',
        "options": [
            {"id": "a", "text": 'Christmas only'},
            {"id": "b", "text": 'Thanksgiving sleigh races'},
            {"id": "c", "text": 'New Year’s Eve'},
            {"id": "d", "text": 'Easter'},
        ],
        "correct": 'b',
        "payoff": 'Thanksgiving — Medford, Massachusetts, sleigh-song energy.',
    },
    {
        "id": 'good-king-wenceslas',
        "round": 7,
        "text": 'Good King Wenceslas looks out on the feast of which saint?',
        "options": [
            {"id": "a", "text": 'Stephen'},
            {"id": "b", "text": 'Nicholas'},
            {"id": "c", "text": 'Lucy'},
            {"id": "d", "text": 'Thomas'},
        ],
        "correct": 'a',
        "payoff": 'Stephen — 26 December, deep and crisp and even.',
    },
    {
        "id": 'saint-lucy',
        "round": 7,
        "text": 'Saint Lucy’s Day processions with candle crowns are big in which country?',
        "options": [
            {"id": "a", "text": 'Spain'},
            {"id": "b", "text": 'Sweden'},
            {"id": "c", "text": 'Greece'},
            {"id": "d", "text": 'Portugal'},
        ],
        "correct": 'b',
        "payoff": 'Sweden — Lucia, white gowns, saffron buns.',
    },
    {
        "id": 'boxing-day-name',
        "round": 7,
        "text": 'Boxing Day’s name is often linked to what?',
        "options": [
            {"id": "a", "text": 'Prize fights'},
            {"id": "b", "text": 'Alms boxes for the poor'},
            {"id": "c", "text": 'Shipping crates'},
            {"id": "d", "text": 'Church bells'},
        ],
        "correct": 'b',
        "payoff": 'Alms boxes — opened the day after Christmas.',
    },
    {
        "id": 'twelfth-night',
        "round": 7,
        "text": 'Twelfth Night traditionally marks the end of Christmas on which date?',
        "options": [
            {"id": "a", "text": '1 January'},
            {"id": "b", "text": '5 January'},
            {"id": "c", "text": '6 January'},
            {"id": "d", "text": '2 February'},
        ],
        "correct": 'c',
        "payoff": '6 January — Epiphany; decorations down, depending who you ask.',
    },
    {
        "id": 'epiphany-cake',
        "round": 7,
        "text": 'The French galette des rois hides which charm inside?',
        "options": [
            {"id": "a", "text": 'A coin'},
            {"id": "b", "text": 'A bean or figurine'},
            {"id": "c", "text": 'A ring'},
            {"id": "d", "text": 'A sugar cube'},
        ],
        "correct": 'b',
        "payoff": 'A fève — find it, be king for the day.',
    },
    {
        "id": 'three-kings',
        "round": 7,
        "text": 'In much of Spain, children expect gifts from whom on 6 January?',
        "options": [
            {"id": "a", "text": 'Santa only'},
            {"id": "b", "text": 'The Three Kings'},
            {"id": "c", "text": 'The Baby Jesus'},
            {"id": "d", "text": 'La Befana'},
        ],
        "correct": 'b',
        "payoff": 'The Three Kings — cabalgata parades the night before.',
    },
    {
        "id": 'midnight-mass',
        "round": 7,
        "text": 'A traditional Christmas Eve church service is often called what?',
        "options": [
            {"id": "a", "text": 'Vespers'},
            {"id": "b", "text": 'Midnight Mass'},
            {"id": "c", "text": 'Matins only'},
            {"id": "d", "text": 'Compline'},
        ],
        "correct": 'b',
        "payoff": 'Midnight Mass — candles, carols, late bedtime.',
    },
    {
        "id": 'advent-wreath',
        "round": 7,
        "text": 'A classic Advent wreath holds how many candles?',
        "options": [
            {"id": "a", "text": 'Three'},
            {"id": "b", "text": 'Four'},
            {"id": "c", "text": 'Five'},
            {"id": "d", "text": 'Seven'},
        ],
        "correct": 'b',
        "payoff": 'Four — one per Sunday; sometimes a centre Christ candle too.',
    },
    {
        "id": 'advent-calendar',
        "round": 7,
        "text": 'The first printed Advent calendars appeared in which country?',
        "options": [
            {"id": "a", "text": 'England'},
            {"id": "b", "text": 'Germany'},
            {"id": "c", "text": 'Austria'},
            {"id": "d", "text": 'Switzerland'},
        ],
        "correct": 'b',
        "payoff": 'Germany — doors, then chocolate, then chaos.',
    },
    {
        "id": 'christmas-cracker',
        "round": 7,
        "text": 'Who is credited with inventing the Christmas cracker?',
        "options": [
            {"id": "a", "text": 'Tom Smith'},
            {"id": "b", "text": 'John Cadbury'},
            {"id": "c", "text": 'Josiah Wedgwood'},
            {"id": "d", "text": 'Henry Cole'},
        ],
        "correct": 'a',
        "payoff": 'Tom Smith — London confectioner, bang included.',
    },
    {
        "id": 'mince-pie-meat',
        "round": 8,
        "text": 'Historically, mince pies really did contain what?',
        "options": [
            {"id": "a", "text": 'Only fruit'},
            {"id": "b", "text": 'Minced meat with fruit'},
            {"id": "c", "text": 'Fish'},
            {"id": "d", "text": 'Cheese'},
        ],
        "correct": 'b',
        "payoff": 'Minced meat with fruit and spice — hence the name.',
    },
    {
        "id": 'stir-up-sunday',
        "round": 8,
        "text": 'Stir-up Sunday is when British kitchens traditionally make what?',
        "options": [
            {"id": "a", "text": 'Mince pies'},
            {"id": "b", "text": 'Christmas pudding'},
            {"id": "c", "text": 'Shortbread'},
            {"id": "d", "text": 'Trifle'},
        ],
        "correct": 'b',
        "payoff": 'Christmas pudding — stir east to west, make a wish.',
    },
    {
        "id": 'brussels-sprouts',
        "round": 8,
        "text": 'Brussels sprouts became a UK Christmas staple largely after what?',
        "options": [
            {"id": "a", "text": 'Victorian market gardens'},
            {"id": "b", "text": 'WWII rationing popularity'},
            {"id": "c", "text": 'EU farming rules'},
            {"id": "d", "text": 'A royal wedding'},
        ],
        "correct": 'a',
        "payoff": 'Victorian growers — then habit did the rest.',
    },
    {
        "id": 'eggnog-spirit',
        "round": 8,
        "text": 'Classic eggnog is built on milk, cream, sugar, eggs, and what?',
        "options": [
            {"id": "a", "text": 'Only vodka'},
            {"id": "b", "text": 'Brandy, rum, or whisky'},
            {"id": "c", "text": 'Only gin'},
            {"id": "d", "text": 'Only tequila'},
        ],
        "correct": 'b',
        "payoff": 'Brandy, rum, or whisky — pick your poison.',
    },
    {
        "id": 'wassail-bowl',
        "round": 8,
        "text": 'To ‘wassail’ originally meant wishing what?',
        "options": [
            {"id": "a", "text": 'Good health'},
            {"id": "b", "text": 'Deep snow'},
            {"id": "c", "text": 'Quiet neighbours'},
            {"id": "d", "text": 'Cheap gifts'},
        ],
        "correct": 'a',
        "payoff": 'Good health — ‘wes þū hāl’, with a communal bowl.',
    },
    {
        "id": 'mulled-wine-spice',
        "round": 8,
        "text": 'Mulled wine is typically heated with citrus and which spice?',
        "options": [
            {"id": "a", "text": 'Saffron'},
            {"id": "b", "text": 'Cinnamon'},
            {"id": "c", "text": 'Vanilla only'},
            {"id": "d", "text": 'Paprika'},
        ],
        "correct": 'b',
        "payoff": 'Cinnamon — plus cloves, star anise, opinions.',
    },
    {
        "id": 'gingerbread-house',
        "round": 8,
        "text": 'Gingerbread houses were popularised after which fairy tale?',
        "options": [
            {"id": "a", "text": 'Cinderella'},
            {"id": "b", "text": 'Hansel and Gretel'},
            {"id": "c", "text": 'Sleeping Beauty'},
            {"id": "d", "text": 'Rapunzel'},
        ],
        "correct": 'b',
        "payoff": 'Hansel and Gretel — edible real estate.',
    },
    {
        "id": 'candy-cane-shape',
        "round": 8,
        "text": 'Candy canes are traditionally shaped like what?',
        "options": [
            {"id": "a", "text": 'A shepherd’s crook'},
            {"id": "b", "text": 'A reindeer antler'},
            {"id": "c", "text": 'A stocking'},
            {"id": "d", "text": 'A candle'},
        ],
        "correct": 'a',
        "payoff": 'A shepherd’s crook — white for purity, red for lore.',
    },
    {
        "id": 'stocking-origin',
        "round": 8,
        "text": 'Christmas stockings are often linked to Saint Nicholas and what?',
        "options": [
            {"id": "a", "text": 'Gloves by the fire'},
            {"id": "b", "text": 'Stockings drying by the fire'},
            {"id": "c", "text": 'Hats on the mantel'},
            {"id": "d", "text": 'Scarves on a peg'},
        ],
        "correct": 'b',
        "payoff": 'Stockings — gold coins into the toes, legend says.',
    },
    {
        "id": 'christmas-tree-britain',
        "round": 8,
        "text": 'Who helped popularise the decorated Christmas tree in Britain?',
        "options": [
            {"id": "a", "text": 'Henry VIII'},
            {"id": "b", "text": 'Queen Charlotte / Prince Albert'},
            {"id": "c", "text": 'Queen Victoria alone'},
            {"id": "d", "text": 'Winston Churchill'},
        ],
        "correct": 'b',
        "payoff": 'Queen Charlotte, then Albert’s family tree in the press.',
    },
    {
        "id": 'tinsel-metal',
        "round": 9,
        "text": 'Early tinsel was often made from which metal?',
        "options": [
            {"id": "a", "text": 'Aluminium'},
            {"id": "b", "text": 'Silver'},
            {"id": "c", "text": 'Copper only'},
            {"id": "d", "text": 'Lead crystal'},
        ],
        "correct": 'b',
        "payoff": 'Silver — later cheaper metals, then plastic.',
    },
    {
        "id": 'fairy-lights-edison',
        "round": 9,
        "text": 'Electric Christmas tree lights were first shown by an associate of whom?',
        "options": [
            {"id": "a", "text": 'Nikola Tesla'},
            {"id": "b", "text": 'Thomas Edison'},
            {"id": "c", "text": 'Alexander Bell'},
            {"id": "d", "text": 'Michael Faraday'},
        ],
        "correct": 'b',
        "payoff": 'Edison — Edward Johnson’s string of bulbs in 1882.',
    },
    {
        "id": 'christmas-pickle',
        "round": 9,
        "text": 'The Christmas pickle ornament tradition is most loudly claimed where?',
        "options": [
            {"id": "a", "text": 'France'},
            {"id": "b", "text": 'Germany (via US marketing)'},
            {"id": "c", "text": 'Poland'},
            {"id": "d", "text": 'Ireland'},
        ],
        "correct": 'b',
        "payoff": 'Germany — though many Germans look baffled.',
    },
    {
        "id": 'yule-goat',
        "round": 9,
        "text": 'The Nordic Yule Goat is often woven from what?',
        "options": [
            {"id": "a", "text": 'Willow'},
            {"id": "b", "text": 'Straw'},
            {"id": "c", "text": 'Pine needles'},
            {"id": "d", "text": 'Wool'},
        ],
        "correct": 'b',
        "payoff": 'Straw — festive, flammable, photogenic.',
    },
    {
        "id": 'julbord',
        "round": 9,
        "text": 'A Swedish julbord is a Christmas version of what?',
        "options": [
            {"id": "a", "text": 'Smörgåsbord'},
            {"id": "b", "text": 'Fondue'},
            {"id": "c", "text": 'Tapas'},
            {"id": "d", "text": 'Mezze'},
        ],
        "correct": 'a',
        "payoff": 'Smörgåsbord — herring, ham, aquavit, resolve.',
    },
    {
        "id": 'lutefisk',
        "round": 9,
        "text": 'Lutefisk, a Nordic Christmas dish, is dried fish treated with what?',
        "options": [
            {"id": "a", "text": 'Vinegar'},
            {"id": "b", "text": 'Lye'},
            {"id": "c", "text": 'Honey'},
            {"id": "d", "text": 'Beer'},
        ],
        "correct": 'b',
        "payoff": 'Lye — then rinse, bake, argue.',
    },
    {
        "id": 'finland-sauna',
        "round": 9,
        "text": 'Many Finns visit what before Christmas Eve dinner?',
        "options": [
            {"id": "a", "text": 'The cinema'},
            {"id": "b", "text": 'The sauna'},
            {"id": "c", "text": 'The ice rink'},
            {"id": "d", "text": 'The library'},
        ],
        "correct": 'b',
        "payoff": 'The sauna — clean body, calm mind, then ham.',
    },
    {
        "id": 'japan-cake',
        "round": 9,
        "text": 'Besides KFC, Japan also loves which Christmas dessert?',
        "options": [
            {"id": "a", "text": 'Mochi only'},
            {"id": "b", "text": 'Christmas sponge cake'},
            {"id": "c", "text": 'Apple pie'},
            {"id": "d", "text": 'Baklava'},
        ],
        "correct": 'b',
        "payoff": 'Strawberry shortcake-style Christmas cake.',
    },
    {
        "id": 'australia-seafood',
        "round": 9,
        "text": 'A common Australian Christmas lunch centrepiece is what?',
        "options": [
            {"id": "a", "text": 'Only turkey'},
            {"id": "b", "text": 'Seafood and salads'},
            {"id": "c", "text": 'Reindeer stew'},
            {"id": "d", "text": 'Haggis'},
        ],
        "correct": 'b',
        "payoff": 'Seafood — December is high summer.',
    },
    {
        "id": 'new-zealand-pavlova',
        "round": 9,
        "text": 'Pavlova often appears on Christmas tables in which countries?',
        "options": [
            {"id": "a", "text": 'Only Russia'},
            {"id": "b", "text": 'Australia and New Zealand'},
            {"id": "c", "text": 'Only Canada'},
            {"id": "d", "text": 'Only Ireland'},
        ],
        "correct": 'b',
        "payoff": 'Australia and New Zealand — meringue diplomacy.',
    },
    {
        "id": 'south-africa-malva',
        "round": 10,
        "text": 'South African Christmas spreads often include which sticky pudding?',
        "options": [
            {"id": "a", "text": 'Sticky toffee only'},
            {"id": "b", "text": 'Malva pudding'},
            {"id": "c", "text": 'Spotted dick'},
            {"id": "d", "text": 'Baklava'},
        ],
        "correct": 'b',
        "payoff": 'Malva pudding — apricot, sponge, custard.',
    },
    {
        "id": 'peru-chocolatada',
        "round": 10,
        "text": 'In Peru, a Christmas chocolate drink gathering is called what?',
        "options": [
            {"id": "a", "text": 'Chocolatada'},
            {"id": "b", "text": 'Mateada'},
            {"id": "c", "text": 'Asado'},
            {"id": "d", "text": 'Ceviche night'},
        ],
        "correct": 'a',
        "payoff": 'Chocolatada — thick chocolate and panettone.',
    },
    {
        "id": 'colombia-novenas',
        "round": 10,
        "text": 'Colombian families pray the Christmas Novena for how many nights?',
        "options": [
            {"id": "a", "text": 'Three'},
            {"id": "b", "text": 'Seven'},
            {"id": "c", "text": 'Nine'},
            {"id": "d", "text": 'Twelve'},
        ],
        "correct": 'c',
        "payoff": 'Nine — la Novena de Aguinaldos.',
    },
    {
        "id": 'mexico-posadas',
        "round": 10,
        "text": 'Las Posadas re-enact Mary and Joseph seeking lodging for how many nights?',
        "options": [
            {"id": "a", "text": 'Three'},
            {"id": "b", "text": 'Seven'},
            {"id": "c", "text": 'Nine'},
            {"id": "d", "text": 'Twelve'},
        ],
        "correct": 'c',
        "payoff": 'Nine — ending on Christmas Eve.',
    },
    {
        "id": 'pinata-points',
        "round": 10,
        "text": 'A traditional Christmas piñata often has how many cones?',
        "options": [
            {"id": "a", "text": 'Five'},
            {"id": "b", "text": 'Seven'},
            {"id": "c", "text": 'Eight'},
            {"id": "d", "text": 'Twelve'},
        ],
        "correct": 'b',
        "payoff": 'Seven — six sins plus virtue to smash.',
    },
    {
        "id": 'czechia-carp',
        "round": 10,
        "text": 'In Czechia, a classic Christmas Eve main is what?',
        "options": [
            {"id": "a", "text": 'Goose'},
            {"id": "b", "text": 'Fried carp'},
            {"id": "c", "text": 'Reindeer'},
            {"id": "d", "text": 'Wild boar only'},
        ],
        "correct": 'b',
        "payoff": 'Fried carp — sometimes swimming in the bathtub first.',
    },
    {
        "id": 'hungary-fish',
        "round": 10,
        "text": 'Hungarian Christmas Eve often features which fish soup?',
        "options": [
            {"id": "a", "text": 'Bouillabaisse'},
            {"id": "b", "text": 'Halászlé'},
            {"id": "c", "text": 'Cioppino'},
            {"id": "d", "text": 'Tom yum'},
        ],
        "correct": 'b',
        "payoff": 'Halászlé — paprika-red and serious.',
    },
    {
        "id": 'ukraine-kutia',
        "round": 10,
        "text": 'Ukrainian Christmas Eve kutia is a sweet dish of what?',
        "options": [
            {"id": "a", "text": 'Cabbage'},
            {"id": "b", "text": 'Wheat berries with honey'},
            {"id": "c", "text": 'Beetroot only'},
            {"id": "d", "text": 'Pork'},
        ],
        "correct": 'b',
        "payoff": 'Wheat, honey, poppy seeds — first bite of the supper.',
    },
    {
        "id": 'russia-ded-moroz',
        "round": 10,
        "text": 'Russia’s Grandfather Frost is known as what?',
        "options": [
            {"id": "a", "text": 'Babushka'},
            {"id": "b", "text": 'Ded Moroz'},
            {"id": "c", "text": 'Yule Tomte'},
            {"id": "d", "text": 'Snegurochka alone'},
        ],
        "correct": 'b',
        "payoff": 'Ded Moroz — with granddaughter Snegurochka.',
    },
    {
        "id": 'snegurochka',
        "round": 10,
        "text": 'Snegurochka, Ded Moroz’s helper, is his what?',
        "options": [
            {"id": "a", "text": 'Wife'},
            {"id": "b", "text": 'Granddaughter'},
            {"id": "c", "text": 'Sister'},
            {"id": "d", "text": 'Reindeer'},
        ],
        "correct": 'b',
        "payoff": 'Granddaughter — the Snow Maiden.',
    },
]

_BY_ID = {q["id"]: q for q in QUESTIONS}


def _validate_pack() -> None:
    assert len(QUESTIONS) == ROUND_COUNT * ROUND_SIZE
    seen: set[str] = set()
    rounds: dict[int, int] = {}
    for question in QUESTIONS:
        assert question["id"] not in seen, question["id"]
        seen.add(question["id"])
        ids = [option["id"] for option in question["options"]]
        assert ids == ["a", "b", "c", "d"], question["id"]
        assert question["correct"] in ids, question["id"]
        assert 1 <= question["round"] <= ROUND_COUNT, question["id"]
        rounds[question["round"]] = rounds.get(question["round"], 0) + 1
        assert len(question["text"]) <= 140, question["id"]
        assert all(len(option["text"]) <= 48 for option in question["options"]), question["id"]
    assert rounds == {n: ROUND_SIZE for n in range(1, ROUND_COUNT + 1)}


_validate_pack()


def pack() -> dict:
    return {"id": PACK_ID, "questions": QUESTIONS, "rounds": ROUND_COUNT, "roundSize": ROUND_SIZE}


def question_by_id(question_id: str) -> dict:
    return _BY_ID[question_id]


def question_at(index: int) -> dict:
    return QUESTIONS[index]


def question_count() -> int:
    return len(QUESTIONS)


def round_question_ids(round_number: int) -> list[str]:
    return [q["id"] for q in QUESTIONS if q["round"] == round_number]


def practice_question_ids() -> list[str]:
    return round_question_ids(1)[:PRACTICE_SIZE]


def used_id_set(raw: list | dict | None) -> set[str]:
    if not raw:
        return set()
    if isinstance(raw, dict):
        return {str(item) for item in (raw.get("ids") or [])}
    return {str(item) for item in raw}


def unused_in_round(round_number: int, used: set[str]) -> list[str]:
    return [qid for qid in round_question_ids(round_number) if qid not in used]


def unused_rounds(used: set[str]) -> list[int]:
    """Rounds that still have at least one unplayed question."""
    return [number for number in range(1, ROUND_COUNT + 1) if unused_in_round(number, used)]


def pick_round(used: set[str], size: int = ROUND_SIZE) -> tuple[int, list[str], bool]:
    """Build the next set of questions from leftover bank order.

    Prefers finishing the lowest round that still has unused questions, then
    tops up from later rounds so each live quiz still aims for `size` questions.
    Resets the bank when nothing is left.
    """
    reset = False
    active = set(used)
    leftover = unused_rounds(active)
    if not leftover:
        active = set()
        leftover = list(range(1, ROUND_COUNT + 1))
        reset = True
    chosen: list[str] = []
    round_number = leftover[0]
    for number in leftover:
        for qid in unused_in_round(number, active):
            if len(chosen) >= size:
                break
            chosen.append(qid)
        if len(chosen) >= size:
            break
    if not chosen:
        round_number, chosen, reset = 1, round_question_ids(1)[:size], True
    return round_number, chosen, reset

