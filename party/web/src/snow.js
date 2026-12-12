const SNOW_STYLES = {
  gentle:  { n: 200, r: [0.8, 5],   vy: [18, 90],   wind: 14 },
  flurry:  { n: 380, r: [0.7, 2.6], vy: [220, 520], wind: 300 },
  bokeh:   { n: 40,  r: [14, 60],   vy: [6, 22],    wind: 8 },
  crystal: { n: 70,  r: [7, 22],    vy: [24, 70],   wind: 12 }
};
const snowEngine = {
  canvas: null, raf: null, flakes: [], k: 1, cfg: null, sp: null, last: 0,
  sprites() {
    if (this.sp) return this.sp;
    const mk = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d')); return c; };
    const soft = mk(64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    const bokeh = mk(128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,240,.5)'); r.addColorStop(0.72, 'rgba(255,250,240,.38)'); r.addColorStop(0.88, 'rgba(255,250,240,.58)'); r.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = r; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill(); });
    const crystal = [0, 1, 2].map((v) => mk(96, (g) => {
      g.translate(48, 48); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineCap = 'round'; g.lineWidth = 2.4; g.shadowColor = 'rgba(255,255,255,.8)'; g.shadowBlur = 6;
      const br = v === 0 ? [[-14, 8], [-26, 10]] : v === 1 ? [[-18, 12], [-30, 7]] : [[-12, 6], [-22, 11], [-32, 6]];
      for (let i = 0; i < 6; i++) {
        g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -40);
        br.forEach(([y, l]) => { g.moveTo(0, y); g.lineTo(-l * 0.7, y - l * 0.7); g.moveTo(0, y); g.lineTo(l * 0.7, y - l * 0.7); });
        g.stroke(); g.restore();
      }
      g.beginPath(); g.arc(0, 0, 3.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
    }));
    return (this.sp = { soft, bokeh, crystal });
  },
  start(settings, preview = false) {
    this.stop();
    if (!settings.enabled) return;
    const c = this.canvas;
    // Keep the snow buffer within a 4K image even when Chrome reports
    // retina density for a large viewport. The flakes scale in CSS pixels.
    const bufferLimit = Math.sqrt((3840 * 2160) / Math.max(1, c.clientWidth * c.clientHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2, bufferLimit);
    c.width = Math.max(1, Math.round(c.clientWidth * dpr)); c.height = Math.max(1, Math.round(c.clientHeight * dpr));
    this.k = preview ? 0.4 : c.height / 1080;
    const style = SNOW_STYLES[settings.style] ? settings.style : 'gentle';
    this.cfg = Object.assign({ style }, SNOW_STYLES[style]);
    this.sprites();
    const n = Math.round(this.cfg.n * (settings.density || 100) / 100 * (preview ? 0.26 : 1));
    this.flakes = Array.from({ length: n }, () => this.flake(true));
    this.last = performance.now();
    let start = this.last;
    let total = 0, frames = 0;
    const loop = (time) => {
      if (!c.isConnected) return;
      const ms = time - this.last;
      this.last = time;
      if (!document.hidden) {
        this.draw(Math.min(0.05, ms / 1000), time / 1000);
        total += ms;
        frames++;
      }
      if (time - start > 5000) {
        if (!preview && frames > 30 && total / frames > 20 && this.flakes.length > n / 4) {
          this.flakes.length = Math.ceil(this.flakes.length / 2);
        }
        start = time;
        total = frames = 0;
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; },
  flake(anywhere) {
    const c = this.canvas, k = this.k, f = this.cfg, d = Math.random(), lerp = (a, b, x) => a + (b - a) * x;
    const x0 = f.style === 'flurry' && !anywhere ? -0.4 : -0.1;
    return {
      x: (x0 + Math.random() * 1.2) * c.width,
      y: anywhere ? Math.random() * c.height : -40 * k - Math.random() * 80 * k,
      d, r: lerp(f.r[0], f.r[1], f.style === 'bokeh' ? Math.random() : d * d) * k,
      vy: lerp(f.vy[0], f.vy[1], d) * k, ph: Math.random() * 6.28, fq: 0.3 + Math.random() * 0.8,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.8, sp: Math.floor(Math.random() * 3), a: 0.35 + d * 0.6
    };
  },
  draw(dt, time) {
    const c = this.canvas, g = c.getContext('2d'), f = this.cfg, k = this.k, S = this.sp;
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    const gust = f.wind * k * (0.75 + 0.35 * Math.sin(time * 0.35) + 0.15 * Math.sin(time * 1.9));
    const sway = f.style === 'flurry' ? 0.3 : 1;
    for (const p of this.flakes) {
      const vx = gust * (0.4 + p.d * 0.8) + Math.sin(time * p.fq + p.ph) * 18 * k * sway;
      p.x += vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y - p.r * 3 > c.height || p.x < -c.width * 0.45 || p.x > c.width * 1.15) { Object.assign(p, this.flake(false)); continue; }
      if (f.style === 'flurry') {
        g.globalAlpha = p.a * 0.85; g.strokeStyle = '#ffffff'; g.lineWidth = p.r; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - vx * 0.035, p.y - p.vy * 0.035); g.stroke();
      } else if (f.style === 'bokeh') {
        g.globalAlpha = 0.1 + p.d * 0.22; g.drawImage(S.bokeh, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (f.style === 'crystal') {
        g.globalAlpha = 0.55 + p.d * 0.45; g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.drawImage(S.crystal[p.sp], -p.r, -p.r, p.r * 2, p.r * 2); g.restore();
      } else {
        g.globalAlpha = p.a; const s = p.r * 2.6; g.drawImage(S.soft, p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    g.globalAlpha = 1;
  }
};

export function createSnow(canvas) {
  return { ...snowEngine, canvas };
}

export function previewSnow(canvas) {
  const preview = createSnow(canvas);
  preview.start({ enabled: true, style: canvas.dataset.snowPreview, density: 100 }, true);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    preview.draw(0, 0);
    preview.stop();
  }
}
