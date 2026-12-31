/* Riffpop guest application. See README.md. */
import { React, ReactDefault, jsxRuntime } from "./runtime.js";
import { splitCards, deduplicate, parsePack } from "./decks.js";
import { Designer } from "./designer.js";

const PAGE_SIZE = 15;

function Editor({ dirty: dirty, deck: deck, onSave: onSave, onClose: onClose, onDelete: onDelete }) {
  const [name, setName] = React.useState((deck == null ? void 0 : deck.name) ?? ""),
    [design, setDesign] = React.useState(deck == null ? void 0 : deck.design),
    [cards, setCards] = React.useState((deck == null ? void 0 : deck.cards) ?? []),
    [paste, setPaste] = React.useState(""),
    [page, setPage] = React.useState(0),
    [notice, setNotice] = React.useState(""),
    fileInput = React.useRef(null),
    incoming = React.useMemo(() => splitCards(paste), [paste]),
    { words: words, repeats: repeats } = React.useMemo(
      () => deduplicate([...cards, ...incoming]),
      [cards, incoming],
    ),
    draft = {
      name: name.trim(),
      cards: words,
      ...(design
        ? {
            design: design,
          }
        : {}),
    },
    valid = !!(draft.name && words.length),
    changed =
      design !== (deck == null ? void 0 : deck.design) ||
      name !== ((deck == null ? void 0 : deck.name) ?? "") ||
      (cards !== (deck == null ? void 0 : deck.cards) && (deck !== null || cards.length > 0)) ||
      paste !== "";
  ReactDefault.useLayoutEffect(() => {
    dirty.current = changed;
  }, [dirty, changed]);
  const activePage = Math.min(page, Math.max(0, Math.ceil(cards.length / PAGE_SIZE) - 1)),
    offset = activePage * PAGE_SIZE;
  function addCards() {
    (setPage(Math.floor(Math.max(0, words.length - 1) / PAGE_SIZE)),
      setCards(words),
      setNotice(repeats ? repeats + " duplicate(s) removed." : ""),
      setPaste(""));
  }
  async function importFile(At) {
    try {
      const _t = await At.text(),
        it = parsePack(_t);
      if (
        (name || paste || cards.length || design) &&
        !confirm("Replace the draft with this file? Save to keep the change.")
      )
        return;
      (setDesign(it.design), setCards(it.cards), setName(it.name), setPaste(""), setPage(0));
      const O = JSON.parse(_t).cards.length - it.cards.length;
      setNotice(O ? "Skipped " + O + " blank or repeated cards." : "Loaded. Save to keep this pack.");
    } catch {
      setNotice("Choose a Riffpop JSON file with a name and at least one card.");
    }
  }
  async function exportPack(At) {
    var it;
    const _t = new File(
      [JSON.stringify(draft, null, 2)],
      "riffpop-" + draft.name.replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 48) + ".json",
      {
        type: "application/json",
      },
    );
    try {
      if (At)
        (it = navigator.canShare) != null &&
        it.call(navigator, {
          files: [_t],
        })
          ? await navigator.share({
              files: [_t],
            })
          : navigator.share
            ? await navigator.share({
                title: draft.name,
                text: draft.cards.join(`
`),
              })
            : (await navigator.clipboard.writeText(
                draft.cards.join(`
`),
              ),
              setNotice("Cards copied. Paste into a new pack."));
      else {
        const O = document.createElement("a");
        ((O.href = URL.createObjectURL(_t)),
          (O.download = _t.name),
          document.body.append(O),
          O.click(),
          O.remove(),
          setTimeout(() => URL.revokeObjectURL(O.href), 3e4));
      }
    } catch (O) {
      (O instanceof Error && O.name === "AbortError") ||
        setNotice("Sharing unavailable. Export a file instead.");
    }
  }
  return jsxRuntime.jsxs("section", {
    className: "pack-edit",
    children: [
      jsxRuntime.jsxs("div", {
        className: "pe-bar",
        children: [
          jsxRuntime.jsx("button", {
            onClick: onClose,
            children: "Back",
          }),
          jsxRuntime.jsx("input", {
            hidden: true,
            ref: fileInput,
            type: "file",
            accept: ".json,application/json",
            "aria-label": "Select pack file",
            onChange: (At) => {
              var it;
              const _t = (it = At.target.files) == null ? void 0 : it[0];
              ((At.target.value = ""), _t && importFile(_t));
            },
          }),
          jsxRuntime.jsx("button", {
            onClick: () => {
              var At;
              return (At = fileInput.current) == null ? void 0 : At.click();
            },
            children: "Import JSON",
          }),
        ],
      }),
      jsxRuntime.jsx("h2", {
        children: deck ? "Edit pack" : "New pack",
      }),
      jsxRuntime.jsxs("label", {
        children: [
          "Pack name",
          jsxRuntime.jsx("input", {
            placeholder: "Friday night legends",
            value: name,
            onChange: (At) => setName(At.target.value),
          }),
        ],
      }),
      jsxRuntime.jsx(Designer, {
        name: name.trim(),
        count: words.length,
        design: design,
        change: setDesign,
      }),
      jsxRuntime.jsxs("label", {
        children: [
          "Add cards",
          jsxRuntime.jsx("textarea", {
            rows: 3,
            value: paste,
            placeholder: "Separate with commas or new lines",
            onChange: (At) => {
              (setPaste(At.target.value), setNotice(""));
            },
          }),
        ],
      }),
      jsxRuntime.jsxs("p", {
        role: "status",
        children: [
          notice,
          " ",
          repeats > 0 &&
            jsxRuntime.jsxs("span", {
              children: [repeats, " ", repeats === 1 ? "duplicate" : "duplicates", " will be skipped."],
            }),
        ],
      }),
      jsxRuntime.jsxs("div", {
        className: "pe-bar",
        children: [
          jsxRuntime.jsxs("strong", {
            children: [words.length, " ", words.length === 1 ? "card" : "cards"],
          }),
          jsxRuntime.jsx("button", {
            disabled: !incoming.length && !repeats,
            onClick: addCards,
            children: incoming.length ? "Add & preview" : "Remove duplicates",
          }),
        ],
      }),
      jsxRuntime.jsx("button", {
        className: "pe-save",
        disabled: !valid,
        onClick: () => onSave(draft),
        children: "Save pack",
      }),
      cards.length > 0 &&
        jsxRuntime.jsxs("div", {
          className: "pe-cards",
          children: [
            cards.slice(offset, offset + PAGE_SIZE).map((At, _t) => {
              const it = offset + _t;
              return jsxRuntime.jsxs(
                "div",
                {
                  className: "pe-bar",
                  children: [
                    jsxRuntime.jsx("small", {
                      children: it + 1,
                    }),
                    jsxRuntime.jsx("input", {
                      "aria-label": "Card " + (it + 1),
                      value: At,
                      onChange: (O) => {
                        const J = cards.slice();
                        ((J[it] = O.target.value), setCards(J), setNotice(""));
                      },
                    }),
                    jsxRuntime.jsx("button", {
                      "aria-label": "Delete card " + (it + 1),
                      onClick: () => {
                        (setCards(cards.filter((O, J) => J !== it)), setNotice(""));
                      },
                      children: "×",
                    }),
                  ],
                },
                it,
              );
            }),
            cards.length > PAGE_SIZE &&
              jsxRuntime.jsxs("div", {
                className: "pe-bar",
                children: [
                  jsxRuntime.jsx("button", {
                    disabled: !activePage,
                    onClick: () => setPage(activePage - 1),
                    children: "Prev",
                  }),
                  activePage + 1,
                  " / ",
                  Math.ceil(cards.length / PAGE_SIZE),
                  jsxRuntime.jsx("button", {
                    disabled: offset + PAGE_SIZE >= cards.length,
                    onClick: () => setPage(activePage + 1),
                    children: "Next",
                  }),
                ],
              }),
          ],
        }),
      jsxRuntime.jsxs("div", {
        className: "pe-bar",
        children: [
          jsxRuntime.jsx("button", {
            disabled: !valid,
            onClick: () => void exportPack(false),
            children: "Export JSON",
          }),
          jsxRuntime.jsx("button", {
            disabled: !valid,
            onClick: () => void exportPack(true),
            children: "Share",
          }),
        ],
      }),
      onDelete &&
        jsxRuntime.jsx("button", {
          className: "pe-delete",
          onClick: () => {
            confirm("Delete this pack and all its cards?") && onDelete();
          },
          children: "Delete pack",
        }),
    ],
  });
}
export { PAGE_SIZE, Editor };
