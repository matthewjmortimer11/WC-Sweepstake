import test from "node:test";
import assert from "node:assert/strict";
import {createPackStore} from "../src/storage.js";

const key = "wheesht:/riffpop/match";
const original = {
  names: ["One", "Two"], scores: [0, 0], rounds: 1, turn: 0, seconds: 15,
  seen: [], deck: {name: "Tea", cards: ["Milk", "Sugar"]},
};
const banked = {...original, scores: [1, 0], turn: 1, seen: ["Sugar"]};

function fixture() {
  let raw = JSON.stringify(original);
  const storage = {
    getItem(name) { return name === key ? raw : null; },
    setItem(name, value) { assert.equal(name, key); raw = value; },
  };
  return {storage, open: () => createPackStore(storage).partySession,
          read: () => JSON.parse(raw)};
}

test("legacy match remains readable and each turn can only commit once", () => {
  const {open, read} = fixture();
  const first = open();
  const party = first.current;
  assert.deepEqual(party.names, original.names);
  assert.equal(first.commit(party, banked), "saved");
  assert.equal(first.commit(party, original), "superseded");
  assert.equal(read().turn, 1);
  assert.deepEqual(open().current.scores, [1, 0]);
});

test("identical replacement cannot accept a previous game's bank", () => {
  const {open, read} = fixture();
  const fresh = open();
  fresh.commit(fresh.current, original);
  const stale = open();
  const before = read().revision;
  fresh.commit(fresh.current, {...original});
  assert.notEqual(read().revision, before);
  assert.equal(stale.commit(stale.current, banked), "changed");
  assert.equal(read().turn, 0);
});

test("stale bank cannot resurrect a finished match or erase a rematch", () => {
  const {open, read} = fixture();
  const stale = open(), fresh = open();
  fresh.commit(fresh.current, null);
  assert.equal(stale.commit(stale.current, banked), "changed");
  assert.equal(stale.current, null);
  assert.equal(read(), null);
  fresh.commit(fresh.current, original);
  assert.equal(stale.commit(null, null), "changed");
  assert.deepEqual(read().names, original.names);
});

test("quota failure keeps the turn in memory without overwriting a newer save", () => {
  const {open, storage, read} = fixture();
  const a = open(), b = open();
  const write = storage.setItem;
  storage.setItem = () => { throw Error("full"); };
  assert.equal(a.commit(a.current, banked), "session");
  assert.equal(a.current.turn, 1);
  assert.equal(a.refresh(), false);
  assert.deepEqual(read(), original);
  storage.setItem = write;
  b.commit(b.current, null);
  assert.equal(a.commit(a.current, original), "changed");
  assert.equal(read(), null);
});

// A reviewed turn must be retryable without awarding a phantom result.
test("failed required write preserves turn identity for retry", () => {
  const {open, storage, read} = fixture();
  const session = open(), expected = session.current;
  const put = storage.setItem;
  storage.setItem = () => { throw Error("full"); };
  assert.equal(session.commit(expected, banked, "require-save"), "failed");
  assert.equal(session.current, expected);
  assert.deepEqual(read(), original);
  storage.setItem = put;
  assert.equal(session.commit(expected, banked, "require-save"), "saved");
  assert.equal(read().turn, 1);
  assert.equal(session.commit(expected, banked, "require-save"), "superseded");
});

test("denied read cannot write and explicit memory continuation stays local", () => {
  const {open, storage, read} = fixture();
  const session = open(), expected = session.current;
  const get = storage.getItem;
  storage.getItem = () => { throw Error("denied"); };
  assert.equal(session.commit(expected, banked, "require-save"), "failed");
  storage.getItem = get;
  assert.equal(session.commit(expected, banked, "memory"), "session");
  assert.equal(session.current, banked);
  assert.deepEqual(read(), original);
});

test("both recovery choices respect a newer saved match", () => {
  for (const policy of ["require-save", "memory"]) {
    const {open, storage, read} = fixture();
    const session = open(), fresh = open();
    const put = storage.setItem;
    storage.setItem = () => { throw Error("full"); };
    assert.equal(session.commit(session.current, banked, "require-save"), "failed");
    storage.setItem = put;
    fresh.commit(fresh.current, null);
    assert.equal(session.commit(session.current, banked, policy), "changed");
    assert.equal(session.current, null);
    assert.equal(read(), null);
  }
});
