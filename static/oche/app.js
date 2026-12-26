import { BOARDS, Match, R, advise, boardById, gauss, hitAt, par, solver, trebleWidth } from "./engine.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const KEY = "wheesht.oche.v1";

const MODES = [["301", "301", "Finish on a double"], ["501", "501", "The long one"], ["101", "101", "Quick finish"], ["clock", "Round the clock", "1 to 20, then the bull"]];
const ARMS = [["8", "Steady", "Tight grouping"], ["14", "Pub", "Decent on a good night"], ["22", "Wobbly", "Two pints in"]];
const FOES = [["par", "Par", "Beat the maths, solo"], ["davie", "Wee Davie", "Mostly hits the wall"], ["morag", "Morag", "Solid league player"], ["tam", "Big Tam", "Rarely misses"], ["2", "2 players", "Pass the phone"], ["3", "3 players", "Pass the phone"], ["4", "4 players", "Pass the phone"]];
const BOTS = { davie: ["Wee Davie", 30], morag: ["Morag", 18], tam: ["Big Tam", 9] };
const LEGS = [["1", "One leg"], ["2", "First to 2"], ["3", "First to 3"]];

const save = { board: "allrounder", mode: "301", arm: "14", foe: "par", legs: "1", names: ["", "", "", ""], sound: true, best: {} };
try {
  const old = JSON.parse(localStorage.getItem(KEY) || "{}");
  for (const k in save) if (old && typeof old[k] === typeof save[k]) save[k] = old[k];
} catch { /* private mode: play on without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };
const fix = (k, list, d) => { if (!list.some((o) => o[0] === save[k])) save[k] = d; };
const BOARD_OPTS = [...BOARDS.map((b) => [b.id, b.name]), ["mix", "Mix it up"]];
fix("board", BOARD_OPTS, "allrounder"); fix("mode", MODES, "301"); fix("arm", ARMS, "14"); fix("foe", FOES, "par"); fix("legs", LEGS, "1");

// ── Drawing the board ─────────────────────────────────────────────────────
const TAU = Math.PI * 2, CREAM = "#F7EEDB", COAL = "#24211E";
const NUM_FONT = '"Bricolage Grotesque","Hanken Grotesk",sans-serif';

function paintBoard(c, board) {
  c.fillStyle = "#1A1A1A"; c.beginPath(); c.arc(0, 0, 214, 0, TAU); c.fill();
  const wedge = (i, r0, r1, col) => {
    const a = ((i * 18 - 99) * Math.PI) / 180, b = a + Math.PI / 10;
    c.beginPath(); c.arc(0, 0, r1, a, b); c.arc(0, 0, r0, b, a, true); c.closePath(); c.fillStyle = col; c.fill();
  };
  board.order.forEach((n, i) => {
    const w = trebleWidth(board, n) / 2, odd = i % 2;
    wedge(i, 0, R.dIn, odd ? CREAM : COAL);
    wedge(i, R.treble - w, R.treble + w, odd ? board.b : board.a);
    wedge(i, R.dIn, R.dOut, odd ? board.b : board.a);
  });
  c.strokeStyle = "#B9B2A4"; c.lineWidth = 0.9;
  for (let i = 0; i < 20; i++) { const t = ((i * 18 + 9) * Math.PI) / 180; c.beginPath(); c.moveTo(R.outer * Math.sin(t), -R.outer * Math.cos(t)); c.lineTo(R.dOut * Math.sin(t), -R.dOut * Math.cos(t)); c.stroke(); }
  for (const r of [R.dIn, R.dOut]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  for (const [r, col] of [[R.outer, board.b], [R.bull, board.a]]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); c.stroke(); }
  c.fillStyle = "#fff"; c.font = "800 24px " + NUM_FONT; c.textAlign = "center"; c.textBaseline = "middle";
  board.order.forEach((n, i) => { const t = (i * 18 * Math.PI) / 180; c.fillText(n, 192 * Math.sin(t), -192 * Math.cos(t) + 1.5); });
}
function fit(cv) {
  const w = Math.max(1, Math.round(cv.clientWidth * Math.min(3, devicePixelRatio || 1)));
  if (cv.width !== w) cv.width = cv.height = w;
  return w;
}
let art = { key: "", cv: document.createElement("canvas") };
function boardArt(board, px) { // drawn once at 2x so zooming in stays sharp
  const key = board.id + px;
  if (art.key !== key) {
    art.key = key; art.cv.width = art.cv.height = Math.min(2400, px * 2);
    const c = art.cv.getContext("2d"), s = art.cv.width / (2 * R.edge);
    c.setTransform(s, 0, 0, s, art.cv.width / 2, art.cv.width / 2); paintBoard(c, board);
  }
  return art.cv;
}

// ── Setup screen ──────────────────────────────────────────────────────────
function options(box, list, key) {
  $(box).replaceChildren(...list.map(([id, label, sub]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.setAttribute("aria-pressed", save[key] === id);
    if (sub) { const s = document.createElement("small"); s.textContent = sub; b.append(s); }
    b.onclick = () => { save[key] = id; store(); setup(); $(box).children[list.findIndex((o) => o[0] === id)].focus({ preventScroll: true }); };
    return b;
  }));
}
const bestKey = (id) => [id, save.mode, save.arm].join("|");
function setup() {
  options("boards", BOARD_OPTS, "board"); options("modes", MODES, "mode"); options("arms", ARMS, "arm"); options("foes", FOES, "foe"); options("legs", LEGS, "legs");
  const mix = save.board === "mix", b = mix ? BOARDS[1] : boardById(save.board), n = Number(save.foe) || 0, solo = save.foe === "par";
  $("b-name").textContent = mix ? "Mix it up" : b.name;
  $("b-blurb").textContent = mix ? "A random board, and a different one every leg." : b.blurb;
  const best = save.best[bestKey(b.id)];
  $("b-facts").textContent = mix ? "Read the numbers before you throw." : `Par for you: ${par(b, Number(save.arm), save.mode)} darts.` + (best ? ` Your best: ${best}.` : "");
  $("legs-box").hidden = solo && !mix;
  $("names").hidden = !n;
  if ($("names").children.length !== n) $("names").replaceChildren(...Array.from({ length: n }, (_, i) => {
    const f = document.createElement("input");
    f.id = "name-" + i; f.maxLength = 14; f.placeholder = "Player " + (i + 1); f.setAttribute("aria-label", "Player " + (i + 1) + " name"); f.autocomplete = "off"; f.value = String(save.names[i] || "");
    f.oninput = () => { save.names[i] = f.value; store(); };
    return f;
  }));
  const cv = $("preview"), w = fit(cv), c = cv.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, w);
  const s = w / 430; c.setTransform(s, 0, 0, s, w / 2, w / 2); paintBoard(c, b);
}
function show(id) {
  for (const s of ["setup", "game", "result"]) $(s).hidden = s !== id;
  $("quit").hidden = id !== "game"; $("back").hidden = id === "game";
  scrollTo(0, 0);
}

// ── Sound ─────────────────────────────────────────────────────────────────
let ac;
function sound(kind) {
  if (!save.sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    const t = ac.currentTime;
    const tone = (f, at, len, type = "triangle", vol = 0.16) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t + at); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + len);
      o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + len);
    };
    tone(kind === "miss" ? 90 : 150, 0, 0.09, "square", 0.1);
    if (kind === "big") { tone(660, 0.05, 0.16); tone(880, 0.13, 0.22); }
    if (kind === "bust") { tone(220, 0.08, 0.2); tone(155, 0.24, 0.35); }
    if (kind === "win") [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.08 + i * 0.11, 0.3));
  } catch { /* no audio here */ }
}

// ── Playing ───────────────────────────────────────────────────────────────
let match = null, pick = null, aim = { x: 0, y: -60 }, hold = null, flight = null, pause = null, coach = false, raf = 0, zoom = 1, last = 0;
const cv = $("board"), ctx = cv.getContext("2d"), keys = new Set();
const human = () => match && !match.player.bot;
const canThrow = () => match && !match.visitOver && !match.over && !flight && human();
const need = (p) => (match.mode === "clock" ? (p.state === 21 ? "Bull" : p.state) : p.state);

function start() {
  const shuffled = [...BOARDS].sort(() => Math.random() - 0.5);
  const boards = save.board === "mix" ? shuffled : [boardById(save.board)], arm = Number(save.arm);
  const n = Number(save.foe) || 0, bot = BOTS[save.foe];
  const players = n ? Array.from({ length: n }, (_, i) => ({ name: String(save.names[i] || "").trim() || "Player " + (i + 1), sigma: arm }))
    : [{ name: "You", sigma: arm }, ...(bot ? [{ name: bot[0], sigma: bot[1], bot: true }] : [])];
  const solo = players.length === 1;
  match = new Match({ mode: save.mode, players, legsToWin: solo && save.board !== "mix" ? 1 : Number(save.legs), boards });
  aim = { x: 0, y: -60 }; hold = flight = pause = null; zoom = 1; keys.clear();
  show("game"); refresh(); turnText(); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame);
}

function refresh() {
  const solo = match.players.length === 1;
  $("scores").replaceChildren(...match.players.map((p, i) => {
    const d = document.createElement("div"); d.className = "who" + (i === match.turn ? " on" : "");
    const b = document.createElement("b"), s = document.createElement("strong"), m = document.createElement("small");
    b.textContent = p.name; s.textContent = need(p);
    m.textContent = `${p.darts} ${p.darts === 1 ? "dart" : "darts"}` + (match.legsToWin > 1 ? `, ${p.legs} ${p.legs === 1 ? "leg" : "legs"}` : "");
    d.append(b, s, m); return d;
  }));
  if (solo) {
    const d = document.createElement("div"); d.className = "who";
    const b = document.createElement("b"), s = document.createElement("strong"), m = document.createElement("small");
    b.textContent = "Par"; s.textContent = par(match.board, match.player.sigma, match.mode); m.textContent = match.board.name;
    d.append(b, s, m); $("scores").append(d);
  }
  const cells = [0, 1, 2].map((i) => { const e = document.createElement("span"), v = match.visit[i]; e.textContent = v ? v.label : ""; e.className = v ? "in" : ""; return e; });
  const sum = document.createElement("span"); sum.className = "sum";
  sum.textContent = match.mode === "clock" ? "→ " + need(match.player) : match.visit.reduce((t, v) => t + v.score, 0);
  $("darts").replaceChildren(...cells, sum);
}
const say = (t) => { $("say").textContent = t; };
function adviceText() {
  const a = advise(match.board, match.player.sigma, match.mode, match.player.state), h = hitAt(match.board, ...a.aim);
  const spot = h.m === 3 ? "treble " + h.n : h.n === 25 ? "the bull" : h.m === 2 ? "double " + h.n : h.m === 0 ? "just outside the wire" : "the " + h.n + " bed";
  return `Coach says aim at ${spot}. About ${Math.max(1, Math.round(a.darts))} ${Math.round(a.darts) <= 1 ? "dart" : "darts"} to finish.`;
}
function turnText() {
  if (!match || match.visitOver) return;
  const p = match.player;
  if (p.bot) return say(`${p.name} is up.`);
  if (coach) return say(adviceText());
  if (!match.visit.length) say(match.players.length > 1 ? `${p.name}, step up. Press, steady, let go.` : p.darts ? "Next three." : "Press and drag to aim. The ring tightens as you steady. Let go to throw.");
}

function sway(t, s) { return calm.matches ? [0, 0] : [Math.sin(t / 370) * s * 0.42 + Math.sin(t / 151) * s * 0.16, Math.cos(t / 290) * s * 0.42 + Math.sin(t / 127) * s * 0.16]; }
function spread(ms, s) { // steadies over a second, then the arm tires
  const t = ms / 1000;
  return s * (1 + 1.7 * Math.exp(-t / 0.33)) + Math.max(0, t - 2.4) * s * 0.35;
}
function release(sig, x, y) {
  const o = performance.now();
  flight = { x: x + gauss() * sig, y: y + gauss() * sig, t0: o, sx: x * 0.3, sy: 330, ms: calm.matches ? 1 : 210 };
}
function land() {
  const f = flight; flight = null;
  const p = match.player, r = match.throwAt(f.x, f.y);
  if (!r) return;
  const pts = match.visit.reduce((t, v) => t + v.score, 0), h = r.dart;
  sound(r.type === "leg" || r.type === "match" ? "win" : r.type === "bust" ? "bust" : h.m === 0 ? "miss" : h.m === 3 || h.score >= 50 || r.type === "hit" ? "big" : "hit");
  refresh();
  const you = p.name === "You";
  if (r.type === "match" || r.type === "leg") say(`${p.name} ${you ? "finish" : "finishes"} on ${h.label === "Bull" ? "the bull" : h.label} in ${p.darts} darts!`);
  else if (r.type === "bust") say(`Bust. Back to ${p.state}.`);
  else if (match.visitOver && match.mode !== "clock") say(pts === 180 ? "One hundred and eighty!" : `${pts} scored, ${p.state} left.`);
  else if (match.mode === "clock") say(r.type === "hit" ? `Got it. ${need(p)} next.` : `${h.label}. Still on ${need(p)}.`);
  else if (coach && human()) say(adviceText()); else say(`${h.label}. ${p.state} left.`);
  if (match.visitOver) pause = performance.now() + (r.type === "match" ? 1900 : r.type === "leg" ? 1900 : 1150);
}
function after() {
  pause = null;
  if (match.over) return finish();
  match.next(); refresh(); turnText();
}

const VIEW = 2 * R.edge;
function camera(w) { // zoom about the aim point, keeping the board under the finger
  const s = (w / VIEW) * zoom, k = 1 - 1 / zoom;
  return { s, cx: aim.x * k, cy: aim.y * k };
}
let botPlan = null;
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!match || $("game").hidden) return;
  const dt = Math.min(50, now - last); last = now;
  if (pause && now >= pause) { after(); if (!match || $("game").hidden) return; }
  if (flight && now - flight.t0 >= flight.ms) land();

  if (!match.visitOver && !flight && match.player.bot) {
    if (!botPlan) {
      const a = advise(match.board, match.player.sigma, match.mode, match.player.state).aim;
      botPlan = { a, from: { ...aim }, t0: now };
    }
    const k = Math.min(1, (now - botPlan.t0) / 620), e = k * k * (3 - 2 * k);
    aim.x = botPlan.from.x + (botPlan.a[0] - botPlan.from.x) * e; aim.y = botPlan.from.y + (botPlan.a[1] - botPlan.from.y) * e;
    if (now - botPlan.t0 > 760) { release(match.player.sigma, botPlan.a[0], botPlan.a[1]); botPlan = null; }
  } else if (!match.player.bot) botPlan = null;

  if (canThrow() && keys.size) {
    const v = dt * (hold ? 0.05 : 0.14);
    moveAim((keys.has("ArrowRight") - keys.has("ArrowLeft")) * v, (keys.has("ArrowDown") - keys.has("ArrowUp")) * v);
  }
  const want = hold && !calm.matches ? 1.7 : 1; zoom += (want - zoom) * Math.min(1, dt / 110);
  draw(now);
}
const moveAim = (dx, dy) => {
  aim.x += dx; aim.y += dy;
  const r = Math.hypot(aim.x, aim.y); if (r > 195) { aim.x *= 195 / r; aim.y *= 195 / r; }
};
function dartShape(x, y, col, k = 1, ghost = 1) {
  ctx.save(); ctx.globalAlpha = ghost; ctx.translate(x, y); ctx.rotate(0.32); ctx.scale(k, k);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 34); ctx.stroke();
  ctx.strokeStyle = "#E9E4D8"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 24); ctx.stroke();
  ctx.strokeStyle = "#8A8378"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 8); ctx.stroke();
  ctx.fillStyle = col; ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(-9, 37); ctx.lineTo(-9, 51); ctx.lineTo(0, 45); ctx.lineTo(9, 51); ctx.lineTo(9, 37); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
const FLIGHTS = ["#F5C800", "#12A594", "#E8455E", "#6C5CE7"];
function draw(now) {
  const w = fit(cv), cam = camera(w), s = cam.s;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, w);
  ctx.setTransform(s, 0, 0, s, w / 2 - cam.cx * s, w / 2 - cam.cy * s);
  ctx.drawImage(boardArt(match.board, w), -R.edge, -R.edge, VIEW, VIEW);
  const p = match.player, col = FLIGHTS[match.turn % 4];
  if (zoom > 1.05) { // the number ring slides out of view, so label the beds
    ctx.globalAlpha = Math.min(1, (zoom - 1.05) * 2.5); ctx.font = "800 15px " + NUM_FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    match.board.order.forEach((n, i) => { const t = (i * 18 * Math.PI) / 180; ctx.fillStyle = i % 2 ? COAL : CREAM; ctx.fillText(n, 134 * Math.sin(t), -134 * Math.cos(t) + 1); });
    ctx.globalAlpha = 1;
  }

  if (match.mode === "clock" && !match.visitOver) { // light up the number to hit
    ctx.strokeStyle = "#F5C800"; ctx.lineWidth = 4; ctx.beginPath();
    if (p.state === 21) ctx.arc(0, 0, R.outer + 2, 0, TAU);
    else { const a = ((match.board.order.indexOf(p.state) * 18 - 99) * Math.PI) / 180; ctx.arc(0, 0, R.dOut + 1, a, a + Math.PI / 10); ctx.arc(0, 0, R.outer, a + Math.PI / 10, a, true); ctx.closePath(); }
    ctx.stroke();
  }
  if (coach && human() && !match.visitOver) {
    const a = advise(match.board, p.sigma, match.mode, p.state).aim;
    for (const [c2, lw] of [["#1A1A1A", 6], ["#F5C800", 3]]) { ctx.strokeStyle = c2; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(a[0], a[1], 9, 0, TAU); ctx.moveTo(a[0] - 15, a[1]); ctx.lineTo(a[0] - 5, a[1]); ctx.moveTo(a[0] + 5, a[1]); ctx.lineTo(a[0] + 15, a[1]); ctx.stroke(); }
  }
  for (const d of match.visit) dartShape(d.x, d.y, col);

  if (canThrow()) {
    const ms = hold ? now - hold.t0 : 0, sg = hold ? spread(ms, p.sigma) : p.sigma * 2.7;
    const [ox, oy] = hold ? sway(now, p.sigma) : [0, 0], x = aim.x + ox, y = aim.y + oy;
    pick = { x, y, sg };
    ctx.beginPath(); ctx.arc(x, y, sg * 1.5, 0, TAU); ctx.fillStyle = hold ? "rgba(245,200,0,.20)" : "rgba(245,200,0,.10)"; ctx.fill();
    for (const [c2, lw] of [["#1A1A1A", 5], ["#F5C800", 2.4]]) {
      ctx.strokeStyle = c2; ctx.lineWidth = lw / Math.sqrt(zoom);
      ctx.beginPath(); ctx.arc(x, y, sg * 1.5, 0, TAU); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); ctx.stroke();
    }
  }
  if (flight) {
    const k = Math.min(1, (now - flight.t0) / flight.ms);
    dartShape(flight.sx + (flight.x - flight.sx) * k, flight.sy + (flight.y - flight.sy) * k - Math.sin(k * Math.PI) * 40, col, 2.4 - 1.4 * k);
  }
}

// Pointer: touch aims a little above the fingertip so you can see the target.
const toBoard = (e) => { const b = cv.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width - 0.5) * VIEW, y: ((e.clientY - b.top) / b.height - 0.5) * VIEW }; };
cv.addEventListener("pointerdown", (e) => {
  if (!canThrow() || hold || (e.pointerType === "mouse" && e.button)) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId);
  const q = toBoard(e); aim.x = q.x; aim.y = q.y - (e.pointerType === "touch" ? 62 : 0); moveAim(0, 0);
  hold = { id: e.pointerId, t0: performance.now(), q };
});
cv.addEventListener("pointermove", (e) => {
  if (!hold || hold.id !== e.pointerId) return;
  const q = toBoard(e); moveAim((q.x - hold.q.x) * 0.62, (q.y - hold.q.y) * 0.62); hold.q = q;
});
const letGo = () => { hold = null; if (canThrow() && pick) release(pick.sg, pick.x, pick.y); };
cv.addEventListener("pointerup", (e) => { if (hold && hold.id === e.pointerId) letGo(); });
cv.addEventListener("pointercancel", (e) => { if (hold && hold.id === e.pointerId) hold = null; });
cv.addEventListener("contextmenu", (e) => e.preventDefault());
cv.addEventListener("keydown", (e) => {
  if (e.key.startsWith("Arrow")) { keys.add(e.key); e.preventDefault(); }
  if (e.key === " ") { e.preventDefault(); if (!e.repeat && canThrow() && !hold) hold = { id: "key", t0: performance.now(), q: { x: 0, y: 0 } }; }
});
cv.addEventListener("keyup", (e) => { keys.delete(e.key); if (e.key === " " && hold && hold.id === "key") letGo(); });
cv.addEventListener("blur", () => { keys.clear(); if (hold && hold.id === "key") hold = null; });

// ── Result ────────────────────────────────────────────────────────────────
function finish() {
  cancelAnimationFrame(raf);
  const w = match.winner, solo = match.players.length === 1, b = match.board, x01 = match.mode !== "clock";
  $("r-title").textContent = solo ? "Game shot" : w.name === "You" ? "You win" : `${w.name} wins`;
  let line = match.legsToWin === 1 ? `${w.bestLeg} darts on ${b.name}.` : `Best leg: ${w.bestLeg} ${w.bestLeg === 1 ? "dart" : "darts"}.`;
  if (solo && match.legsToWin === 1) {
    const target = par(b, w.sigma, match.mode), d = target - w.darts;
    line = `${w.darts} darts on ${b.name}. ` + (d > 0 ? `${d} under par.` : d === 0 ? "Level with par." : `${-d} over par.`);
  }
  const me = match.players[0];
  if (!Number(save.foe) && me.bestLeg !== null && save.board !== "mix") {
    const k = bestKey(b.id), was = save.best[k];
    if (!was || me.bestLeg < was) { save.best[k] = me.bestLeg; store(); if (was) line += ` New personal best, beating ${was}.`; }
  }
  $("r-line").textContent = line;
  const t = document.createElement("table"), row = (cells, tag) => { const tr = document.createElement("tr"); for (const v of cells) { const c = document.createElement(tag); c.textContent = v; tr.append(c); } return tr; };
  const head = document.createElement("thead"), body = document.createElement("tbody");
  head.append(row(["Player", "Legs", "Darts", ...(x01 ? ["3 dart avg", "Best visit"] : [])], "th"));
  for (const p of match.players) body.append(row([p.name, p.legs, p.totalDarts, ...(x01 ? [p.totalDarts ? ((p.totalPoints / p.totalDarts) * 3).toFixed(1) : "0", p.bestVisit] : [])], "td"));
  t.append(head, body); $("r-table").replaceChildren(t);
  show("result"); $("again").focus({ preventScroll: true });
}

$("start").onclick = () => { sound("hit"); start(); };
$("again").onclick = start;
$("change").onclick = $("quit").onclick = () => { cancelAnimationFrame(raf); match = null; hold = flight = pause = null; show("setup"); setup(); };
$("coach").onclick = () => { coach = !coach; $("coach").setAttribute("aria-pressed", coach); if (coach) turnText(); else if (match && human() && !match.visitOver) say("Coach is away to the bar."); };
const soundLabel = () => { $("sound").textContent = save.sound ? "Sound on" : "Sound off"; $("sound").setAttribute("aria-pressed", save.sound); };
$("sound").onclick = () => { save.sound = !save.sound; store(); soundLabel(); sound("hit"); };
addEventListener("resize", () => { if (!$("setup").hidden) setup(); });
document.fonts?.ready.then(() => { art.key = ""; if (!$("setup").hidden) setup(); });
soundLabel(); show("setup"); setup();
window.oche = { get match() { return match; }, solver };
