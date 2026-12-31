/* Riffpop guest application. See README.md. */
import { jsxRuntime, React } from "./runtime.js";
import { PackArt } from "./designer.js";
import { defaultDesign, motifs } from "./design.js";
import { expertPacks } from "./catalog.js";
import { unlockCount, achievementRules } from "./records.js";

function Avatar({ index: index }) {
  return jsxRuntime.jsx(PackArt, {
    index: 0,
    deck: {
      name: "",
      cards: [],
      design: {
        ...defaultDesign,
        motif: motifs[index],
      },
    },
  });
}

function ScoresButton({ player: player, open: open }) {
  return jsxRuntime.jsx("button", {
    "aria-label": "My scores",
    className: "my-score",
    onClick: open,
    children: player.name
      ? jsxRuntime.jsx(Avatar, {
          index: player.avatar,
        })
      : jsxRuntime.jsxs("svg", {
          viewBox: "0 0 48 48",
          fill: "none",
          "aria-hidden": "true",
          stroke: "currentColor",
          strokeWidth: "3.4",
          strokeLinejoin: "round",
          strokeLinecap: "round",
          children: [
            jsxRuntime.jsx("path", {
              fill: "#fff8db",
              d: "M13 12H4Q5 28 18 26M35 12H44Q43 28 30 26",
            }),
            jsxRuntime.jsx("path", {
              fill: "#ff874d",
              d: "M10 6H38L35 22Q34 28 27 30L28 37H34V42H14V37H20L21 30Q14 28 13 22Z",
            }),
            jsxRuntime.jsx("path", {
              d: "M19 15v3m10-3v3m-9 5q4 4 8 0",
            }),
          ],
        }),
  });
}

function Scorebook({ player: player, save: save, open: open }) {
  const [editing, setEditing] = React.useState(false),
    [nickname, setNickname] = React.useState(player.name),
    [avatar, setAvatar] = React.useState(player.avatar),
    [history, setHistory] = React.useState(false),
    records = history ? player.recent : player.best;
  return jsxRuntime.jsxs("section", {
    className: "scorebook",
    children: [
      jsxRuntime.jsx("h1", {
        children: "My scores",
      }),
      jsxRuntime.jsxs("div", {
        className: "player-ticket",
        children: [
          jsxRuntime.jsx("span", {
            children: jsxRuntime.jsx(Avatar, {
              index: player.avatar,
            }),
          }),
          jsxRuntime.jsxs("div", {
            children: [
              jsxRuntime.jsx("strong", {
                children: player.name || "Guest",
              }),
              jsxRuntime.jsx("small", {
                children: "On this device only",
              }),
            ],
          }),
          jsxRuntime.jsx("button", {
            "aria-expanded": editing,
            onClick: () => {
              (setNickname(player.name), setAvatar(player.avatar), setEditing(!editing));
            },
            children: editing ? "Cancel" : "Edit",
          }),
        ],
      }),
      editing &&
        jsxRuntime.jsxs("form", {
          className: "nickname",
          onSubmit: (q) => {
            (q.preventDefault(),
              save({
                ...player,
                name: nickname.trim(),
                avatar: avatar,
              }),
              setEditing(false));
          },
          children: [
            jsxRuntime.jsxs("label", {
              children: [
                "Nickname",
                jsxRuntime.jsx("input", {
                  maxLength: 20,
                  autoComplete: "off",
                  value: nickname,
                  placeholder: "Guest",
                  onChange: (q) => setNickname(q.target.value),
                }),
              ],
            }),
            jsxRuntime.jsx("div", {
              role: "group",
              "aria-label": "Choose avatar",
              children: motifs.map((q, w) =>
                jsxRuntime.jsx(
                  "button",
                  {
                    type: "button",
                    "aria-label": q,
                    "aria-pressed": w === avatar,
                    onClick: () => setAvatar(w),
                    children: jsxRuntime.jsx(Avatar, {
                      index: w,
                    }),
                  },
                  q,
                ),
              ),
            }),
            jsxRuntime.jsx("small", {
              children: "One local profile. Renaming keeps all scores. Leave blank to play as Guest.",
            }),
            jsxRuntime.jsx("button", {
              className: "go",
              children: "Save profile",
            }),
          ],
        }),
      jsxRuntime.jsxs("div", {
        className: "record-tabs",
        children: [
          jsxRuntime.jsx("button", {
            "aria-pressed": !history,
            onClick: () => setHistory(false),
            children: "High scores",
          }),
          jsxRuntime.jsx("button", {
            "aria-pressed": history,
            onClick: () => setHistory(true),
            children: "Recent",
          }),
        ],
      }),
      jsxRuntime.jsx("p", {
        className: "legend",
        children: history
          ? "Last 30 finished rounds and banked turns."
          : "Best by pack, mode and timer. Party scores are team turns.",
      }),
      records.length
        ? jsxRuntime.jsx("ol", {
            className: "records",
            children: records.map((q) =>
              jsxRuntime.jsxs(
                "li",
                {
                  children: [
                    jsxRuntime.jsxs("div", {
                      children: [
                        jsxRuntime.jsx("b", {
                          children: q.name,
                        }),
                        jsxRuntime.jsxs("small", {
                          children: [q.mode, " · ", q.seconds, "s · ", q.right, "/", q.total, " right"],
                        }),
                        jsxRuntime.jsxs("small", {
                          children: [
                            new Date(q.at).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }),
                            " ",
                            "· Streak ",
                            q.streak,
                          ],
                        }),
                      ],
                    }),
                    jsxRuntime.jsxs("strong", {
                      children: [
                        q.points,
                        jsxRuntime.jsx("small", {
                          children: "pts",
                        }),
                      ],
                    }),
                  ],
                },
                q.id,
              ),
            ),
          })
        : jsxRuntime.jsx("p", {
            className: "starting",
            children: "Finish a round to set your first score.",
          }),
      jsxRuntime.jsx("h2", {
        children: "Expert packs",
      }),
      expertPacks.map((q, w) =>
        jsxRuntime.jsxs(
          "button",
          {
            className: "expert",
            disabled: w >= unlockCount(player),
            onClick: () => open(w),
            children: [
              jsxRuntime.jsx(PackArt, {
                deck: q,
                index: w,
              }),
              jsxRuntime.jsxs("span", {
                children: [
                  jsxRuntime.jsx("b", {
                    children: q.name,
                  }),
                  jsxRuntime.jsx("small", {
                    children:
                      w < unlockCount(player)
                        ? "Play 30 cards →"
                        : w === 0
                          ? "Get 5 in a row or play 3 original packs."
                          : "Get 6 right in a Deep Space round.",
                  }),
                ],
              }),
            ],
          },
          q.name,
        ),
      ),
      jsxRuntime.jsxs("h2", {
        children: [
          "Achievements",
          " ",
          jsxRuntime.jsxs("span", {
            children: [player.earned.length, "/", achievementRules.length],
          }),
        ],
      }),
      jsxRuntime.jsx("ul", {
        className: "medals",
        children: achievementRules.map(([q, w], P) =>
          jsxRuntime.jsxs(
            "li",
            {
              className: player.earned.includes(P) ? "earned" : "",
              children: [
                jsxRuntime.jsx("span", {
                  "aria-hidden": "true",
                  children: player.earned.includes(P) ? "★" : P + 1,
                }),
                jsxRuntime.jsxs("div", {
                  children: [
                    jsxRuntime.jsx("b", {
                      children: q,
                    }),
                    jsxRuntime.jsxs("small", {
                      children: [
                        player.earned.includes(P) ? "Earned · " : "",
                        w,
                        P === 3 && !player.earned.includes(P) ? " " + player.sampled.length + "/3" : "",
                      ],
                    }),
                  ],
                }),
              ],
            },
            q,
          ),
        ),
      }),
      jsxRuntime.jsx("p", {
        className: "legend",
        children:
          "Finish the timer or clear the pack. Party turns count when banked. Review edits update your record.",
      }),
    ],
  });
}
export { Avatar, ScoresButton, Scorebook };
