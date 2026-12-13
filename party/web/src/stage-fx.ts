// Canvas effects for the TV: the six-fold ice crystal that grows and shatters
// into snow, and the frosted window used by the Frost opening. Both draw on
// their own canvas and stop their animation loop when there is nothing to draw.

type Segment = [number, number, number, number, number];
type Crystal = {
  x: number; y: number; r: number; rot: number; start: number; grow: number; hold: number;
  curve: (u: number) => number; onProgress?: (p: number) => void; onShatter?: () => void;
};
type Spark = { x: number; y: number; vx: number; vy: number; r: number; life: number };

/** Holds briefly at a few points, like a real load, then completes. */
export function loadCurve(x: number) {
  const s = [[0, 0], [0.16, 0.21], [0.3, 0.27], [0.5, 0.6], [0.62, 0.66], [0.84, 0.93], [1, 1]];
  for (let i = 1; i < s.length; i++) {
    const [x0, y0] = s[i - 1], [x1, y1] = s[i];
    if (x <= x1) { const u = (x - x0) / (x1 - x0), e = u * u * (3 - 2 * u); return y0 + (y1 - y0) * e; }
  }
  return 1;
}

const easeOut = (u: number) => 1 - Math.pow(1 - u, 2.2);

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const branches = (() => {
  const rnd = seeded(11), out: { at: number; len: number; twig: boolean }[] = [];
  for (let i = 1; i <= 7; i++) {
    const at = 0.1 + i * 0.105;
    out.push({ at, len: Math.max(0.05, (0.4 - at * 0.32) * (0.7 + rnd() * 0.6)), twig: rnd() > 0.3 });
  }
  return out;
})();

/** One arm of the crystal at growth p, as unit-length segments [x1, y1, x2, y2, width]. */
function arm(p: number): Segment[] {
  const g = (a: number, b: number) => Math.max(0, Math.min(1, (p - a) / (b - a)));
  const segs: Segment[] = [[0, 0, 0, -g(0.04, 0.8), 0.02]];
  for (const b of branches) {
    const tb = g(b.at * 0.8, b.at * 0.8 + 0.28);
    if (tb <= 0) continue;
    const l = b.len * tb, y = -b.at;
    for (const side of [-1, 1]) {
      segs.push([0, y, side * l * 0.866, y - l * 0.5, 0.012]);
      const tt = g(b.at * 0.8 + 0.12, b.at * 0.8 + 0.42);
      if (b.twig && tt > 0) {
        const px = side * l * 0.866 * 0.55, py = y - l * 0.5 * 0.55, tl = b.len * 0.3 * tt;
        segs.push([px, py, px, py - tl, 0.008], [px, py, px + side * tl * 0.866, py + tl * 0.5, 0.008]);
      }
    }
  }
  return segs;
}

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return c;
}

function fitCanvas(canvas: HTMLCanvasElement, maxDpr = 2) {
  const limit = Math.sqrt((3840 * 2160) / Math.max(1, canvas.clientWidth * canvas.clientHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr, limit);
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return dpr;
}

export function createCrystals(canvas: HTMLCanvasElement) {
  const crystals: Crystal[] = [], sparks: Spark[] = [];
  const dot = softDot();
  let raf = 0, last = 0;

  function drawCrystal(g: CanvasRenderingContext2D, c: Crystal, p: number, rot: number, glow: number, scale: number, dpr: number) {
    const R = c.r * scale * dpr;
    g.save(); g.translate(c.x * dpr, c.y * dpr); g.rotate(rot);
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,250,240,.96)'; g.shadowColor = 'rgba(190,220,255,.95)';
    g.shadowBlur = 9 * glow * dpr * Math.min(1, R / (300 * dpr) + 0.4);
    const segs = arm(p);
    for (let a = 0; a < 6; a++) {
      const an = a * Math.PI / 3, ca = Math.cos(an), sa = Math.sin(an);
      for (const [x1, y1, x2, y2, lw] of segs) {
        g.lineWidth = Math.max(1, R * lw); g.beginPath();
        g.moveTo((x1 * ca - y1 * sa) * R, (x1 * sa + y1 * ca) * R);
        g.lineTo((x2 * ca - y2 * sa) * R, (x2 * sa + y2 * ca) * R); g.stroke();
      }
    }
    const hex = Math.min(1, p / 0.2) * R * 0.1;
    g.lineWidth = Math.max(1, R * 0.008); g.beginPath();
    for (let i = 0; i <= 6; i++) {
      const q = i * Math.PI / 3 + Math.PI / 6, X = Math.cos(q) * hex, Y = Math.sin(q) * hex;
      if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
    }
    g.stroke(); g.restore();
  }

  function shatter(c: Crystal, rot: number, k: number) {
    const R = c.r * 1.06, segs = arm(1), step = Math.max(0.03, 5 / Math.max(1, R));
    for (let a = 0; a < 6; a++) {
      const an = a * Math.PI / 3 + rot, ca = Math.cos(an), sa = Math.sin(an);
      for (const [x1, y1, x2, y2] of segs) {
        const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / step));
        for (let i = 0; i <= n; i++) {
          const u = i / n, px = x1 + (x2 - x1) * u, py = y1 + (y2 - y1) * u;
          const X = (px * ca - py * sa) * R, Y = (px * sa + py * ca) * R, d = Math.hypot(X, Y) || 1;
          const speed = (160 + Math.random() * 1200) * k * Math.min(1, R / 280 + 0.25), j = (Math.random() - 0.5) * 0.7;
          const dx = X / d, dy = Y / d;
          sparks.push({ x: c.x + X, y: c.y + Y, vx: (dx * Math.cos(j) - dy * Math.sin(j)) * speed,
            vy: (dx * Math.sin(j) + dy * Math.cos(j)) * speed, r: (0.7 + Math.random() * 2.4) * k, life: 0.8 + Math.random() * 0.7 });
        }
      }
    }
  }

  function frame(t: number) {
    const dpr = fitCanvas(canvas), g = canvas.getContext('2d')!, dt = Math.min(0.05, (t - (last || t)) / 1000), k = canvas.clientHeight / 1080;
    last = t;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = crystals.length - 1; i >= 0; i--) {
      const c = crystals[i], e = t - c.start;
      if (e < 0) continue;
      if (e < c.grow) {
        const u = e / c.grow, p = c.curve(u);
        c.onProgress?.(p);
        drawCrystal(g, c, p, c.rot + u * 0.35, 1, 1, dpr);
      } else if (e < c.grow + c.hold) {
        const u = (e - c.grow) / c.hold;
        c.onProgress?.(1);
        drawCrystal(g, c, 1, c.rot + 0.35 + u * u * 0.9, 1 + u * 3, 1 + u * u * 0.06, dpr);
      } else {
        crystals.splice(i, 1);
        shatter(c, c.rot + 1.25, k);
        c.onShatter?.();
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i], f = Math.pow(0.05, dt);
      s.vx *= f; s.vy = s.vy * f + (1 - f) * 55 * k; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.2;
      if (s.life <= 0 || s.y > canvas.clientHeight + 30) { sparks.splice(i, 1); continue; }
      const z = s.r * 2.6 * dpr;
      g.globalAlpha = Math.min(1, s.life); g.drawImage(dot, s.x * dpr - z / 2, s.y * dpr - z / 2, z, z);
    }
    g.globalAlpha = 1;
    raf = crystals.length || sparks.length ? requestAnimationFrame(frame) : 0;
    if (!raf) { last = 0; g.clearRect(0, 0, canvas.width, canvas.height); }
  }

  return {
    /** Grows a crystal centred at (x, y) in CSS pixels, then shatters it. */
    grow(options: { x: number; y: number; r: number; grow: number; hold: number; delay?: number; loading?: boolean;
      onProgress?: (p: number) => void; onShatter?: () => void }) {
      crystals.push({ x: options.x, y: options.y, r: options.r, rot: options.loading ? 0 : Math.random() * 6.28,
        start: performance.now() + (options.delay ?? 0), grow: options.grow, hold: options.hold,
        curve: options.loading ? loadCurve : easeOut, onProgress: options.onProgress, onShatter: options.onShatter });
      if (!raf) raf = requestAnimationFrame(frame);
    },
    get busy() { return crystals.length > 0; },
  };
}

/** The frosted window: a blurred, hazed copy of the photo with ice ferns, wiped clear. */
export function createFrost(canvas: HTMLCanvasElement, photo: HTMLImageElement | null) {
  const dpr = fitCanvas(canvas, 1.5), w = canvas.width, h = canvas.height, k = h / 1080;
  const GW = 200, GH = Math.max(1, Math.round(GW * h / w)), dens = new Float32Array(GW * GH).fill(1);
  const mask = document.createElement('canvas'); mask.width = GW; mask.height = GH;
  const mctx = mask.getContext('2d')!, mimg = mctx.createImageData(GW, GH);
  const texture = document.createElement('canvas'); texture.width = w; texture.height = h;
  const tg = texture.getContext('2d')!;
  if (photo?.complete && photo.naturalWidth) {
    tg.filter = `blur(${Math.round(24 * k)}px) brightness(1.2) saturate(.85)`;
    const ir = photo.naturalWidth / photo.naturalHeight, r = w / h;
    const [dw, dh] = ir > r ? [h * 1.08 * ir, h * 1.08] : [w * 1.08, w * 1.08 / ir];
    tg.drawImage(photo, (w - dw) / 2, (h - dh) * 0.4, dw, dh); tg.filter = 'none';
  } else { tg.fillStyle = '#26324f'; tg.fillRect(0, 0, w, h); }
  tg.fillStyle = 'rgba(206,218,238,.62)'; tg.fillRect(0, 0, w, h);
  const rnd = seeded(3);
  for (let i = 0; i < 2400; i++) {
    tg.fillStyle = `rgba(255,255,255,${(0.04 + rnd() * 0.16).toFixed(3)})`;
    tg.beginPath(); tg.arc(rnd() * w, rnd() * h, (0.5 + rnd() * 2) * k, 0, 6.283); tg.fill();
  }
  for (let i = 0; i < 520; i++) {
    const x = rnd() * w, y = rnd() * h, r = (1.4 + rnd() * 4.6) * k;
    tg.fillStyle = 'rgba(255,255,255,.12)'; tg.beginPath(); tg.arc(x, y, r, 0, 6.283); tg.fill();
    tg.fillStyle = 'rgba(255,255,255,.6)'; tg.beginPath(); tg.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, 6.283); tg.fill();
  }
  // Ice ferns creeping in from the edges, sorted by when they appear.
  const ferns: [number, number, number, number, number, number][] = [], frnd = seeded(5), step = 15 * k * dpr;
  const fern = (x: number, y: number, ang: number, len: number, depth: number, t: number) => {
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      ang += (frnd() - 0.5) * 0.22;
      const nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step, tt = t + i * 0.02 * (1 + depth * 0.5);
      ferns.push([x, y, nx, ny, tt, Math.max(0.7, 2.4 - depth * 0.6) * k * dpr]);
      if (depth < 3 && i % 3 === 2) {
        const side = frnd() > 0.5 ? 1 : -1;
        fern(nx, ny, ang + side * Math.PI / 3, len * (0.3 + frnd() * 0.2), depth + 1, tt);
        if (frnd() > 0.45) fern(nx, ny, ang - side * Math.PI / 3, len * (0.22 + frnd() * 0.15), depth + 1, tt);
      }
      x = nx; y = ny;
    }
  };
  for (let r = 0; r < 28; r++) {
    const e = Math.floor(frnd() * 4);
    const [x, y, a] = e === 0 ? [frnd() * w, 0, Math.PI / 2] : e === 1 ? [w, frnd() * h, Math.PI] : e === 2 ? [frnd() * w, h, -Math.PI / 2] : [0, frnd() * h, 0];
    fern(x, y, a + (frnd() - 0.5) * 0.9, (180 + frnd() * 360) * k * dpr, 0, frnd() * 0.2);
  }
  const top = Math.max(...ferns.map(f => f[4]));
  for (const f of ferns) f[4] /= top;
  ferns.sort((a, b) => a[4] - b[4]);
  const fernCanvas = document.createElement('canvas'); fernCanvas.width = w; fernCanvas.height = h;
  const fg = fernCanvas.getContext('2d')!; fg.strokeStyle = 'rgba(255,255,255,.62)'; fg.lineCap = 'round';
  let drawn = 0;

  function wipe(x: number, y: number, rad: number) {
    const sx = GW / canvas.clientWidth, sy = GH / canvas.clientHeight, gx = x * sx, gy = y * sy, gr = rad * sx;
    for (let yy = Math.max(0, Math.floor(gy - gr)); yy <= Math.min(GH - 1, Math.ceil(gy + gr)); yy++) {
      for (let xx = Math.max(0, Math.floor(gx - gr)); xx <= Math.min(GW - 1, Math.ceil(gx + gr)); xx++) {
        const d = Math.hypot(xx - gx, (yy - gy) * sx / sy) / gr;
        if (d < 1) dens[yy * GW + xx] *= Math.min(1, 0.04 + d * d * d * 0.96);
      }
    }
  }

  function draw(fernProgress: number) {
    const g = canvas.getContext('2d')!;
    for (let i = 0; i < dens.length; i++) mimg.data[i * 4 + 3] = dens[i] * 255;
    mctx.putImageData(mimg, 0, 0);
    while (drawn < ferns.length && ferns[drawn][4] <= fernProgress) {
      const f = ferns[drawn++]; fg.lineWidth = f[5]; fg.beginPath(); fg.moveTo(f[0], f[1]); fg.lineTo(f[2], f[3]); fg.stroke();
    }
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    g.drawImage(texture, 0, 0); g.drawImage(fernCanvas, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }

  return { wipe, draw };
}
