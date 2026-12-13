// The TV clock. When the minute turns, each digit that changes breaks into snow that drifts down
// with the rest of the snowfall, and the new digit frosts into place.

type Crumb = {
  x: number; y: number; vx: number; vy: number; release: number; born: number;
  size: number; r: number; d: number; ph: number; fq: number; a: number; dust: boolean;
};

const SETTLE_MS = 650; // when the new digit starts to frost in
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createClock(
  time: HTMLElement, canvas: HTMLCanvasElement, wind: () => number,
) {
  let crumbs: Crumb[] = [];
  let raf = 0;
  let last = 0;
  let ratio = 1;
  let sprite: HTMLCanvasElement | null = null;
  const probe = document.createElement('i');
  probe.className = 'clock-baseline';
  probe.setAttribute('aria-hidden', 'true');

  function softSprite() {
    if (sprite) return sprite;
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const g = sprite.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.85)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return sprite;
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const limit = Math.sqrt((3840 * 2160) / Math.max(1, w * h));
    const next = Math.min(window.devicePixelRatio || 1, 2, limit);
    const width = Math.max(1, Math.round(w * next)), height = Math.max(1, Math.round(h * next));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width; canvas.height = height; crumbs = [];
    }
    ratio = next;
  }

  /** Turn the glyph currently shown in `digit` into crumbs on the canvas. */
  function crumble(digit: HTMLElement, at: number) {
    const rect = digit.getBoundingClientRect();
    const host = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || !host.width) return;
    const style = getComputedStyle(digit);
    const font = `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * ratio}px ${style.fontFamily}`;
    if (document.fonts && !document.fonts.check(font)) return;
    const baseline = (probe.getBoundingClientRect().top - rect.top) * ratio;
    const pad = Math.ceil(parseFloat(style.fontSize) * 0.2 * ratio);
    const w = Math.ceil(rect.width * ratio) + pad * 2, h = Math.ceil(rect.height * ratio) + pad * 2;
    const scratch = document.createElement('canvas');
    scratch.width = w; scratch.height = h;
    const g = scratch.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.font = font;
    g.textBaseline = 'alphabetic';
    const letterSpacing = parseFloat(style.letterSpacing) || 0;
    const advance = (rect.width - letterSpacing) * ratio;
    const text = digit.textContent ?? '';
    const width = g.measureText(text).width;
    g.fillStyle = '#fff';
    g.fillText(text, pad + (advance - width) / 2, pad + baseline);
    const pixels = g.getImageData(0, 0, w, h).data;
    const step = Math.max(2, Math.round(parseFloat(style.fontSize) * ratio / 42));
    const left = (rect.left - host.left) * ratio - pad, top = (rect.top - host.top) * ratio - pad;
    const k = canvas.height / 1080;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (pixels[(y * w + x) * 4 + 3] < 120) continue;
        const across = x / w, down = y / h, d = Math.random();
        crumbs.push({
          x: left + x, y: top + y, vx: (Math.random() - 0.5) * 70 * k, vy: Math.random() * 10 * k,
          // The bottom of the digit lets go first, the top last, with plenty of scatter.
          release: at + 260 + Math.random() * 700 + (1 - down) * 650 + across * 120,
          born: at, size: step * 1.05, r: (0.8 + d * d * 2.6) * k, d, ph: Math.random() * 6.28,
          fq: 0.3 + Math.random() * 0.8, a: 0.35 + d * 0.5,
          // Most of the digit turns to glittering dust; the rest falls on as snowflakes.
          dust: Math.random() < 0.62,
        });
      }
    }
  }

  function draw(now: number) {
    const g = canvas.getContext('2d');
    if (!g) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const seconds = now / 1000;
    const k = canvas.height / 1080;
    const gust = wind() * k * (0.75 + 0.35 * Math.sin(seconds * 0.35) + 0.15 * Math.sin(seconds * 1.9));
    const soft = softSprite();
    g.clearRect(0, 0, canvas.width, canvas.height);
    crumbs = crumbs.filter(c => c.y < canvas.height + 30 && c.x > -canvas.width * 0.3 && c.x < canvas.width * 1.2 && now - c.born < 45_000);
    for (const c of crumbs) {
      const frost = Math.min(1, (now - c.born) / 600);
      if (now < c.release) {
        // Still part of the digit: it pales towards frost-white while it waits to fall.
        g.globalAlpha = 1 - frost * 0.15 * (1 + Math.sin(seconds * 7 + c.ph)) / 2;
        g.fillStyle = `rgb(${255 - frost * 25},${246 + frost * 4},${228 + frost * 27})`;
        g.beginPath();
        g.arc(c.x + c.size / 2, c.y + c.size / 2, c.size * 0.64, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      const free = Math.min(1, (now - c.release) / 1400);
      if (c.dust && now - c.release > 1100) { c.y = Infinity; continue; }
      const terminal = (14 + c.d * 70) * k;
      c.vy = Math.min(terminal, c.vy + 60 * k * dt);
      c.vx *= 1 - 0.45 * dt;
      const drift = (gust * (0.4 + c.d * 0.8) + Math.sin(seconds * c.fq + c.ph) * 18 * k) * free;
      c.x += (c.vx + drift) * dt;
      c.y += c.vy * dt;
      const radius = c.dust ? c.size * 0.5 * (1 - free * 0.6) : c.size * 0.55 * (1 - free) + c.r * free;
      const size = radius * 2.6;
      g.globalAlpha = c.dust ? Math.max(0, 1 - (now - c.release) / 1100) * (0.6 + 0.4 * Math.sin(seconds * 9 + c.ph))
        : 1 - free * (1 - c.a);
      g.drawImage(soft, c.x - size / 2, c.y - size / 2, size, size);
    }
    g.globalAlpha = 1;
    if (crumbs.length) raf = requestAnimationFrame(draw);
    else { raf = 0; g.clearRect(0, 0, canvas.width, canvas.height); }
  }

  function render(text: string) {
    time.replaceChildren(...[...text].map(char => {
      const span = document.createElement('span');
      span.className = /\d/.test(char) ? 'digit' : 'sep';
      span.textContent = char;
      return span;
    }), probe);
    time.setAttribute('aria-label', text);
  }

  let shown = '';
  return {
    set(text: string) {
      if (text === shown) return;
      const previous = shown;
      shown = text;
      const spans = [...time.querySelectorAll<HTMLElement>('.digit, .sep')];
      const animate = previous.length === text.length && spans.length === text.length
        && !calm() && !document.hidden && canvas.isConnected && time.offsetParent !== null;
      if (!animate) { render(text); return; }
      time.setAttribute('aria-label', text);
      fit();
      const now = performance.now();
      [...text].forEach((char, index) => {
        const span = spans[index];
        if (span.textContent === char) return;
        crumble(span, now);
        span.classList.remove('frost-in');
        span.classList.add('crumbling');
        window.setTimeout(() => {
          span.textContent = char;
          span.classList.remove('crumbling');
          void span.offsetWidth;
          span.classList.add('frost-in');
          window.setTimeout(() => span.classList.remove('frost-in'), 2200);
        }, SETTLE_MS);
      });
      if (crumbs.length && !raf) { last = now; raf = requestAnimationFrame(draw); }
    },
    resize() { if (!raf) fit(); },
  };
}
