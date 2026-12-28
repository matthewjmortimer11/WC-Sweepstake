// Oche: rules and maths. No DOM in here, so node can test it.
// Units are millimetres from the centre of the bull, x right, y down.

export const R = { bull: 6.35, outer: 15.9, treble: 103, dIn: 162, dOut: 170, edge: 225 };

const STD = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const PAR = [20, 1, 18, 5, 14, 9, 10, 13, 6, 17, 2, 19, 4, 15, 8, 11, 12, 7, 16, 3];
const RISK = [20, 5, 14, 11, 8, 19, 2, 15, 4, 17, 10, 9, 18, 3, 16, 13, 6, 7, 12, 1];
const EVEN = [20, 10, 3, 19, 8, 6, 17, 7, 9, 16, 5, 12, 14, 4, 15, 13, 2, 18, 11, 1];
const HARSH = [20, 1, 19, 3, 17, 5, 15, 7, 13, 9, 11, 10, 12, 8, 14, 6, 16, 4, 18, 2];

// taper: treble width runs from 5mm on 20 up to 14.5mm on 1. Otherwise 8mm.
export const BOARDS = [
  { id: "allrounder", name: "All rounder", order: PAR, taper: true, a: "#6C5CE7", b: "#F5C800", blurb: "Odd beside even all the way round. Big numbers have thin trebles." },
  { id: "risk", name: "Risk and reward", order: RISK, taper: true, a: "#E8455E", b: "#12A594", blurb: "The smartest target changes most as your aim gets better." },
  { id: "parity", name: "Parity", order: PAR, taper: false, a: "#1746A2", b: "#F5960B", blurb: "Drift into the next bed and your finish always flips odd to even." },
  { id: "even", name: "Fairest", order: EVEN, taper: false, a: "#2F7D3A", b: "#9FD8A8", blurb: "Any three beds in a row add up to between 30 and 33." },
  { id: "harsh", name: "Harshest", order: HARSH, taper: false, a: "#9B2242", b: "#F08A5D", blurb: "Big gaps between neighbours. Near misses really sting." },
  { id: "standard", name: "Standard", order: STD, taper: false, a: "#C62C45", b: "#2F7D3A", blurb: "The pub classic, with the soft spot low on the left." },
];
export const boardById = (id) => BOARDS.find((b) => b.id === id) || BOARDS[0];
export const trebleWidth = (board, n) => (board.taper ? 15 - 0.5 * n : 8);

export function hitAt(board, x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return { n: 25, m: 2, score: 50, label: "Bull" };
  if (r <= R.outer) return { n: 25, m: 1, score: 25, label: "25" };
  if (r > R.dOut) return { n: 0, m: 0, score: 0, label: "Miss" };
  const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 369) % 360;
  const n = board.order[Math.floor(deg / 18) % 20];
  const m = r >= R.dIn ? 2 : Math.abs(r - R.treble) <= trebleWidth(board, n) / 2 ? 3 : 1;
  return { n, m, score: n * m, label: (m === 3 ? "T" : m === 2 ? "D" : "") + n };
}

export function gauss(rng = Math.random) {
  let u = 0;
  while (!u) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

// ── Solver ────────────────────────────────────────────────────────────────
// For a player whose darts scatter by `sigma` mm, work out where to aim from
// every score, and how many darts it should take. A bust is treated as staying
// put, which is exact for the first dart of a visit and close for the others.

const GRID = 2;
const OUT = 21 * 4; // outcome id = n * 4 + m, with the bull stored as n = 0
const outcomeId = (h) => (h.n === 25 ? h.m : h.n * 4 + h.m);

function aims() {
  const list = [[0, 0]];
  for (const r of [50, 75, 92, 103, 114, 130, 150, 166, 172])
    for (let i = 0; i < 40; i++) {
      const t = (i * 9 * Math.PI) / 180;
      list.push([r * Math.sin(t), -r * Math.cos(t)]);
    }
  for (const r of [12, 28]) for (let i = 0; i < 12; i++) list.push([r * Math.sin(i * Math.PI / 6), -r * Math.cos(i * Math.PI / 6)]);
  return list;
}
const AIMS = aims();
const cache = new Map();

export function solver(board, sigma) {
  const key = board.id + ":" + sigma;
  if (cache.has(key)) return cache.get(key);
  const side = [];
  for (let v = -R.dOut + GRID / 2; v < R.dOut; v += GRID) side.push(v);
  const N = side.length, ids = new Int16Array(N * N).fill(-1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = hitAt(board, side[i], side[j]);
    if (h.score) ids[j * N + i] = outcomeId(h);
  }
  const line = (c) => {
    const raw = side.map((v) => Math.exp(-((v - c) ** 2) / (2 * sigma * sigma)));
    const k = GRID / (sigma * Math.sqrt(2 * Math.PI));
    return raw.map((v) => v * k);
  };
  const probs = AIMS.map(([ax, ay]) => {
    const p = new Float64Array(OUT), gx = line(ax), gy = line(ay);
    for (let j = 0; j < N; j++) {
      if (gy[j] < 1e-7) continue;
      for (let i = 0; i < N; i++) { const id = ids[j * N + i]; if (id >= 0) p[id] += gx[i] * gy[j]; }
    }
    const out = [];
    for (let id = 0; id < OUT; id++) if (p[id] > 1e-6) {
      const n = id < 4 ? 25 : id >> 2, m = id & 3;
      out.push({ n, m, s: n * m, p: p[id] });
    }
    return out;
  });

  let best = null;
  probs.forEach((o, k) => {
    const mean = o.reduce((t, q) => t + q.p * q.s, 0);
    if (!best || mean > best.mean) best = { mean, k };
  });

  const V = [0], A = [0]; // x01: expected darts and best aim, by score left
  const x01 = (rem) => {
    for (let r = V.length; r <= rem; r++) {
      let v = Infinity, a = 0;
      if (r > 1) probs.forEach((o, k) => {
        let go = 0, sum = 1;
        for (const q of o) {
          const left = r - q.s;
          if (left > 1 || (left === 0 && q.m === 2)) { go += q.p; sum += q.p * V[left]; }
        }
        if (go > 1e-9 && sum / go < v) { v = sum / go; a = k; }
      });
      V[r] = v; A[r] = a;
    }
    return { darts: V[rem], aim: AIMS[A[rem]] };
  };

  const C = [], CA = []; // round the clock: 1 to 20, then 21 is the bull
  for (let t = 21; t >= 1; t--) {
    let v = Infinity, a = 0;
    probs.forEach((o, k) => {
      let go = 0, sum = 1;
      for (const q of o) if (q.n === (t === 21 ? 25 : t)) { go += q.p; sum += q.p * (t === 21 ? 0 : C[Math.min(21, t + q.m)]); }
      if (go > 1e-9 && sum / go < v) { v = sum / go; a = k; }
    });
    C[t] = v; CA[t] = a;
  }
  const s = { x01, clock: (t) => ({ darts: C[t], aim: AIMS[CA[t]] }), scoring: { mean: best.mean, aim: AIMS[best.k] } };
  cache.set(key, s);
  return s;
}

export const advise = (board, sigma, mode, state) =>
  mode === "clock" ? solver(board, sigma).clock(state) : solver(board, sigma).x01(state);

export const par = (board, sigma, mode) =>
  Math.round(advise(board, sigma, mode, mode === "clock" ? 1 : Number(mode)).darts);

// ── Match ─────────────────────────────────────────────────────────────────

export class Match {
  constructor({ mode, players, legsToWin = 1, boards }) {
    this.mode = mode; this.legsToWin = legsToWin; this.boards = boards; this.leg = 0; this.over = false;
    this.players = players.map((p) => ({ ...p, legs: 0, totalDarts: 0, totalPoints: 0, bestVisit: 0, bestLeg: null }));
    this.startLeg();
  }
  startLeg() {
    this.board = this.boards[this.leg % this.boards.length];
    this.turn = this.leg % this.players.length;
    this.legOver = false;
    for (const p of this.players) { p.state = this.mode === "clock" ? 1 : Number(this.mode); p.darts = 0; }
    this.startVisit();
  }
  startVisit() { this.visit = []; this.visitStart = this.player.state; this.visitOver = false; }
  get player() { return this.players[this.turn]; }

  throwAt(x, y) {
    if (this.visitOver || this.over) return null;
    const p = this.player, h = hitAt(this.board, x, y);
    p.darts++; p.totalDarts++;
    const dart = { x, y, ...h };
    this.visit.push(dart);
    let type = h.score ? "score" : "miss", won = false;
    if (this.mode === "clock") {
      if (h.score && h.n === (p.state === 21 ? 25 : p.state)) {
        type = "hit";
        if (p.state === 21) won = true; else p.state = Math.min(21, p.state + h.m);
      } else type = "miss";
    } else {
      const left = p.state - h.score;
      if (left === 0 && h.m === 2) { p.state = 0; won = true; }
      else if (left < 2) { p.state = this.visitStart; type = "bust"; this.visitOver = true; }
      else p.state = left;
    }
    if (won) {
      type = "leg"; this.visitOver = this.legOver = true; p.legs++;
      p.bestLeg = p.bestLeg === null ? p.darts : Math.min(p.bestLeg, p.darts);
      if (p.legs >= this.legsToWin) { type = "match"; this.over = true; this.winner = p; }
    } else if (this.visit.length === 3) this.visitOver = true;
    if (this.visitOver && this.mode !== "clock") {
      const pts = this.visitStart - p.state;
      p.totalPoints += pts; p.bestVisit = Math.max(p.bestVisit, pts);
    }
    return { type, dart };
  }
  next() {
    if (this.over || !this.visitOver) return;
    if (this.legOver) { this.leg++; this.startLeg(); return; }
    this.turn = (this.turn + 1) % this.players.length;
    this.startVisit();
  }
}
