/* Riffpop guest application. See README.md. */
import { jsxRuntime, React } from "./runtime.js";
import { accents, palettes, coverColour, motifs, patterns, defaultDesign } from "./design.js";
import { BuiltInArt } from "./artwork.js";

const outline = "#191625";

const ivory = "#fff7df";

const blush = "#ff7cad";

function Sticker({ x: x, y: y, s = 1, tilt = 0 }) {
  return jsxRuntime.jsxs("g", {
    transform: `translate(${x} ${y}) rotate(${tilt}) scale(${s})`,
    strokeWidth: "5",
    children: [
      [-1, 1].map((j) =>
        jsxRuntime.jsxs(
          "g",
          {
            transform: `translate(${16 * j} 0)`,
            children: [
              jsxRuntime.jsx("ellipse", {
                rx: "16",
                ry: "24",
                fill: ivory,
              }),
              jsxRuntime.jsx("ellipse", {
                cx: "4",
                cy: "4",
                rx: "9",
                ry: "15",
                fill: outline,
                stroke: "none",
              }),
              jsxRuntime.jsx("circle", {
                cx: "7",
                cy: "-2",
                r: "3.5",
                fill: "white",
                stroke: "none",
              }),
              jsxRuntime.jsx("ellipse", {
                cx: j * 22,
                cy: "20",
                rx: "9",
                ry: "5",
                fill: blush,
                stroke: "none",
              }),
            ],
          },
          j,
        ),
      ),
      jsxRuntime.jsx("path", {
        d: "M-15 32Q0 35 18 28Q8 62-15 32Z",
        fill: outline,
      }),
      jsxRuntime.jsx("path", {
        d: "M-4 39Q6 33 10 38Q4 45-4 39",
        stroke: "none",
        fill: blush,
      }),
    ],
  });
}

function Motif({ motif: motif, accent: accent }) {
  switch (motif) {
    case "rocket":
      return jsxRuntime.jsxs("g", {
        transform: "rotate(28 120 125)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M97 153Q77 185 121 235Q159 181 144 153Z",
            fill: "#ff5238",
          }),
          jsxRuntime.jsx("path", {
            d: "M104 164Q104 184 121 207Q134 180 136 164",
            fill: "#ffdc42",
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M88 98Q24 133 50 200L95 154M152 98Q216 133 190 200L145 154",
            fill: accent,
          }),
          jsxRuntime.jsx("path", {
            d: "M85 163Q56 75 120 9Q185 75 155 163Z",
            fill: ivory,
          }),
          jsxRuntime.jsx("path", {
            d: "M84 65Q93 36 120 9Q147 36 156 65Q120 48 84 65Z",
            fill: accent,
          }),
          jsxRuntime.jsx("rect", {
            x: "84",
            y: "153",
            width: "72",
            height: "20",
            rx: "8",
            fill: outline,
          }),
          jsxRuntime.jsx("path", {
            d: "M98 163H140",
            stroke: accent,
          }),
          jsxRuntime.jsx(Sticker, {
            x: 119,
            y: 93,
            s: 0.99,
            tilt: -10,
          }),
        ],
      });
    case "shark":
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-10 120 125)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M92 92Q94 53 64 18Q124 20 144 84",
            fill: accent,
          }),
          jsxRuntime.jsx("path", {
            d: "M53 120Q31 84 8 82L19 133L8 178Q47 165 62 142",
            fill: accent,
          }),
          jsxRuntime.jsx("path", {
            d: "M45 137C47 34 212 39 230 137Q198 219 101 192Q69 179 45 137",
            fill: "#65c7ff",
          }),
          jsxRuntime.jsx("path", {
            d: "M85 166Q163 164 230 137Q196 218 101 192Z",
            fill: ivory,
          }),
          jsxRuntime.jsx("path", {
            d: "M119 147Q165 144 229 119L230 137Q178 198 119 147Z",
            fill: outline,
          }),
          jsxRuntime.jsx("path", {
            d: "M131 148L146 161L153 144L172 156L174 138L194 149L196 131L212 140L218 125Z",
            fill: ivory,
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M92 131L62 199Q111 199 128 161",
            fill: accent,
          }),
          jsxRuntime.jsx("path", {
            d: "M72 109L66 124M85 109L79 124",
            fill: "none",
          }),
          jsxRuntime.jsx(Sticker, {
            x: 151,
            y: 96,
            s: 0.87,
            tilt: -3,
          }),
        ],
      });
    case "cherry":
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-9 120 125)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M71 133Q147 92 151 23Q150 75 169 133",
            fill: "none",
            strokeWidth: "11",
          }),
          jsxRuntime.jsx("path", {
            d: "M151 25Q66-8 39 51Q115 87 151 25",
            fill: "#59e680",
          }),
          jsxRuntime.jsx("path", {
            d: "M190 104Q235 104 226 157C218 220 134 228 120 172Q109 98 161 107Q170 112 190 104Z",
            fill: accent,
          }),
          jsxRuntime.jsx("path", {
            d: "M47 93Q66 96 79 99Q133 87 135 142C129 218 19 203 14 139Q10 95 47 93Z",
            fill: "#ff605c",
          }),
          jsxRuntime.jsx("path", {
            d: "M31 128Q32 116 43 112M191 119Q202 118 208 128",
            stroke: ivory,
            fill: "none",
          }),
          jsxRuntime.jsx(Sticker, {
            x: 81,
            y: 130,
            s: 0.81,
            tilt: 11,
          }),
          jsxRuntime.jsx(Sticker, {
            x: 174,
            y: 143,
            s: 0.75,
            tilt: -5,
          }),
        ],
      });
    case "ghost":
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-8 120 125)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M42 189Q34 166 51 123Q20 117 16 85Q18 63 53 88C63 6 192 6 193 91Q227 57 227 95Q224 119 193 133Q192 165 216 183Q201 211 175 191Q156 226 124 196Q103 227 82 190Q57 210 42 189Z",
            fill: ivory,
          }),
          jsxRuntime.jsx("path", {
            d: "M50 143Q87 158 125 138Q164 118 194 149Q199 172 216 183Q201 211 175 191Q156 226 124 196Q103 227 82 190Q57 210 42 189Z",
            fill: accent,
          }),
          jsxRuntime.jsx(Sticker, {
            x: 124,
            y: 82,
            s: 1.1,
            tilt: 8,
          }),
          jsxRuntime.jsx("path", {
            d: "M141 37L134 9L164 25L179 10L185 49Z",
            fill: accent,
          }),
        ],
      });
  }
}

function CustomArt({ design: design }) {
  const m = accents[design.accent];
  return jsxRuntime.jsxs("svg", {
    viewBox: "0 0 240 240",
    width: "100%",
    height: "100%",
    "aria-hidden": "true",
    "data-motif": design.motif,
    fill: ivory,
    stroke: outline,
    strokeWidth: 6,
    strokeLinejoin: "round",
    strokeLinecap: "round",
    children: [
      jsxRuntime.jsx("path", {
        d: "M26 16Q29 37 44 38Q29 39 26 60Q24 39 9 38Q24 37 26 16Z",
        fill: m,
      }),
      jsxRuntime.jsx("path", {
        d: "M205 28L211 42L224 47L211 52L205 67L199 52L186 47L199 42Z",
        strokeWidth: "4",
      }),
      jsxRuntime.jsx(Motif, {
        motif: design.motif,
        accent: m,
      }),
    ],
  });
}

const packColour = (o, m) => (o.design ? palettes[o.design.palette] : coverColour(m));

function PackArt({ deck: deck, index: index }) {
  return deck.design
    ? jsxRuntime.jsx(CustomArt, {
        design: deck.design,
      })
    : jsxRuntime.jsx(BuiltInArt, {
        index: index,
      });
}

const optionLabels = {
  motif: "Mascot",
  palette: "Colour",
  accent: "Accent",
  pattern: "Print",
};

const designOptions = {
  motif: motifs,
  palette: Object.keys(palettes),
  accent: Object.keys(accents),
  pattern: patterns,
};

function Designer({ name: name, count: count, design: design, change: change }) {
  const [j, A] = React.useState(false),
    [H, B] = React.useState("motif"),
    Q = design ?? defaultDesign;
  return jsxRuntime.jsxs("div", {
    className: "cover-tools",
    children: [
      jsxRuntime.jsxs("button", {
        className: "cover-toggle",
        "aria-expanded": j,
        onClick: () => A(!j),
        children: [
          design &&
            jsxRuntime.jsx(CustomArt, {
              design: design,
            }),
          jsxRuntime.jsx("span", {
            children: "Design cover",
          }),
          jsxRuntime.jsx("b", {
            "aria-hidden": "true",
            children: j ? "−" : "+",
          }),
        ],
      }),
      j &&
        jsxRuntime.jsxs("div", {
          className: "cover-workshop",
          children: [
            jsxRuntime.jsx("div", {
              className: "cover-stage",
              "aria-label": "Cover preview",
              role: "img",
              children: jsxRuntime.jsxs("div", {
                className: "pack cover-preview",
                "data-print": Q.pattern,
                style: {
                  backgroundColor: palettes[Q.palette],
                },
                children: [
                  jsxRuntime.jsx("span", {
                    className: "foil",
                    children: "RIFFPOP!　✦　YOU",
                  }),
                  jsxRuntime.jsx("strong", {
                    className: "long",
                    "data-custom": "true",
                    children: name || "Your pack",
                  }),
                  jsxRuntime.jsx("span", {
                    className: "art",
                    children: jsxRuntime.jsx(CustomArt, {
                      design: Q,
                    }),
                  }),
                  jsxRuntime.jsxs("span", {
                    className: "strap",
                    children: [count, " CARDS"],
                  }),
                ],
              }),
            }),
            jsxRuntime.jsx("div", {
              className: "cover-row",
              role: "group",
              "aria-label": "Customise",
              children: Object.keys(optionLabels).map((R) =>
                jsxRuntime.jsx(
                  "button",
                  {
                    "aria-pressed": H === R,
                    onClick: () => B(R),
                    children: optionLabels[R],
                  },
                  R,
                ),
              ),
            }),
            jsxRuntime.jsx("div", {
              className: "cover-row",
              role: "group",
              "aria-label": optionLabels[H],
              children: designOptions[H].map((R) =>
                jsxRuntime.jsx(
                  "button",
                  {
                    "aria-pressed": !!design && Q[H] === R,
                    "aria-label": R,
                    onClick: () =>
                      change({
                        ...Q,
                        [H]: R,
                      }),
                    children:
                      H === "motif"
                        ? jsxRuntime.jsx(CustomArt, {
                            design: {
                              ...Q,
                              motif: R,
                            },
                          })
                        : jsxRuntime.jsx("span", {
                            "data-print": H === "pattern" ? R : void 0,
                            style: {
                              backgroundColor:
                                H === "palette"
                                  ? palettes[R]
                                  : H === "accent"
                                    ? accents[R]
                                    : palettes[Q.palette],
                            },
                          }),
                  },
                  R,
                ),
              ),
            }),
            jsxRuntime.jsxs("div", {
              className: "pe-bar",
              children: [
                design
                  ? jsxRuntime.jsx("button", {
                      onClick: () => change(),
                      children: "Reset",
                    })
                  : jsxRuntime.jsx("button", {
                      onClick: () => change(defaultDesign),
                      children: "Use preview",
                    }),
                jsxRuntime.jsx("button", {
                  onClick: () => A(false),
                  children: "Done",
                }),
              ],
            }),
          ],
        }),
    ],
  });
}
export {
  outline,
  ivory,
  blush,
  Sticker,
  Motif,
  CustomArt,
  packColour,
  PackArt,
  optionLabels,
  designOptions,
  Designer,
};
