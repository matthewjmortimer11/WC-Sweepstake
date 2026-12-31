/* Riffpop guest application. See README.md. */
import { validateDesign } from "./design.js";

function splitCards(input) {
  return input
    .split(/[,\n\r]/)
    .map((m) => m.trim())
    .filter(Boolean);
}

function deduplicate(input) {
  const seen = new Set(),
    words = [];
  let repeats = 0;
  for (const j of input) {
    const A = j.trim();
    if (!A) continue;
    const H = A.normalize("NFC").toLowerCase().replace(/\s+/gu, " ");
    if (seen.has(H)) {
      repeats++;
      continue;
    }
    (seen.add(H), words.push(A));
  }
  return {
    words: words,
    repeats: repeats,
  };
}

function parsePack(text) {
  return validatePack(JSON.parse(text));
}

function validatePack(input) {
  const pack = input;
  if (
    !pack ||
    typeof pack.name != "string" ||
    !pack.name.trim() ||
    !Array.isArray(pack.cards) ||
    !pack.cards.every((j) => typeof j == "string" && !/[\n\r]/.test(j))
  )
    throw Error("Invalid pack");
  const cards = deduplicate(pack.cards).words;
  if (!cards.length) throw Error("Empty pack");
  const design = validateDesign(pack.design);
  return {
    name: pack.name.trim(),
    cards: cards,
    ...(design
      ? {
          design: design,
        }
      : {}),
  };
}
export { splitCards, deduplicate, parsePack, validatePack };
