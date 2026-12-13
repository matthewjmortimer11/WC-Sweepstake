// A guest's "Make it snow": a heavier fall of soft flakes and slow-turning crystals across the TV.

type Flake = { x: number; y: number; vy: number; r: number; d: number; ph: number; fq: number; rot: number; vr: number; crystal: number; a: number };

export function createSnowBurst(canvas: HTMLCanvasElement, wind: () => number) {
  let flakes: Flake[] = [];
  let raf = 0;
  let last = 0;
  let started = 0;
  let ends = 0;
  let sprites: { soft: HTMLCanvasElement; crystals: HTMLCanvasElement[] } | null = null;

  function makeSprites() {
    if (sprites) return sprites;
    const make = (size: number, draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      draw(c.getContext('2d')!);
      return c;
    };
    const soft = make(64, g => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    });
    const crystals = [0, 1, 2].map(variant => make(96, g => {
      g.translate(48, 48);
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineCap = 'round'; g.lineWidth = 2.4;
      g.shadowColor = 'rgba(214,232,255,.9)'; g.shadowBlur = 7;
      const branches = variant === 0 ? [[-14, 8], [-26, 10]] : variant === 1 ? [[-18, 12], [-30, 7]] : [[-12, 6], [-22, 11], [-32, 6]];
      for (let arm = 0; arm < 6; arm++) {
        g.save(); g.rotate(arm * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -40);
        for (const [y, l] of branches) {
          g.moveTo(0, y); g.lineTo(-l * 0.7, y - l * 0.7); g.moveTo(0, y); g.lineTo(l * 0.7, y - l * 0.7);
        }
        g.stroke(); g.restore();
      }
      g.beginPath(); g.arc(0, 0, 3.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
    }));
    return (sprites = { soft, crystals });
  }

  function flake(k: number, above: boolean): Flake {
    const crystal = Math.random() < 0.22;
    const d = Math.random();
    return {
      x: (-0.1 + Math.random() * 1.2) * canvas.width,
      y: above ? -Math.random() * canvas.height * 0.9 - 30 * k : -30 * k - Math.random() * 60 * k,
      vy: (crystal ? 34 + d * 46 : 46 + d * 104) * k,
      r: (crystal ? 9 + d * 14 : 1.4 + d * d * 4.8) * k, d,
      ph: Math.random() * 6.28, fq: 0.25 + Math.random() * 0.7,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.7,
      crystal: crystal ? 1 + Math.floor(Math.random() * 3) : 0, a: 0.45 + d * 0.5,
    };
  }

  function draw(now: number) {
    const g = canvas.getContext('2d');
    if (!g) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const seconds = now / 1000;
    const k = canvas.height / 1080;
    const art = makeSprites();
    const gust = wind() * k * (0.75 + 0.35 * Math.sin(seconds * 0.35) + 0.15 * Math.sin(seconds * 1.9));
    // Fade the whole fall in over two seconds so it arrives like weather, not a switch.
    const arrive = Math.min(1, (now - started) / 2000);
    const spawning = now < ends;
    g.clearRect(0, 0, canvas.width, canvas.height);
    flakes = flakes.filter(f => {
      f.x += (gust * (0.5 + f.d) + Math.sin(seconds * f.fq + f.ph) * 26 * k) * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      if (f.y - f.r * 2 > canvas.height || f.x < -canvas.width * 0.3 || f.x > canvas.width * 1.3) {
        if (!spawning) return false;
        Object.assign(f, flake(k, false));
      }
      g.globalAlpha = f.a * arrive;
      if (f.crystal) {
        g.save(); g.translate(f.x, f.y); g.rotate(f.rot);
        g.drawImage(art.crystals[f.crystal - 1], -f.r, -f.r, f.r * 2, f.r * 2);
        g.restore();
      } else {
        const size = f.r * 2.6;
        g.drawImage(art.soft, f.x - size / 2, f.y - size / 2, size, size);
      }
      return true;
    });
    g.globalAlpha = 1;
    if (flakes.length) raf = requestAnimationFrame(draw);
    else { raf = 0; g.clearRect(0, 0, canvas.width, canvas.height); }
  }

  return {
    /** Snow hard for `ms`, then let the last flakes fall out of frame. */
    start(ms: number) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((3840 * 2160) / Math.max(1, w * h)));
      if (!raf) {
        canvas.width = Math.max(1, Math.round(w * ratio));
        canvas.height = Math.max(1, Math.round(h * ratio));
      }
      const now = performance.now();
      const k = canvas.height / 1080;
      if (!flakes.length) started = now;
      ends = Math.max(ends, now + ms);
      while (flakes.length < 340) flakes.push(flake(k, true));
      if (!raf) { last = now; raf = requestAnimationFrame(draw); }
    },
    get active() { return raf !== 0; },
  };
}
