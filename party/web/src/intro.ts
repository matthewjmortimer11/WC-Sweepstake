import { createCrystals, createFrost, loadCurve } from './stage-fx';
import type { LookSettings } from './types';

// The opening animation that plays when the TV page loads. The stage keeps
// running underneath; the intro only hides the room chrome until it reveals.

type Crystals = ReturnType<typeof createCrystals>;

function reveal(stage: HTMLElement, overlay: HTMLElement) {
  stage.classList.remove('intro-on');
  overlay.classList.add('out');
  window.setTimeout(() => overlay.remove(), 1200);
}

function iris(photos: HTMLElement, x: number, y: number, done: () => void) {
  const at = `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`;
  if (!photos.animate) { done(); return; }
  const animation = photos.animate([
    { clipPath: `circle(0% at ${at})`, transform: 'scale(1.14)' },
    { clipPath: `circle(150% at ${at})`, transform: 'scale(1)' },
  ], { duration: 2600, easing: 'cubic-bezier(.77,0,.18,1)', fill: 'both' });
  animation.onfinish = () => { animation.cancel(); photos.style.clipPath = ''; done(); };
}

export function playIntro(stage: HTMLElement, look: LookSettings['intro'], crystals: Crystals) {
  if (look === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const photos = stage.querySelector<HTMLElement>('#photos')!;
  const overlay = document.createElement('div');
  overlay.className = 'intro intro-' + look;
  overlay.setAttribute('aria-hidden', 'true');
  stage.classList.add('intro-on');

  if (look === 'crystal') {
    overlay.innerHTML = `<div class="intro-load"><span class="label">Edinburgh · Christmas 2026</span>
      <div class="intro-meter"><span class="intro-bar"><i></i></span><span class="intro-pct">0%</span></div></div>`;
    stage.append(overlay);
    photos.style.clipPath = 'circle(0% at 50% 44%)';
    const bar = overlay.querySelector<HTMLElement>('.intro-bar i')!, pct = overlay.querySelector<HTMLElement>('.intro-pct')!;
    let shown = -1;
    crystals.grow({
      x: stage.clientWidth / 2, y: stage.clientHeight * 0.44, r: stage.clientHeight * 0.24,
      grow: 3600, hold: 650, delay: 250, loading: true,
      onProgress: p => {
        const value = Math.round(p * 100);
        if (value === shown) return;
        shown = value; pct.textContent = value + '%'; bar.style.transform = `scaleX(${p})`;
      },
      onShatter: () => {
        overlay.classList.add('loaded');
        iris(photos, 0.5, 0.44, () => {});
        window.setTimeout(() => reveal(stage, overlay), 900);
      },
    });
    return;
  }

  overlay.innerHTML = `<canvas class="intro-frost"></canvas><div class="intro-count">
    <span class="label">Edinburgh · Christmas 2026</span>
    <div><span class="label">Loading</span><span class="intro-num">0</span></div></div>`;
  stage.append(overlay);
  const canvas = overlay.querySelector<HTMLCanvasElement>('canvas')!;
  const count = overlay.querySelector<HTMLElement>('.intro-num')!;
  const start = () => {
    const frost = createFrost(canvas, stage.querySelector<HTMLImageElement>('.slide.is-active img'));
    const LOAD = 3400, WIPE = 1500, began = performance.now();
    let last: { x: number; y: number } | null = null;
    const step = (t: number) => {
      const e = t - began, W = canvas.clientWidth, H = canvas.clientHeight;
      if (e < LOAD) {
        const p = loadCurve(e / LOAD);
        count.textContent = String(Math.round(p * 100));
        frost.draw(Math.min(1, p * 1.05));
      } else if (e < LOAD + WIPE) {
        if (!overlay.classList.contains('wiping')) { overlay.classList.add('wiping'); count.textContent = '100'; }
        const u = (e - LOAD) / WIPE, ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const point = { x: (-0.12 + 1.24 * ease) * W, y: H * (0.6 + 0.12 * Math.sin(ease * Math.PI * 1.5)) };
        const rad = H * 0.2, prev = last ?? point, n = Math.max(1, Math.ceil(Math.hypot(point.x - prev.x, point.y - prev.y) / (rad * 0.25)));
        for (let i = 1; i <= n; i++) frost.wipe(prev.x + (point.x - prev.x) * i / n, prev.y + (point.y - prev.y) * i / n, rad);
        last = point;
        frost.draw(1);
      } else {
        frost.draw(1);
        reveal(stage, overlay);
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  // Frost is drawn over a blurred copy of the first photo, so wait for it briefly.
  const first = stage.querySelector<HTMLImageElement>('.slide.is-active img');
  if (first && !first.complete) {
    const go = () => { first.removeEventListener('load', go); clearTimeout(fallback); start(); };
    const fallback = window.setTimeout(go, 1500);
    first.addEventListener('load', go);
  } else start();
}
