/* Riffpop guest application. See README.md. */
const achievementRules = [
  ["First bell", "Finish a round with a marked card."],
  ["Clean sweep", "Get 5 or more right with no passes."],
  ["On a roll", "Get 5 right in a row."],
  ["Pack sampler", "Finish rounds in 3 different original packs."],
  ["Party host", "Bank the final turn of a party."],
  ["Space ace", "Get 6 right in one Deep Space round."],
];

const emptyPlayer = () => ({
  name: "",
  avatar: 0,
  best: [],
  recent: [],
  earned: [],
  sampled: [],
  bonusStars: [],
});

function parsePlayer(raw) {
  try {
    const player = JSON.parse(raw ?? "null");
    if (!player || typeof player != "object") return emptyPlayer();
    const validResults = (j) =>
        Array.isArray(j)
          ? j.filter(
              (A) =>
                A &&
                ["name", "mode", "key", "id"].every((H) => typeof A[H] == "string") &&
                ["points", "seconds", "right", "total", "streak", "at"].every((H) =>
                  Number.isSafeInteger(A[H]),
                ) &&
                A.at > 0 &&
                A.at < 864e13 &&
                A.seconds > 0 &&
                A.right >= 0 &&
                A.total >= A.right &&
                A.streak <= A.right,
            )
          : [],
      validIndices = (j, A) =>
        Array.isArray(j) ? [...new Set(j.filter((H) => Number.isInteger(H) && H >= 0 && H < A))] : [];
    return {
      name: typeof player.name == "string" ? player.name.trim().slice(0, 20) : "",
      avatar: validIndices([player.avatar], 4)[0] ?? 0,
      best: validResults(player.best),
      recent: validResults(player.recent).slice(0, 30),
      earned: validIndices(player.earned, achievementRules.length),
      sampled: validIndices(player.sampled, 28),
      bonusStars: validIndices(player.bonusStars, 2),
    };
  } catch {
    return emptyPlayer();
  }
}

function deckSignature(deck) {
  let hash = 0;
  const serialized = JSON.stringify(deck.cards);
  for (let r = 0; r < serialized.length; r++)
    hash = (Math.imul(31, hash) + serialized.charCodeAt(r)) | 0;
  return JSON.stringify([deck.name, deck.cards.length, hash]);
}

function bestStreak(answers) {
  let current = 0,
    best = 0;
  for (const { correct: r } of answers)
    ((current = r ? current + 1 : 0), (best = Math.max(best, current)));
  return best;
}

function recordResult(player, result, packIndex, finishedParty, playedSpace) {
  if (player.recent.some((Q) => Q.id === result.id)) return player;
  const achievements = new Set(player.earned),
    sampled = new Set(player.sampled);
  if ((finishedParty && achievements.add(4), !result.total))
    return {
      ...player,
      earned: [...achievements],
    };
  (achievements.add(0),
    result.right >= 5 && result.total === result.right && achievements.add(1),
    result.streak >= 5 && achievements.add(2),
    packIndex >= 0 && packIndex < 28 && sampled.add(packIndex),
    sampled.size >= 3 && achievements.add(3),
    playedSpace && result.right >= 6 && achievements.add(5));
  const previousBest = player.best.find((Q) => Q.key === result.key);
  return {
    ...player,
    earned: [...achievements],
    sampled: [...sampled],
    recent: [result, ...player.recent].slice(0, 30),
    best:
      previousBest && previousBest.points >= result.points
        ? player.best
        : [result, ...player.best.filter((Q) => Q.key !== result.key)],
  };
}

const unlockCount = (o) =>
  o.earned.includes(5) ? 2 : o.earned.some((m) => m === 2 || m === 3) ? 1 : 0;
export {
  achievementRules,
  emptyPlayer,
  parsePlayer,
  deckSignature,
  bestStreak,
  recordResult,
  unlockCount,
};
