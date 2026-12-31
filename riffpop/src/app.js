/* Riffpop guest application. See README.md. */
import { React, ReactDefault, jsxRuntime } from "./runtime.js";
import {
  parsePlayer,
  emptyPlayer,
  unlockCount,
  deckSignature,
  bestStreak,
  recordResult,
  achievementRules,
} from "./records.js";
import { createPackStore, sensitivities, timers, partyRounds, PLAYER_KEY, recoverBank } from "./storage.js";
import { usePreference } from "./preferences.js";
import { basePacks, expertPacks } from "./catalog.js";
import { stopSound, unlockSound, SoundSettings } from "./sound.js";
import { Round } from "./round.js";
import { ScoresButton, Scorebook } from "./scorebook.js";
import { Shelf } from "./shelf.js";
import { packColour, PackArt } from "./designer.js";
import { Editor } from "./editor.js";

const teamColour = (o) => ["#ff9476", "#8de5be", "#86cfff", "#ffcae6", "#ffda54"][o % 5];

const modeNames = ["Quick Play", "Party", "Random Mix", "Challenge"];

const UNSAVED_PROGRESS = "Progress is only in this tab. Free up space or allow storage, then retry before leaving.";

function App() {
  const [rawPlayer] = React.useState(() => {
      try {
        return localStorage.getItem(PLAYER_KEY);
      } catch {
        return null;
      }
    }),
    playerSnapshot = ReactDefault.useRef(rawPlayer),
    [player, setPlayer] = React.useState(() => (rawPlayer ? parsePlayer(rawPlayer) : emptyPlayer())),
    [playerWarning, setPlayerWarning] = React.useState(""),
    [review, setReview] = React.useState(null);
  function savePlayer(M) {
    setPlayer(M);
    try {
      if (playerSnapshot.current !== localStorage.getItem(PLAYER_KEY)) {
        setPlayerWarning(
          "Scores changed in another tab. New progress is session only. Reload to see saved scores.",
        );
        return;
      }
      const L = JSON.stringify(M);
      (localStorage.setItem(PLAYER_KEY, L), (playerSnapshot.current = L), setPlayerWarning(""));
      partySession.finishBank();
    } catch {
      setPlayerWarning(UNSAVED_PROGRESS);
    }
  }
  const [{ saved, commit, partySession }] = React.useState(() =>
      createPackStore({
        getItem: (M) => localStorage.getItem(M),
        setItem: (M, L) => localStorage.setItem(M, L),
        removeItem: (M) => localStorage.removeItem(M),
      }),
    ),
    editorDirty = ReactDefault.useRef(false),
    [screen, setScreen] = React.useState("home"),
    [index, setIndex] = React.useState(0),
    [packs, setPacks] = React.useState(saved.packs),
    [stars, setStars] = React.useState(saved.stars),
    [mixer, setMixer] = usePreference("mixer", saved.mixer),
    [sound, setSound] = usePreference("sound", saved.sound),
    [winter, setWinter] = usePreference("winter", saved.winter),
    [sensitivity, setSensitivity] = usePreference("tilt", saved.tilt),
    [reversed, setReversed] = usePreference("flip", saved.flip),
    [duration, setDuration] = usePreference("time", saved.time),
    [search, setSearch] = React.useState(""),
    [favouritesOnly, setFavouritesOnly] = React.useState(false),
    [newOnly, setNewOnly] = React.useState(false),
    [editIndex, setEditIndex] = React.useState(null),
    [mode, setMode] = React.useState(0),
    [mix, setMix] = React.useState([]),
    [teams, setTeams] = React.useState(["Team Peach", "Team Mint"]),
    [rounds, setRounds] = React.useState(2),
    [party, setParty] = React.useState(saved.match),
    partyPending = React.useRef(false),
    [results, setResults] = React.useState([]),
    [streakBonus, setStreakBonus] = React.useState(true),
    [passPenalty, setPassPenalty] = React.useState(false),
    [hard, setHard] = React.useState(false),
    expertStart = basePacks.length + packs.length,
    collection = [...basePacks, ...packs, ...expertPacks.slice(0, unlockCount(player))],
    favourites = [
      ...stars,
      ...player.bonusStars.filter((M) => M < unlockCount(player)).map((M) => expertStart + M),
    ],
    currentPack = collection[index],
    home = screen === "home",
    concept = ["A", "B", "C"].find((M) => new URLSearchParams(location.search).has(M)) ?? "D",
    isParty = mode === 1,
    challenge = mode === 3;
  ReactDefault.useEffect(() => {
    const M = () => {
      document.hidden && stopSound();
    };
    return (
      window.addEventListener("pagehide", stopSound),
      document.addEventListener("visibilitychange", M),
      () => {
        (window.removeEventListener("pagehide", stopSound),
          document.removeEventListener("visibilitychange", M),
          stopSound());
      }
    );
  }, []);
  React.useLayoutEffect(() => {
    try {
      const recovered = recoverBank(localStorage, rawPlayer);
      if (recovered) savePlayer(recovered);
    } catch { /* The browser can deny access to localStorage itself. */ }
  }, []);
  function navigate(M) {
    (screen === "edit" && editorDirty.current && !confirm("Discard unsaved changes?")) ||
      ((editorDirty.current = false),
      !(
        screen === "review" &&
        isParty &&
        M === "home" &&
        !confirm("Leave without banking this score? You’ll replay this turn.")
      ) &&
        (M !== "review" && stopSound(),
        M === "play" && sound && unlockSound(),
        setScreen(M),
        window.scrollTo(0, 0)));
  }
  function setup(M, L = index) {
    (setIndex(L), setMode(M), setMix([L]), navigate("setup"));
  }
  function commitLibrary(M) {
    const L = commit(M);
    return L !== "saved"
      ? (alert(
          (L === "changed"
            ? "Packs or favourites changed in another tab."
            : "Storage full or unavailable.") +
            (screen === "edit"
              ? " Nothing saved. Export JSON to keep your draft, then reload."
              : " Nothing saved. Reload to see your library."),
        ),
        false)
      : (M.packs && setPacks(M.packs), M.stars && setStars(M.stars), true);
  }
  function toggleFavourite(M) {
    if (M >= expertStart) {
      const L = M - expertStart,
        ht = player.bonusStars;
      savePlayer({
        ...player,
        bonusStars: ht.includes(L) ? ht.filter((Ft) => Ft !== L) : [...ht, L],
      });
      return;
    }
    commitLibrary({
      stars: stars.includes(M) ? stars.filter((L) => L !== M) : [...stars, M],
    });
  }
  function score(M) {
    let L = 0,
      ht = 0;
    for (const Ft of M)
      Ft.correct
        ? (L++, (ht += 1 + Number(challenge && streakBonus && L % 3 === 0)))
        : ((L = 0), challenge && passPenalty && ht--);
    return ht;
  }
  const turnPack = isParty && party ? party.deck : currentPack,
    [playingCards, setPlayingCards] = React.useState([]),
    [seen, setSeen] = React.useState([]),
    [turnSeen, setTurnSeen] = React.useState([]),
    correct = results.filter((M) => M.correct).length,
    passed = results.length - correct,
    accuracy = results.length ? Math.round((correct * 100) / results.length) : 0,
    teamNames = teams.map((M) => M.trim()),
    uniqueNames = new Set(teamNames.filter(Boolean).map((M) => M.normalize("NFC").toLowerCase())),
    duplicateNames = uniqueNames.size < teamNames.filter(Boolean).length;
  function addTeam() {
    let M = teams.length + 1;
    for (; uniqueNames.has("team " + M); ) M++;
    setTeams([...teams, "Team " + M]);
  }
  const standings =
    (party == null
      ? void 0
      : party.names
          .map((M, L) => ({
            n: M,
            i: L,
            s: party.scores[L],
          }))
          .sort((M, L) => L.s - M.s)) ?? [];
  function showSavedParty(message) {
    setParty(partySession.current);
    // Load the matching score history too, without replacing session-only edits.
    try {
      const raw = localStorage.getItem(PLAYER_KEY);
      if (!playerWarning && raw !== playerSnapshot.current) {
        playerSnapshot.current = raw;
        setPlayer(parsePlayer(raw));
      }
    } catch { /* Continue in memory if storage becomes unavailable. */ }
    if (message) alert(message);
    setMode(1);
    navigate(partySession.current ? "handoff" : "home");
  }
  function openParty(ready = false) {
    if (partyPending.current) return;
    try {
      if (partySession.refresh()) {
        showSavedParty(ready ? "Party changed in another tab. Check the next team." : "");
        return;
      }
    } catch { /* A session-only party remains playable. */ }
    setMode(1);
    navigate(ready ? "play" : "handoff");
  }
  function saveParty(next, onSaved, policy = "fallback", receipt) {
    if (partyPending.current) return;
    partyPending.current = true;
    function write() {
      const status = partySession.commit(party, next, policy, receipt);
      if (status === "failed") {
        setReview({...review, bankFailed: true});
        return;
      }
      if (status === "superseded") return;
      if (status === "changed") {
        showSavedParty("Party changed in another tab. Your last action wasn’t saved.");
        return;
      }
      if (status === "session" && policy !== "memory") {
        alert("Storage unavailable. Party changes last only this session.");
      }
      setParty(next);
      // Only saved turns can publish a permanent record or an achievement.
      if (status === "saved") onSaved?.();
      navigate(next ? "handoff" : "home");
    }
    // Serialize tabs where Web Locks is available. The snapshot check also
    // guards browsers without locks and reviews left open across handovers.
    if (navigator.locks?.request) {
      navigator.locks.request("wheesht:/riffpop/match", write)
        .catch(() => alert("Couldn’t save this turn. Please try again."))
        .finally(() => { partyPending.current = false; });
    } else {
      try { write(); } finally { partyPending.current = false; }
    }
  }
  function start() {
    if (isParty) {
      saveParty({
        names: teamNames,
        turn: 0,
        rounds: rounds,
        scores: teams.map(() => 0),
        seen: [],
        deck: currentPack,
        seconds: duration,
      });
      return;
    }
    const M = mode === 2 ? [...new Set(mix.flatMap((L) => collection[L].cards))] : currentPack.cards;
    ((M.length !== playingCards.length || M.some((L, ht) => playingCards[ht] !== L)) && setSeen([]),
      setPlayingCards(M),
      navigate("play"));
  }
  const teamIndex = party ? party.turn % party.names.length : 0,
    partyOver = party && party.turn >= party.rounds * party.names.length,
    seconds =
      isParty && party ? party.seconds : hard && challenge ? Math.ceil(duration * 0.65) : duration;
  function resultFor(M, L) {
    const Ft = challenge
        ? "Challenge · " +
          (hard ? "Hard" : "Standard") +
          (streakBonus ? " · streak bonus" : "") +
          (passPenalty ? " · −1 pass" : "")
        : isParty
          ? "Party turn"
          : modeNames[mode],
      yl = mode === 2 ? mix.map((Bl) => collection[Bl]) : [turnPack],
      Pl = yl.map(deckSignature).sort(),
      cu = {
        id: L.id,
        at: L.at,
        key: JSON.stringify([Pl, Ft, seconds]),
        name: yl.map((Bl) => Bl.name).join(" + "),
        mode: Ft,
        seconds: seconds,
        points: score(M),
        right: M.filter((Bl) => Bl.correct).length,
        total: M.length,
        streak: bestStreak(M),
      },
      Ha = mode === 2 ? -1 : basePacks.findIndex((Bl) => deckSignature(Bl) === Pl[0]);
    return {result: cu, pack: Ha, space: mode !== 2 && Pl[0] === deckSignature(expertPacks[0])};
  }
  function record(answers, review) {
    if (!review.completed) return;
    const {result, pack, space} = resultFor(answers, review);
    savePlayer(recordResult(review.base, result, pack, false, space));
  }
  const badges =
    review && !isParty && review.completed
      ? [
          ...(player.best.some((M) => M.id === review.id) ? ["Personal best"] : []),
          ...player.earned
            .filter((M) => !review.base.earned.includes(M))
            .map((M) => achievementRules[M][0]),
          ...expertPacks
            .slice(unlockCount(review.base), unlockCount(player))
            .map((M) => M.name + " unlocked"),
        ]
      : [];
  function bank(memoryOnly = false) {
    if (!party || partyOver || !review) return;
    const scores = party.scores.map((points, i) => points + (i === teamIndex ? score(results) : 0));
    const turn = party.turn + 1;
    const {result, pack, space} = resultFor(results, review);
    saveParty(
      {...party, scores, turn, seen: turnSeen},
      () => savePlayer(recordResult(review.base, result, pack, turn === party.rounds * party.names.length, space)),
      memoryOnly ? "memory" : "require-save",
      playerWarning || memoryOnly ? undefined : {before: playerSnapshot.current, result},
    );
  }
  if (screen === "play")
    return jsxRuntime.jsx("div", {
      className: winter ? "festive" : concept,
      children: jsxRuntime.jsx(Round, {
        cards: isParty ? turnPack.cards : playingCards,
        seen: isParty ? ((party == null ? void 0 : party.seen) ?? []) : seen,
        seconds: seconds,
        sound: sound ? mixer : null,
        threshold: sensitivity,
        reverse: reversed,
        score: score,
        onExit: () => navigate(isParty ? "handoff" : "setup"),
        onDone: (M, L, ht) => {
          var yl;
          const Ft = {
            base: player,
            id:
              ((yl = crypto.randomUUID) == null ? void 0 : yl.call(crypto)) ??
              Date.now() + "-" + Math.random(),
            at: Date.now(),
            completed: ht,
          };
          (setReview(Ft),
            isParty || record(M, Ft),
            isParty ? setTurnSeen(L) : setSeen(L),
            setResults(M),
            navigate("review"));
        },
      }),
    });
  const filteredPacks = collection
    .map((M, L) => ({
      d: M,
      i: L,
    }))
    .filter(
      ({ d: M, i: L }) =>
        (!favouritesOnly || favourites.includes(L)) &&
        (!newOnly || (L >= 15 && L < basePacks.length)) &&
        M.name.toLowerCase().includes(search.trim().toLowerCase()),
    );
  return jsxRuntime.jsxs("main", {
    className: "shell " + concept + (home ? " home" : "") + (winter ? " winter" : ""),
    children: [
      winter &&
        home &&
        jsxRuntime.jsx("div", {
          className: "snow",
        }),
      jsxRuntime.jsxs("header", {
        children: [
          jsxRuntime.jsxs("div", {
            className: "identity",
            children: [
              jsxRuntime.jsx("button", {
                className: "brand",
                onClick: () => navigate("home"),
                children: "RIFFPOP!",
              }),
              home &&
                jsxRuntime.jsx("p", {
                  children: "The forehead guessing game",
                }),
            ],
          }),
          home
            ? jsxRuntime.jsxs("div", {
                className: "header-tools",
                children: [
                  !(typeof __RIFFPOP_STANDALONE__ !== "undefined" && __RIFFPOP_STANDALONE__) && jsxRuntime.jsxs("a", {
                    href: "/games",
                    className: "wa-back games-link",
                    "aria-label": "Back to Games",
                    children: [jsxRuntime.jsx("span", {"aria-hidden": true, children: "←"}), "Games"],
                  }),
                  jsxRuntime.jsx(ScoresButton, {
                    player: player,
                    open: () => navigate("player"),
                  }),
                  jsxRuntime.jsx("button", {
                    "aria-label": "Settings",
                    onClick: () => navigate("settings"),
                    children: jsxRuntime.jsxs("svg", {
                      width: "25",
                      height: "25",
                      viewBox: "0 0 24 24",
                      fill: "none",
                      stroke: "currentColor",
                      strokeWidth: "2.5",
                      children: [
                        jsxRuntime.jsx("path", {
                          d: "M1 7h22M1 17h22",
                        }),
                        jsxRuntime.jsx("circle", {
                          fill: "white",
                          cx: "8",
                          cy: "7",
                          r: "3",
                        }),
                        jsxRuntime.jsx("circle", {
                          fill: "white",
                          cx: "16",
                          cy: "17",
                          r: "3",
                        }),
                      ],
                    }),
                  }),
                ],
              })
            : jsxRuntime.jsx("button", {
                "aria-label": "Close",
                onClick: () => navigate(screen === "edit" ? "library" : "home"),
                children: "×",
              }),
        ],
      }),
      home
        ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
            children: [
              jsxRuntime.jsx(Shelf, {
                all: collection,
                index: index,
                change: setIndex,
                open: () => setup(0),
                fav: favourites.includes(index),
                toggle: () => toggleFavourite(index),
                style: concept,
              }),
              jsxRuntime.jsxs("div", {
                className: "bottom",
                children: [
                  party &&
                    jsxRuntime.jsxs("button", {
                      onClick: () => {
                        openParty();
                      },
                      children: [partyOver ? "Leaderboard" : "Resume party", " →"],
                    }),
                  jsxRuntime.jsxs("button", {
                    className: "go",
                    onClick: () => setup(0),
                    children: [
                      "Quick Play",
                      " ",
                      jsxRuntime.jsx("svg", {
                        width: "26",
                        height: "26",
                        viewBox: "0 0 24 24",
                        children: jsxRuntime.jsx("path", {
                          d: "M4 20L20 4M5 4H20V19",
                          fill: "none",
                          stroke: "currentColor",
                          strokeWidth: "3",
                        }),
                      }),
                    ],
                  }),
                  jsxRuntime.jsxs("div", {
                    className: "row",
                    children: [
                      jsxRuntime.jsx("button", {
                        onClick: () => {
                          (setFavouritesOnly(false),
                            setNewOnly(false),
                            setSearch(""),
                            navigate("library"));
                        },
                        children: "All packs",
                      }),
                      jsxRuntime.jsx("button", {
                        onClick: () => setup(1),
                        children: "Game modes",
                      }),
                      jsxRuntime.jsx("button", {
                        onClick: () => {
                          const M = collection
                            .map((L, ht) => ht)
                            .filter((L) => L !== index && L !== 15);
                          setup(0, M[Math.floor(Math.random() * M.length)]);
                        },
                        children: "Surprise me",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        : jsxRuntime.jsxs(
            "div",
            {
              className: screen === "setup" ? "page setup" : "page",
              children: [
                playerWarning &&
                  ["player", "library", "review", "handoff", "setup"].includes(screen) &&
                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                    children: [
                      jsxRuntime.jsx("p", {role: "status", children: playerWarning}),
                      playerWarning === UNSAVED_PROGRESS &&
                        jsxRuntime.jsx("button", {
                          onClick: () => savePlayer(player),
                          children: "Retry saving progress",
                        }),
                    ],
                  }),
                screen === "player" &&
                  jsxRuntime.jsx(Scorebook, {
                    player: player,
                    save: savePlayer,
                    open: (M) => setup(0, expertStart + M),
                  }),
                screen === "settings" &&
                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                    children: [
                      jsxRuntime.jsx("h1", {
                        children: "Settings",
                      }),
                      jsxRuntime.jsx(SoundSettings, {
                        enabled: sound,
                        enable: setSound,
                        settings: mixer,
                        save: setMixer,
                      }),
                      jsxRuntime.jsx("h2", {
                        children: "Tilt sensitivity",
                      }),
                      jsxRuntime.jsx("div", {
                        className: "tabs",
                        children: sensitivities.map((M, L) =>
                          jsxRuntime.jsx(
                            "button",
                            {
                              "aria-pressed": sensitivity === M,
                              onClick: () => setSensitivity(M),
                              children: ["Low", "Medium", "High"][L],
                            },
                            M,
                          ),
                        ),
                      }),
                      jsxRuntime.jsxs("button", {
                        onClick: () => setReversed(!reversed),
                        children: ["Correct ", reversed ? "Face up ↑" : "Face down", " · Swap"],
                      }),
                      jsxRuntime.jsxs("button", {
                        "aria-pressed": winter,
                        onClick: () => setWinter(!winter),
                        children: ["Christmas edition · ", winter ? "On" : "Off"],
                      }),
                      jsxRuntime.jsx("h2", {
                        children: "Studio cuts",
                      }),
                      [
                        "A — Retro Arcade",
                        "B — Designer Toybox",
                        "C — Graphic Chaos",
                        "D — Riffpop!",
                      ].map((M) =>
                        jsxRuntime.jsx(
                          "button",
                          {
                            "aria-pressed": M[0] === concept,
                            onClick: () => (location.search = M[0]),
                            children: M,
                          },
                          M,
                        ),
                      ),
                      jsxRuntime.jsx("p", {
                        children:
                          "On iPhone, open in Safari and choose Share → Add to Home Screen. Play offline after the first full load.",
                      }),
                    ],
                  }),
                screen === "library" &&
                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                    children: [
                      jsxRuntime.jsx("h1", {
                        children: "All packs",
                      }),
                      jsxRuntime.jsxs("p", {
                        children: [
                          collection.length,
                          " packs ·",
                          " ",
                          collection.reduce((M, L) => M + L.cards.length, 0).toLocaleString("en-GB"),
                          " ",
                          "cards",
                        ],
                      }),
                      jsxRuntime.jsx("button", {
                        className: "go",
                        onClick: () => {
                          (setEditIndex(null), navigate("edit"));
                        },
                        children: "＋ Create or import",
                      }),
                      jsxRuntime.jsxs("div", {
                        className: "row",
                        children: [
                          jsxRuntime.jsx("input", {
                            type: "search",
                            "aria-label": "Search",
                            placeholder: "Search packs",
                            value: search,
                            onChange: (M) => setSearch(M.target.value),
                          }),
                          jsxRuntime.jsx("button", {
                            "aria-pressed": favouritesOnly,
                            onClick: () => setFavouritesOnly(!favouritesOnly),
                            children: "♥ Favourites",
                          }),
                        ],
                      }),
                      jsxRuntime.jsxs("button", {
                        "aria-pressed": newOnly,
                        onClick: () => setNewOnly(!newOnly),
                        children: ["✦ New packs (", basePacks.length - 15, ")"],
                      }),
                      !filteredPacks.length &&
                        jsxRuntime.jsx("p", {
                          children: search.trim()
                            ? "No matching packs."
                            : favouritesOnly
                              ? "Tap a pack’s heart to save it here."
                              : "No packs here yet.",
                        }),
                      filteredPacks.map(({ i: M, d: L }) =>
                        jsxRuntime.jsxs(
                          "div",
                          {
                            className: "library-pack",
                            style: {
                              backgroundColor:
                                "color-mix(in srgb," + packColour(L, M) + " 62%, var(--paper))",
                            },
                            children: [
                              jsxRuntime.jsxs("button", {
                                className: "item",
                                onClick: () => {
                                  setup(0, M);
                                },
                                children: [
                                  jsxRuntime.jsx(PackArt, {
                                    deck: L,
                                    index: M,
                                  }),
                                  jsxRuntime.jsxs("span", {
                                    children: [
                                      jsxRuntime.jsx("b", {
                                        title: L.name,
                                        children: L.name,
                                      }),
                                      jsxRuntime.jsxs("small", {
                                        children: [
                                          L.cards.length,
                                          " ",
                                          L.cards.length === 1 ? "card" : "cards",
                                        ],
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                              jsxRuntime.jsx("button", {
                                className: "heart",
                                "aria-label": "Favourite " + L.name,
                                "aria-pressed": favourites.includes(M),
                                onClick: () => toggleFavourite(M),
                                children: favourites.includes(M) ? "♥" : "♡",
                              }),
                            ],
                          },
                          M,
                        ),
                      ),
                    ],
                  }),
                screen === "edit" &&
                  jsxRuntime.jsx(Editor, {
                    dirty: editorDirty,
                    deck:
                      editIndex === "copy"
                        ? {
                            ...currentPack,
                            name: currentPack.name + " copy",
                          }
                        : editIndex === null
                          ? null
                          : collection[editIndex],
                    onClose: () => navigate("library"),
                    onSave: (M) => {
                      const L = typeof editIndex == "number" ? editIndex : expertStart;
                      commitLibrary({
                        packs:
                          L === expertStart
                            ? [...packs, M]
                            : packs.map((ht, Ft) => (Ft + basePacks.length === L ? M : ht)),
                      }) && ((editorDirty.current = false), setup(0, L));
                    },
                    onDelete:
                      typeof editIndex != "number"
                        ? void 0
                        : () => {
                            commitLibrary({
                              packs: packs.filter((M, L) => L + basePacks.length !== editIndex),
                              stars: stars
                                .filter((M) => M !== editIndex)
                                .map((M) => (M > editIndex ? M - 1 : M)),
                            }) && ((editorDirty.current = false), setIndex(0), navigate("library"));
                          },
                  }),
                screen === "setup" &&
                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                    children: [
                      jsxRuntime.jsx("h1", {
                        className: "pack-title",
                        title: mode === 2 ? void 0 : currentPack.name,
                        children: mode === 2 ? "Build a mix" : currentPack.name,
                      }),
                      jsxRuntime.jsx("div", {
                        className: "tabs modes",
                        role: "group",
                        "aria-label": "Game mode",
                        children: modeNames.map((M, L) =>
                          jsxRuntime.jsx(
                            "button",
                            {
                              "aria-pressed": mode === L,
                              onClick: () => setMode(L),
                              children: M,
                            },
                            M,
                          ),
                        ),
                      }),
                      jsxRuntime.jsx("div", {
                        className: "tabs duration",
                        role: "group",
                        "aria-label": "Round duration",
                        children: timers.map((M) =>
                          jsxRuntime.jsxs(
                            "button",
                            {
                              "aria-pressed": duration === M,
                              onClick: () => setDuration(M),
                              children: [M, "s"],
                            },
                            M,
                          ),
                        ),
                      }),
                      mode === 2 &&
                        jsxRuntime.jsxs(jsxRuntime.Fragment, {
                          children: [
                            jsxRuntime.jsx("p", {
                              children: "Choose at least two packs to shuffle together.",
                            }),
                            jsxRuntime.jsxs("div", {
                              className: "row",
                              children: [
                                jsxRuntime.jsx("button", {
                                  onClick: () =>
                                    setMix(collection.map((M, L) => L).filter((M) => M !== 15)),
                                  children: "All except GTA VI",
                                }),
                                jsxRuntime.jsx("button", {
                                  onClick: () => setMix([]),
                                  children: "Clear",
                                }),
                              ],
                            }),
                          ],
                        }),
                      mode !== 2 &&
                        index === 15 &&
                        jsxRuntime.jsx("p", {
                          role: "status",
                          children: "Contains GTA VI characters and locations. Spoilers ahead.",
                        }),
                      mode !== 2 &&
                        index === 19 &&
                        jsxRuntime.jsx("p", {
                          children: "Act it out without saying the words!",
                        }),
                      isParty &&
                        jsxRuntime.jsxs(jsxRuntime.Fragment, {
                          children: [
                            teams.map((M, L) =>
                              jsxRuntime.jsxs(
                                "div",
                                {
                                  className: "row",
                                  children: [
                                    jsxRuntime.jsxs("label", {
                                      className: "team-field",
                                      children: [
                                        jsxRuntime.jsx("span", {
                                          style: {
                                            background: teamColour(L),
                                          },
                                          children: L + 1,
                                        }),
                                        jsxRuntime.jsx("input", {
                                          "aria-label": "Team " + (L + 1),
                                          value: M,
                                          maxLength: 28,
                                          onChange: (ht) =>
                                            setTeams(
                                              teams.map((Ft, yl) => (L === yl ? ht.target.value : Ft)),
                                            ),
                                        }),
                                      ],
                                    }),
                                    teams.length > 2 &&
                                      jsxRuntime.jsx("button", {
                                        "aria-label": "Remove team " + (L + 1),
                                        style: {
                                          flex: "none",
                                        },
                                        onClick: () => setTeams(teams.filter((ht, Ft) => L !== Ft)),
                                        children: "−",
                                      }),
                                  ],
                                },
                                L,
                              ),
                            ),
                            duplicateNames &&
                              jsxRuntime.jsx("p", {
                                role: "status",
                                children: "Give each team a different name.",
                              }),
                            jsxRuntime.jsxs("div", {
                              className: "row",
                              children: [
                                jsxRuntime.jsx("button", {
                                  onClick: addTeam,
                                  children: "＋ Team",
                                }),
                                jsxRuntime.jsx("select", {
                                  "aria-label": "Rounds",
                                  value: rounds,
                                  onChange: (M) => setRounds(+M.target.value),
                                  children: partyRounds.map((M) =>
                                    jsxRuntime.jsxs(
                                      "option",
                                      {
                                        value: M,
                                        children: [M, " ", M === 1 ? "round" : "rounds", " each"],
                                      },
                                      M,
                                    ),
                                  ),
                                }),
                              ],
                            }),
                          ],
                        }),
                      challenge &&
                        jsxRuntime.jsxs(jsxRuntime.Fragment, {
                          children: [
                            jsxRuntime.jsx("button", {
                              "aria-pressed": hard,
                              onClick: () => setHard(!hard),
                              children: hard
                                ? "Hard · " + Math.ceil(duration * 0.65) + "s"
                                : "Standard · tap for hard",
                            }),
                            jsxRuntime.jsxs("button", {
                              "aria-pressed": streakBonus,
                              onClick: () => setStreakBonus(!streakBonus),
                              children: ["Every third in a row +1 · ", streakBonus ? "On" : "Off"],
                            }),
                            jsxRuntime.jsxs("button", {
                              "aria-pressed": passPenalty,
                              onClick: () => setPassPenalty(!passPenalty),
                              children: ["Pass −1 · ", passPenalty ? "On" : "Off"],
                            }),
                          ],
                        }),
                      jsxRuntime.jsxs("button", {
                        className: "go",
                        disabled:
                          mode === 2
                            ? mix.length < 2
                            : isParty && (duplicateNames || teamNames.includes("")),
                        onClick: () => {
                          (!isParty || !party || partyOver || confirm("Replace your current party?")) &&
                            start();
                        },
                        children: [
                          mode === 2
                            ? "Mix " + mix.length + " packs"
                            : isParty
                              ? "Start party"
                              : "Let’s play",
                          " ",
                          "→",
                        ],
                      }),
                      mode === 2
                        ? collection.map((M, L) =>
                            jsxRuntime.jsxs(
                              "button",
                              {
                                "aria-pressed": mix.includes(L),
                                onClick: () =>
                                  setMix(mix.includes(L) ? mix.filter((ht) => ht !== L) : [...mix, L]),
                                children: [mix.includes(L) ? "✓ " : "", M.name],
                              },
                              L,
                            ),
                          )
                        : jsxRuntime.jsxs(jsxRuntime.Fragment, {
                            children: [
                              jsxRuntime.jsxs("div", {
                                className: "row",
                                children: [
                                  jsxRuntime.jsx("button", {
                                    onClick: () => toggleFavourite(index),
                                    children: favourites.includes(index) ? "♥ Saved" : "♡ Save",
                                  }),
                                  jsxRuntime.jsx("button", {
                                    onClick: () => {
                                      (setEditIndex("copy"), navigate("edit"));
                                    },
                                    children: "Duplicate",
                                  }),
                                  index >= basePacks.length &&
                                    index < expertStart &&
                                    jsxRuntime.jsx("button", {
                                      onClick: () => {
                                        (setEditIndex(index), navigate("edit"));
                                      },
                                      children: "Edit",
                                    }),
                                ],
                              }),
                              jsxRuntime.jsxs("details", {
                                children: [
                                  jsxRuntime.jsxs("summary", {
                                    children: ["Preview ", currentPack.cards.length, " cards"],
                                  }),
                                  currentPack.cards.map((M, L) =>
                                    jsxRuntime.jsx(
                                      "p",
                                      {
                                        children: M,
                                      },
                                      L,
                                    ),
                                  ),
                                ],
                              }),
                            ],
                          }),
                    ],
                  }),
                screen === "review" &&
                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                    children: [
                      jsxRuntime.jsxs("h1", {
                        children: [
                          score(results),
                          " ",
                          Math.abs(score(results)) === 1 ? "point" : "points",
                          "!",
                        ],
                      }),
                      jsxRuntime.jsxs("div", {
                        className: "round-stats",
                        "aria-label": "Round statistics",
                        children: [
                          jsxRuntime.jsxs("div", {
                            children: [
                              jsxRuntime.jsx("strong", {
                                children: correct,
                              }),
                              jsxRuntime.jsx("span", {
                                children: "Correct",
                              }),
                            ],
                          }),
                          jsxRuntime.jsxs("div", {
                            children: [
                              jsxRuntime.jsx("strong", {
                                children: passed,
                              }),
                              jsxRuntime.jsx("span", {
                                children: "Passed",
                              }),
                            ],
                          }),
                          jsxRuntime.jsxs("div", {
                            children: [
                              jsxRuntime.jsxs("strong", {
                                children: [accuracy, "%"],
                              }),
                              jsxRuntime.jsx("span", {
                                children: "Accuracy",
                              }),
                            ],
                          }),
                        ],
                      }),
                      jsxRuntime.jsxs("p", {
                        children: [
                          isParty && party ? party.names[teamIndex] + " · " : "",
                          "Tap a card to fix the score.",
                        ],
                      }),
                      isParty && review?.bankFailed &&
                        jsxRuntime.jsx("p", {
                          role: "alert",
                          children: "Turn not saved. Free up space or allow storage, then retry. Continuing without saving skips this turn’s record and awards.",
                        }),
                      jsxRuntime.jsxs("button", {
                        className: "go",
                        onClick: () => (isParty ? bank() : navigate("play")),
                        children: [isParty ? (review?.bankFailed ? "Retry bank" : "Bank score") : "Play again", " →"],
                      }),
                      isParty && review?.bankFailed &&
                        jsxRuntime.jsx("button", {
                          onClick: () => bank(true),
                          children: "Continue without saving",
                        }),
                      !isParty &&
                        jsxRuntime.jsx("button", {
                          onClick: () => navigate("setup"),
                          children: "Change round settings",
                        }),
                      !!badges.length &&
                        jsxRuntime.jsxs("p", {
                          className: "new-awards",
                          role: "status",
                          children: ["★ ", badges.join(" · ")],
                        }),
                      !isParty &&
                        !(review != null && review.completed) &&
                        results.length > 0 &&
                        jsxRuntime.jsx("p", {
                          children: "Ended early · no record set.",
                        }),
                      !results.length &&
                        jsxRuntime.jsx("p", {
                          children: "No cards scored this round. Ready for another go?",
                        }),
                      results.map(({ word: M, correct: L }, ht) =>
                        jsxRuntime.jsxs(
                          "button",
                          {
                            style: {
                              background: L ? "#9aeac4" : "#ffb9aa",
                            },
                            onClick: () => {
                              const Ft = results.map((yl, Pl) =>
                                ht === Pl
                                  ? {
                                      word: M,
                                      correct: !L,
                                    }
                                  : yl,
                              );
                              (setResults(Ft), !isParty && review && record(Ft, review));
                            },
                            children: [L ? "✓" : "×", " ", M],
                          },
                          ht,
                        ),
                      ),
                    ],
                  }),
                screen === "handoff" &&
                  party &&
                  jsxRuntime.jsxs(jsxRuntime.Fragment, {
                    children: [
                      partyOver
                        ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
                            children: [
                              jsxRuntime.jsxs("h1", {
                                children: [
                                  "★",
                                  " ",
                                  party.names
                                    .filter((M, L) => party.scores[L] === standings[0].s)
                                    .join(" & "),
                                  " ",
                                  "on top!",
                                ],
                              }),
                              jsxRuntime.jsx("div", {
                                className: "party",
                                children: Array.from(
                                  {
                                    length: 32,
                                  },
                                  (M, L) =>
                                    jsxRuntime.jsx(
                                      "i",
                                      {
                                        style: {
                                          left: L * 3 + "%",
                                          animationDelay: L * 0.055 + "s",
                                        },
                                      },
                                      L,
                                    ),
                                ),
                              }),
                              jsxRuntime.jsx("button", {
                                className: "go",
                                onClick: () => {
                                  saveParty({
                                    ...party,
                                    turn: 0,
                                    scores: party.scores.map(() => 0),
                                  });
                                },
                                children: "Rematch",
                              }),
                              jsxRuntime.jsx("button", {
                                onClick: () => {
                                  saveParty(null);
                                },
                                children: "Finish party",
                              }),
                            ],
                          })
                        : jsxRuntime.jsxs(jsxRuntime.Fragment, {
                            children: [
                              jsxRuntime.jsxs("p", {
                                className: "round-pack",
                                children: [
                                  "Round ",
                                  1 + Math.floor(party.turn / party.names.length),
                                  " of",
                                  " ",
                                  party.rounds,
                                  " · ",
                                  turnPack.name,
                                ],
                              }),
                              jsxRuntime.jsxs("h1", {
                                className: "handoff",
                                children: [
                                  jsxRuntime.jsx("small", {
                                    children: "Pass to ",
                                  }),
                                  jsxRuntime.jsx("span", {
                                    style: {
                                      background: teamColour(teamIndex),
                                    },
                                    children: party.names[teamIndex],
                                  }),
                                ],
                              }),
                              jsxRuntime.jsx("button", {
                                className: "go",
                                onClick: () => openParty(true),
                                children: "Ready →",
                              }),
                            ],
                          }),
                      jsxRuntime.jsx("div", {
                        className: "standings",
                        children: standings.map(({ n: M, s: L, i: ht }) =>
                          jsxRuntime.jsxs(
                            "h2",
                            {
                              "aria-current": !partyOver && ht === teamIndex ? "step" : void 0,
                              children: [
                                jsxRuntime.jsxs("span", {
                                  style: {
                                    background: teamColour(ht),
                                  },
                                  children: [standings.findIndex((Ft) => Ft.s === L) + 1, ".", " "],
                                }),
                                jsxRuntime.jsx("b", {
                                  children: M,
                                }),
                                jsxRuntime.jsxs("strong", {
                                  children: [" · ", L],
                                }),
                              ],
                            },
                            ht,
                          ),
                        ),
                      }),
                    ],
                  }),
              ],
            },
            screen,
          ),
    ],
  });
}
export { teamColour, modeNames, PLAYER_KEY, App };
