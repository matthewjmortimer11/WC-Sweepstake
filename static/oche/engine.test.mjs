// node static/oche/engine.test.mjs
import assert from "node:assert/strict";
import { BOARDS, Match, boardById, hitAt, par, solver, trebleWidth, gauss } from "./engine.js";

const at = (r, deg) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];
for (const b of BOARDS) {
  assert.deepEqual([...b.order].sort((x, y) => x - y), Array.from({ length: 20 }, (_, i) => i + 1), b.id);
  b.order.forEach((n, i) => {
    assert.equal(hitAt(b, ...at(103, i * 18)).score, n * 3);
    assert.equal(hitAt(b, ...at(166, i * 18)).score, n * 2);
    assert.equal(hitAt(b, ...at(130, i * 18)).score, n);
    assert.equal(hitAt(b, ...at(103 + trebleWidth(b, n) / 2 + 0.2, i * 18)).m, 1);
  });
  assert.equal(hitAt(b, 0, 0).score, 50); assert.equal(hitAt(b, 0, 10).score, 25); assert.equal(hitAt(b, 0, 171).score, 0);
}
for (const id of ["parity", "allrounder", "risk"]) { const o = boardById(id).order; o.forEach((n, i) => assert.equal((n + o[(i + 1) % 20]) % 2, 1)); }
{ const o = boardById("even").order; o.forEach((n, i) => { const t = n + o[(i + 1) % 20] + o[(i + 2) % 20]; assert.ok(t >= 30 && t <= 33); }); }

const std = boardById("standard");
const T20 = at(103, 0), S20 = at(130, 0), D20 = at(166, 0), S1 = at(130, 18);
const mk = (mode, n = 1, legsToWin = 1) => new Match({ mode, legsToWin, boards: [std, boardById("harsh")], players: Array.from({ length: n }, (_, i) => ({ name: "P" + i })) });
{ // 101: T20, S1, D20 wins
  const m = mk("101"); m.throwAt(...T20); m.throwAt(...S1); assert.equal(m.throwAt(...D20).type, "match"); assert.equal(m.winner.darts, 3); assert.equal(m.winner.bestVisit, 101);
}
{ // busts put you back: too many, one left, and zero without a double
  const m = mk("101", 2); m.throwAt(...T20); m.throwAt(...S20); assert.equal(m.throwAt(...S20).type, "bust");
  assert.equal(m.players[0].state, 101); assert.equal(m.players[0].totalPoints, 0);
  assert.equal(m.throwAt(...S1), null); m.next(); assert.equal(m.turn, 1);
  m.player.state = m.visitStart = 20; assert.equal(m.throwAt(...S20).type, "bust"); assert.equal(m.player.state, 20);
}
{ // legs change board and starter
  const m = mk("101", 2, 2); m.player.state = m.visitStart = 40; assert.equal(m.throwAt(...D20).type, "leg"); m.next();
  assert.equal(m.board.id, "harsh"); assert.equal(m.turn, 1); assert.equal(m.over, false);
}
{ // clock: doubles move two, trebles three, bull ends it
  const m = mk("clock"); m.throwAt(...at(166, 18)); assert.equal(m.player.state, 3); m.player.state = 20; m.throwAt(...T20); assert.equal(m.player.state, 21);
  assert.equal(m.throwAt(0, 0).type, "match");
}
// The solver agrees with simulated play
let seed = 7; const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (const [id, mode] of [["standard", "301"], ["risk", "301"], ["allrounder", "clock"]]) {
  const b = boardById(id), sig = 14; let tot = 0; const G = 600;
  for (let g = 0; g < G; g++) {
    const m = new Match({ mode, boards: [b], players: [{ name: "x" }] });
    while (!m.over) { const s = solver(b, sig), a = (mode === "clock" ? s.clock(m.player.state) : s.x01(m.player.state)).aim; m.throwAt(a[0] + gauss(rng) * sig, a[1] + gauss(rng) * sig); m.next(); }
    tot += m.winner.darts;
  }
  const p = par(b, sig, mode); console.log(id, mode, "par", p, "simulated", (tot / G).toFixed(1)); assert.ok(Math.abs(tot / G - p) < p * 0.12);
}
console.log("ok");
for (const b of BOARDS) { const t = Date.now(); const s = [8, 14, 22, 30].map((g) => [par(b, g, "301"), par(b, g, "clock"), hitAt(b, ...solver(b, g).scoring.aim).label].join("/")); console.log(b.id, s.join("  "), Date.now() - t + "ms"); }
