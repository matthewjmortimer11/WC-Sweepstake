// Reconstructed guest persistence. All keys belong to this browser origin.
import {validatePack} from "./decks.js";
import {basePacks, expertPacks} from "./catalog.js";
import {deckSignature, parsePlayer, recordResult} from "./records.js";
import {normalizeMixer} from "./mixer.js";

export const timers = [15, 30, 60, 90, 120];
export const partyRounds = [1, 2, 3, 4, 5, 10];
export const sensitivities = [42, 30, 20];
export const PACKS_KEY = "wheesht:/riffpop/packs";
export const STARS_KEY = "wheesht:/riffpop/stars";

export function validateParty(input) {
  if (!input || typeof input !== "object") return null;
  const {names, scores, turn, rounds, seconds, seen} = input;
  if (!Array.isArray(names) || names.length < 2 ||
      !names.every(name => typeof name === "string" && name.trim()) ||
      !Array.isArray(scores) || scores.length !== names.length ||
      !scores.every(score => Number.isSafeInteger(score) && score >= 0) ||
      !partyRounds.includes(rounds) || !timers.includes(seconds) ||
      !Number.isSafeInteger(turn) || turn < 0 || turn > names.length * rounds) return null;
  try {
    // Continue against a snapshot even if the library changes mid-party.
    const deck = validatePack(input.deck);
    const saved = {names, scores, turn, rounds, seconds, deck};
    if (Array.isArray(seen)) {
      const valid = new Set(deck.cards);
      saved.seen = [...new Set(seen.filter(card => valid.has(card)))];
    }
    return saved;
  } catch {
    return null;
  }
}

function recoverStars(packs, stars) {
  if (!stars || typeof stars !== "object" || !("deleting" in stars)) return stars;
  const {deleting, base, indices} = stars;
  if (deleting && typeof deleting === "object" && "before" in deleting &&
      "previous" in deleting && Array.isArray(packs) && deleting.before === packs.length) {
    return deleting.previous;
  }
  return {base, indices};
}

function parseStored(raw) {
  try { return JSON.parse(raw ?? "null"); }
  catch { return null; }
}

export function loadPreferences(read) {
  function get(key) {
    try { return parseStored(read("wheesht:/riffpop/" + key)); }
    catch { return null; }
  }
  function choice(key, options, fallback) {
    const value = get(key);
    return options.includes(value) ? value : fallback;
  }
  const rawPacks = get("packs");
  const rawStars = recoverStars(rawPacks, get("stars"));
  const versioned = rawStars && typeof rawStars === "object" && !Array.isArray(rawStars)
    ? rawStars : null;
  // Unversioned favourites predate the expansion beyond 15 packs.
  const base = versioned?.base;
  const oldCount = Number.isInteger(base) && base >= 15 && base <= basePacks.length ? base : 15;
  const indices = versioned?.indices ?? rawStars;
  const selected = new Set(Array.isArray(indices) ? indices : []);
  const stars = basePacks.map((_,index) => index).filter(i => i < oldCount && selected.has(i));
  const packs = [];
  if (Array.isArray(rawPacks)) rawPacks.forEach((raw, index) => {
    try {
      const pack = validatePack(raw);
      if (selected.has(index + oldCount)) stars.push(packs.length + basePacks.length);
      packs.push(pack);
    } catch { /* A malformed entry must not hide other custom packs. */ }
  });
  let sound = false;
  try {
    const raw = read("wheesht:/riffpop/sound");
    sound = raw == null || parseStored(raw) === true;
  } catch { /* Keep it off if storage is denied. */ }
  return {
    packs, stars, match: validateParty(get("match")), time: choice("time", timers, 60),
    tilt: choice("tilt", sensitivities, 30), mixer: normalizeMixer(get("mixer")),
    sound, winter: get("winter") === true, flip: get("flip") === true,
  };
}

const MATCH_KEY = "wheesht:/riffpop/match";
export const PLAYER_KEY = "wheesht:/riffpop/player";
const PENDING_KEY = "wheesht:/riffpop/pending-bank";

// A short-lived receipt precedes a durable bank. The match revision is the
// commit point. Never replay a receipt into a different profile snapshot.
function prepareBank(storage, revision, bank, growth) {
  try {
    if (storage.getItem(PLAYER_KEY) !== bank.before) return;
    const receipt = JSON.stringify({revision, ...bank});
    // Do not crowd out ordinary writes near quota. Allow for match growth,
    // two copies of the result (best + recent) and an empty profile.
    const reserve = Math.max(0, growth) + 2 * JSON.stringify(bank.result).length + 256;
    storage.setItem(PENDING_KEY, receipt + " ".repeat(reserve));
    storage.setItem(PENDING_KEY, receipt);
  } catch {
    // A receipt is optional. The original match and profile writes still run.
    forgetBank(storage, revision);
  }
}

function forgetBank(storage, revision) {
  try {
    const pending = parseStored(storage.getItem(PENDING_KEY));
    if (revision && pending?.revision === revision) storage.removeItem(PENDING_KEY);
  } catch { /* A saved profile no longer matches the receipt's before image. */ }
}

export function recoverBank(storage, before) {
  try {
    const pending = parseStored(storage.getItem(PENDING_KEY));
    if (typeof pending?.revision !== "string" || !pending.revision) return;
    const raw = parseStored(storage.getItem(MATCH_KEY));
    if (raw?.revision !== pending.revision || storage.getItem(PLAYER_KEY) !== before) return;
    if (pending.before !== before) {
      forgetBank(storage, pending.revision);
      return;
    }
    const match = validateParty(raw);
    if (!match?.turn) return;
    const result = pending.result;
    const signature = deckSignature(match.deck);
    if (!result?.id || result.mode !== "Party turn" || result.name !== match.deck.name ||
        result.seconds !== match.seconds ||
        result.key !== JSON.stringify([[signature], "Party turn", match.seconds]) ||
        result.points !== result.right || result.total > match.deck.cards.length ||
        result.streak < 0 || !parsePlayer(JSON.stringify({recent:[result]})).recent.length) return;
    const player = parsePlayer(before);
    if (before !== null && JSON.stringify(player) !== before) return;
    if (player.recent.some(item => item.id === result.id)) return;
    return recordResult(player, result,
      basePacks.findIndex(deck => deckSignature(deck) === signature),
      match.turn === match.names.length * match.rounds, signature === deckSignature(expertPacks[0]));
  } catch { /* Denied or malformed storage never replaces a profile. */ }
}

// Keep the raw value that produced the displayed turn, including for legacy
// saves. A fresh revision distinguishes otherwise identical rematches.
function partySession(storage, snapshot, initial) {
  let current = initial;
  function refresh() {
    const raw = storage.getItem(MATCH_KEY);
    if (raw === snapshot) return false;
    snapshot = raw;
    current = validateParty(parseStored(raw));
    return true;
  }
  function commit(expected, next, policy = "fallback", bank) {
    if (expected !== current) return "superseded";
    try {
      if (refresh()) return "changed";
      if (policy !== "memory") {
        const revision = crypto.randomUUID?.() ?? Date.now() + "-" + Math.random();
        const raw = JSON.stringify(next && {...next, revision});
        if (bank) prepareBank(storage, revision, bank, raw.length - (snapshot?.length ?? 0));
        try {
          storage.setItem(MATCH_KEY, raw);
        } catch (error) {
          if (bank) forgetBank(storage, revision);
          throw error;
        }
        snapshot = raw;
        current = next;
        return "saved";
      }
    } catch {
      // Keep a failed bank on the same turn until the player chooses how to proceed.
      if (policy === "require-save") return "failed";
    }
    // New games can still start with storage blocked. A deliberate memory-only
    // turn checks for a newer match above, but never writes either storage key.
    current = next;
    return "session";
  }
  return {
    get current() { return current; },
    refresh,
    commit,
    finishBank() { forgetBank(storage, parseStored(snapshot)?.revision); },
  };
}

export function createPackStore(storage) {
  let packsSnapshot, starsSnapshot, matchSnapshot;
  const saved = loadPreferences(key => {
    const raw = storage.getItem(key);
    if (key === MATCH_KEY) matchSnapshot = raw;
    if (key === PACKS_KEY) packsSnapshot = raw;
    if (key === STARS_KEY) starsSnapshot = raw;
    return raw;
  });
  function writeStars(value) {
    const next = JSON.stringify(value);
    storage.setItem(STARS_KEY, next);
    starsSnapshot = next;
  }
  function commit({stars, packs}) {
    try {
      if (packsSnapshot === undefined || starsSnapshot === undefined) return "storage";
      if (storage.getItem(PACKS_KEY) !== packsSnapshot ||
          storage.getItem(STARS_KEY) !== starsSnapshot) return "changed";
      const nextStars = stars && {base: basePacks.length, indices: stars};
      if (!packs) {
        if (nextStars) writeStars(nextStars);
        return "saved";
      }
      const next = JSON.stringify(packs);
      const rawStars = parseStored(starsSnapshot);
      const current = parseStored(packsSnapshot);
      const previous = recoverStars(current, rawStars);
      // A delete spans two localStorage writes. Journal the old selection first.
      if (nextStars) {
        writeStars({...nextStars, deleting: {before: Array.isArray(current) ? current.length : 0, previous}});
      } else if (previous !== rawStars) writeStars(previous);
      try {
        storage.setItem(PACKS_KEY, next);
        packsSnapshot = next;
      } finally {
        if (nextStars) {
          try { writeStars(packsSnapshot === next ? nextStars : previous); }
          catch { /* The journal lets the next load finish recovery. */ }
        }
      }
      return "saved";
    } catch {
      return "storage";
    }
  }
  return {saved, commit, partySession: partySession(storage, matchSnapshot, saved.match)};
}
