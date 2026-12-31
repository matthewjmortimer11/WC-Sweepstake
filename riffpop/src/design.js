/* Riffpop guest application. See README.md. */
const coverColours = [
  "#68caff",
  "#ff9599",
  "#9ce5ba",
  "#ffdc3b",
  "#fca365",
  "#f36674",
  "#bdb2ff",
  "#98c4ff",
  "#ffbf50",
  "#ef826b",
  "#baf564",
  "#ffa835",
  "#ff9aca",
  "#a2dacb",
  "#78d299",
  "#f9a5a9",
  "#d9c89e",
  "#8bd0f7",
  "#cfaeff",
  "#ffdd62",
  "#ffb78e",
  "#63e5d1",
  "#91c7ff",
  "#ff9a73",
  "#82e7bb",
  "#c1adff",
  "#c3f45a",
  "#ff8cc8",
  "#ffcb67", "#8abaee", "#ff9bd1", "#f9bcac", "#77e1cc",
  "#b8dc8c", "#b6a5e8", "#ffd079", "#87c9fa", "#e2aef5",
  "#ffb1b5", "#95d9ff", "#c8b4ff", "#c1e993", "#ffce65",
];

const coverColour = (o) => coverColours[o % coverColours.length];

const motifs = ["rocket", "shark", "cherry", "ghost"];

const palettes = {
  sky: "#87d9ff",
  peach: "#ffad86",
  lime: "#b7ed65",
  gum: "#ff99c9",
};

const accents = {
  lemon: "#ffdb3e",
  coral: "#ff6245",
  aqua: "#50e5cf",
  lilac: "#b6a4ff",
};

const patterns = ["rays", "checks", "sprinkles", "dots"];

const defaultDesign = {
  motif: "rocket",
  palette: "sky",
  accent: "lemon",
  pattern: "rays",
};

function validateDesign(design) {
  if (!design || typeof design != "object") return;
  const { motif: motif, palette: palette, accent: accent, pattern: pattern } = design;
  if (
    !(
      !motifs.includes(motif) ||
      !patterns.includes(pattern) ||
      typeof palette != "string" ||
      !Object.hasOwn(palettes, palette) ||
      typeof accent != "string" ||
      !Object.hasOwn(accents, accent)
    )
  )
    return {
      motif: motif,
      palette: palette,
      accent: accent,
      pattern: pattern,
    };
}
export {
  coverColours,
  coverColour,
  motifs,
  palettes,
  accents,
  patterns,
  defaultDesign,
  validateDesign,
};
