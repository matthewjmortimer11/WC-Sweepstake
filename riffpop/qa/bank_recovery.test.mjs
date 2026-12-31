import test from "node:test";
import assert from "node:assert/strict";
import {createPackStore, PLAYER_KEY, recoverBank} from "../src/storage.js";
import {deckSignature, emptyPlayer, unlockCount} from "../src/records.js";
import {basePacks} from "../src/catalog.js";

const match = "wheesht:/riffpop/match", pending = "wheesht:/riffpop/pending-bank";
const deck = basePacks[0];
const original = {names:["Blue","Gold"], scores:[1,0], rounds:1, turn:1, seconds:15, deck, seen:[]};
const next = {...original, scores:[1,5], turn:2};
const result = {
  id:"gold-round", at:100, name:deck.name, seconds:15, mode:"Party turn",
  key:JSON.stringify([[deckSignature(deck)],"Party turn",15]), points:5, right:5, total:5, streak:5,
};

function fixture(player = null) {
  const before = player && JSON.stringify(player);
  const data = new Map([[match, JSON.stringify(original)]]);
  if (before) data.set(PLAYER_KEY, before);
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  const session = createPackStore(storage).partySession;
  function bank(policy = "require-save", turn = next, item = result) {
    return session.commit(session.current, turn, policy, {before, result:item});
  }
  return {data, storage, session, bank, recover: () => recoverBank(storage, storage.getItem(PLAYER_KEY))};
}

test("an existing save with no receipt is read without any changes", () => {
  const {recover,data} = fixture({...emptyPlayer(),name:"Bo"});
  const prior = new Map(data);
  assert.equal(recover(), undefined);
  assert.deepEqual(data, prior);
});

test("first guest bank recovers only the player once, even if cleanup is interrupted", () => {
  const {data,bank,recover} = fixture();
  assert.equal(bank(), "saved");
  const saved = data.get(match);
  const player = recover();
  assert.deepEqual(player.recent,[result]);
  assert.deepEqual(player.best,[result]);
  assert.deepEqual(player.earned.sort(),[0,1,2,4]);
  assert.equal(unlockCount(player),1);
  data.set(PLAYER_KEY,JSON.stringify(player));
  assert.equal(recover(),undefined);
  assert.equal(data.get(match),saved);
  assert.equal(data.has(pending),false);
});

test("partial game keeps existing awards, favourites and profile without granting Party host", () => {
  const player = {...emptyPlayer(),name:"Arlo",avatar:2,bonusStars:[0],earned:[3]};
  const {bank,recover} = fixture(player);
  bank("require-save",{...next,rounds:2});
  const saved = recover();
  assert.equal(saved.name,player.name);
  assert.equal(saved.avatar,2);
  assert.deepEqual(saved.bonusStars,[0]);
  assert.deepEqual(saved.earned.sort(),[0,1,2,3]);
});

test("a different profile, new guest or another profile edit rejects the receipt", () => {
  for (const replacement of [null, {...emptyPlayer(),name:"New"}, {...emptyPlayer(),name:"Bo",avatar:1}]) {
    const {data,bank,recover} = fixture({...emptyPlayer(),name:"Bo"});
    bank();
    if (replacement) data.set(PLAYER_KEY,JSON.stringify(replacement));
    else data.delete(PLAYER_KEY);
    assert.equal(recover(),undefined);
    assert.equal(data.has(pending),false);
    assert.equal(data.get(PLAYER_KEY),replacement ? JSON.stringify(replacement) : undefined);
  }
});

test("interruption before match write or intervening rematch cannot grant an award", () => {
  const {data,bank,recover} = fixture();
  bank();
  for (const stale of [original,{...next,revision:"rematch"},null]) {
    data.set(match, JSON.stringify(stale));
    assert.equal(recover(),undefined);
  }
});

test("malformed or unrelated result cannot replace existing history", () => {
  for (const override of [{total:-1},{key:"bad"},{points:500},{mode:"Quick Play"},{id:""},{streak:6}]) {
    const {bank,recover} = fixture();
    bank("require-save",next,{...result,...override});
    assert.equal(recover(),undefined);
  }
  const {data,bank,recover} = fixture();
  bank();
  data.set(pending,"{");
  assert.equal(recover(),undefined);
});

test("a known turn ID never adds progress twice", () => {
  const {bank,recover} = fixture({...emptyPlayer(),recent:[result]});
  bank();
  assert.equal(recover(),undefined);
});

test("failed and explicitly unsaved turns leave no recovery work", () => {
  const {storage,bank,data,recover} = fixture();
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === match) throw Error("quota");
    write(key,value);
  };
  assert.equal(bank(),"failed");
  assert.equal(data.has(pending),false);
  assert.equal(bank("memory"),"session");
  assert.equal(data.has(pending),false);
  assert.equal(recover(),undefined);
});

test("near-quota saves can proceed without a receipt when only the regular writes fit", () => {
  const {storage,data,bank} = fixture();
  const write = storage.setItem;
  const base = data.get(match).length;
  storage.setItem = (key, value) => {
    const updated = new Map(data).set(key,value);
    if ([...updated.values()].join("").length > base+800) throw Error("quota");
    write(key,value);
  };
  assert.equal(bank(),"saved");
  assert.equal(data.has(pending),false);
  storage.setItem(PLAYER_KEY,JSON.stringify({...emptyPlayer(),best:[result],recent:[result]}));
  assert.equal(JSON.parse(data.get(match)).turn,2);
});

test("normal completion cleans up without touching an unrelated receipt", () => {
  const {data,bank,session} = fixture();
  bank();
  const prior = data.get(pending);
  data.set(pending,JSON.stringify({revision:"other"}));
  session.finishBank();
  assert.equal(JSON.parse(data.get(pending)).revision,"other");
  data.set(pending,prior);
  session.finishBank();
  assert.equal(data.has(pending),false);
});
