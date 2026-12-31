// Reconstructed guest release regression tests. No player records or remote services.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {basePacks,expertPacks} from '../src/catalog.js';
import {advanceSeen,orderCards} from '../src/order.js';
import {splitCards,deduplicate,parsePack,validatePack} from '../src/decks.js';
import {emptyPlayer,recordResult,parsePlayer,unlockCount,bestStreak} from '../src/records.js';
import {createPackStore,loadPreferences,validateParty,PACKS_KEY,STARS_KEY} from '../src/storage.js';
import {screenPitch,createTiltDetector} from '../src/motion.js';
const pack={name:"Demo",cards:["A","B"],design:expertPacks[0].design};

test("catalogue including expert cover designs matches recovered data",()=>{
  assert.equal(basePacks.length,43);
  assert.equal(basePacks.flatMap(p=>p.cards).length,2200);
  assert.deepEqual(basePacks.slice(28).map(p=>p.cards.length),Array(15).fill(50));
  assert.deepEqual(expertPacks.map(p=>p.cards.length),[30,30]);
  for(const p of [...basePacks,...expertPacks])assert.deepEqual(validatePack(p),p);
  assert.equal(createHash("sha256").update(JSON.stringify({base:basePacks.slice(0,28),expert:expertPacks},null,2)+"\n").digest("hex"),"3c2fa32ab6479c8c18401dafb30c72252d477513bf67ac92e2963db2e7c03017");
});
test("NFC, whitespace and blank inputs",()=>{
  assert.deepEqual(deduplicate(splitCards(" x , X ,, Café\r\nCafe\u0301\n two  words, two words")), {words:["x","Café","two  words"],repeats:3});
  for(const value of ["null","", '{"name":"a","cards":[" "]}', '{"name":"a","cards":[false]}'])assert.throws(()=>parsePack(value));
});
test("custom pack JSON round trips with design and 501 prompts",()=>{
  const full={...pack,cards:Array.from({length:501},(_,i)=>"Word "+i)};
  assert.deepEqual(parsePack(JSON.stringify(full)),full);
});
test("mixed cards do not repeat before exhaustion, seen resets at boundary",()=>{
  const cards=["A","B","C","A"];
  const order=orderCards(cards,["A"],()=>0);
  assert.deepEqual(order,["C","B","A"]);
  assert.deepEqual(advanceSeen(cards,["B","A","other"],["C","A"]),["A"]);
});
for(const base of [15,21,22,28,38,43])test("favourites survive catalogue "+base,()=>{
  const prefs=loadPreferences(key=>JSON.stringify({[PACKS_KEY]:[pack,null,pack],[STARS_KEY]:{base,indices:[0,base+2]}}[key]));
  assert.equal(prefs.packs.length,2);
  assert.deepEqual(prefs.stars,[0,basePacks.length+1]);
});
test("safe defaults on storage failure and bad settings",()=>{
  const bad=createPackStore({getItem(){throw Error("blocked")}});
  assert.equal(bad.commit({packs:[]}),"storage");
  assert.equal(bad.saved.sound,false);
  const pref=loadPreferences(k=>({"wheesht:/riffpop/mixer":'{"volume":128,"tick":false}',"wheesht:/riffpop/sound":"true","wheesht:/riffpop/match":"broken"})[k]);
  assert.deepEqual(pref.mixer,{volume:100,tick:false,end:true,correct:true,pass:true});
  assert.equal(pref.sound,true);assert.equal(pref.match,null);
});
test("quota failure after stars journal leaves previous selection recoverable",()=>{
  const data=new Map([[PACKS_KEY,JSON.stringify([pack,pack])],[STARS_KEY,JSON.stringify({base:28,indices:[29]})]]);
  let writes=0;
  const db={getItem:k=>data.get(k)??null,setItem(k,v){if(writes++)throw Error("quota");data.set(k,v)}};
  assert.equal(createPackStore(db).commit({packs:[pack],stars:[basePacks.length]}),"storage");
  assert.deepEqual(createPackStore(db).saved.stars,[basePacks.length+1]);
  const stale=createPackStore(db);
  data.set(PACKS_KEY,"[]");
  assert.equal(stale.commit({stars:[]}),"changed");
});
test("party is an independent validated snapshot",()=>{
  const match={names:["A","B"],scores:[1,2],turn:2,rounds:2,seconds:60,deck:pack,seen:["A","A","x"]};
  const party=validateParty(match);
  assert.notEqual(party.deck,pack);assert.deepEqual(party.seen,["A"]);
  assert.equal(validateParty({...match,turn:6}),null);
});
test("awards, corrections and duplicate IDs",()=>{
  const base=emptyPlayer(),run={id:"one",name:"Scotland",mode:"Quick Play",key:"q60",seconds:60,at:1,right:5,points:5,total:5,streak:5};
  const player=recordResult(base,run,0,false,false);
  assert.equal(unlockCount(player),1);
  assert.deepEqual(recordResult(player,run,0,false,false),player);
  const corrected=recordResult(base,{...run,right:4,points:4,streak:4},0,false,false);
  assert.equal(unlockCount(corrected),0);
  assert.equal(parsePlayer(JSON.stringify(corrected)).best[0].points,4);
  assert.equal(unlockCount(recordResult(player,{...run,id:"two",total:6,right:6,points:6},-1,true,true)),2);
  assert.equal(bestStreak([true,false,true,true].map(correct=>({correct}))),2);
});
test("calibration gate rejects flat handsets and signal gaps",()=>{
  const detector=createTiltDetector(30,false);
  for(let i=0;i<1000;i+=20)assert.equal(detector.sample(80,i),undefined);
  assert.equal(detector.ready,false);
  for(let i=1000;i<=1400;i+=20)detector.sample(0,i);
  assert.equal(detector.ready,true);
  detector.sample(0,4000);assert.equal(detector.ready,false);
});
for(const threshold of [20,30,42])for(const reverse of [false,true])test("alternating tilts "+threshold+" reversed "+reverse,()=>{
  for(const grip of [-1,1]){
    const detector=createTiltDetector(threshold,reverse),events=[];
    for(let t=0;t<=5000;t+=20){
      const angle=t<500?0:Math.sin((t-500)*Math.PI/500)*55;
      const v=detector.sample(screenPitch(0,grip*(90-angle)),t);
      if(v!==undefined)events.push(v);
    }
    assert.deepEqual(events,Array.from({length:9},(_,i)=>(i%2===1)!==reverse));
  }
});
test("sustained input cannot double score",()=>{
  const d=createTiltDetector(30,false),out=[];
  for(let t=0;t<3800;t+=20){
    const v=d.sample(t<500?0:-50,t);
    if(v!==undefined)out.push(v);
  }
  assert.deepEqual(out,[true]);
});

test("first-time sound is on and prior mute survives",()=>{
  assert.equal(loadPreferences(()=>null).sound,true);
  assert.equal(loadPreferences(k=>k==="wheesht:/riffpop/sound"?"false":null).sound,false);
});
