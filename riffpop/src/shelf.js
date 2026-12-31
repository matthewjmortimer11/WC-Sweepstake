/* Riffpop guest application. See README.md. */
import { React, jsxRuntime } from "./runtime.js";
import { packColour, PackArt } from "./designer.js";
import { basePacks } from "./catalog.js";

function Shelf({
  all: all,
  index: index,
  change: change,
  open: open,
  fav: fav,
  toggle: toggle,
  style: style,
}) {
  const startX = React.useRef(0),
    lastSwipe = React.useRef(0);
  function step(D) {
    change((index + D + all.length) % all.length);
  }
  return jsxRuntime.jsxs("section", {
    className: "shelf",
    children: [
      jsxRuntime.jsx("div", {
        className: "stage",
        onPointerDown: (D) => {
          startX.current = D.clientX;
        },
        onPointerUp: (D) => {
          const S = D.clientX - startX.current;
          Math.abs(S) > 40 && ((lastSwipe.current = Date.now()), step(S < 0 ? 1 : -1));
        },
        children: [-1, 0, 1].map((D) => {
          var w;
          const S = (index + D + all.length) % all.length,
            z = all[S],
            q = z.name.length > 10;
          return jsxRuntime.jsxs(
            "button",
            {
              className: "pack pos" + D,
              "data-print": (w = z.design) == null ? void 0 : w.pattern,
              style: {
                backgroundColor: packColour(z, S),
              },
              onClick: () => {
                Date.now() - lastSwipe.current > 350 && (D ? step(D) : open());
              },
              "aria-label": z.name,
              children: [
                jsxRuntime.jsxs("span", {
                  className: "foil",
                  children: ["RIFFPOP!　✦　", String(S + 1).padStart(2, "0")],
                }),
                jsxRuntime.jsx("strong", {
                  className: q ? "long" : "",
                  "data-custom": S >= basePacks.length || void 0,
                  style: {
                    paddingInline:
                      z.name === "Historical Figures" || z.name === "Christmas Films" ? "6%" : void 0,
                    fontSize:
                      Math.min(
                        q ? 14 : 19,
                        Math.max(
                          10,
                          155 / z.name.split(" ").reduce((P, I) => Math.max(P, I.length), 1),
                        ),
                      ) + "cqw",
                  },
                  children: z.name,
                }),
                jsxRuntime.jsx("span", {
                  className: "art",
                  children: jsxRuntime.jsx(PackArt, {
                    deck: z,
                    index: S,
                  }),
                }),
                jsxRuntime.jsx("span", {
                  className: "strap",
                  children: style === "A" ? "PLAYER 1" : z.cards.length + " CARDS",
                }),
              ],
            },
            S,
          );
        }),
      }),
      jsxRuntime.jsxs("div", {
        className: "controls",
        children: [
          jsxRuntime.jsx("button", {
            "aria-label": "Previous pack",
            onClick: () => step(-1),
            children: "←",
          }),
          jsxRuntime.jsx("button", {
            "aria-label": "Favourite",
            "aria-pressed": fav,
            onClick: toggle,
            children: fav ? "♥" : "♡",
          }),
          jsxRuntime.jsxs("b", {
            children: [String(index + 1).padStart(2, "0"), " / ", all.length],
          }),
          jsxRuntime.jsx("button", {
            "aria-label": "Next pack",
            onClick: () => step(1),
            children: "→",
          }),
        ],
      }),
    ],
  });
}
export { Shelf };
