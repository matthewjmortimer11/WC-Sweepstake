/* Riffpop guest application. See README.md. */
function shuffle(cards, random = Math.random) {
  const unique = [...new Set(cards)];
  for (let r = unique.length - 1; r > 0; r--) {
    const j = Math.floor(random() * (r + 1));
    [unique[j], unique[r]] = [unique[r], unique[j]];
  }
  return unique;
}

function orderCards(cards, seen, random = Math.random) {
  const seenSet = new Set(seen),
    unique = [...new Set(cards)];
  return [
    ...shuffle(
      unique.filter((A) => !seenSet.has(A)),
      random,
    ),
    ...shuffle(
      unique.filter((A) => seenSet.has(A)),
      random,
    ),
  ];
}

function advanceSeen(cards, seen, displayed) {
  const all = new Set(cards),
    used = new Set(seen.filter((A) => all.has(A)));
  for (const A of displayed) all.has(A) && (used.size === all.size && used.clear(), used.add(A));
  return [...used];
}
export { shuffle, orderCards, advanceSeen };
