import { describe, expect, it, vi } from 'vitest';
import { defaults, isMenuOpen, nextOpening, validateSettings, withQuery } from './settings';

describe('display schedule', () => {
  it('opens and closes on the clock, including a half minute boundary', () => {
    vi.useFakeTimers();
    try {
      for (const [minute, second, open] of [
        [29, 59, false], [30, 0, true], [32, 29, true], [32, 30, false],
      ] as const) {
        vi.setSystemTime(new Date(2026, 11, 13, 18, minute, second));
        expect(isMenuOpen(new Date(), defaults.menu)).toBe(open);
      }
    } finally { vi.useRealTimers(); }
  });
  it('respects always and off, and wraps the next opening at local midnight', () => {
    const now = new Date(2026, 11, 13, 23, 59);
    expect(isMenuOpen(now, { ...defaults.menu, mode: 'always' })).toBe(true);
    expect(isMenuOpen(now, { ...defaults.menu, mode: 'off' })).toBe(false);
    expect(nextOpening(now, defaults.menu)).toEqual(new Date(2026, 11, 14));
  });
});

describe('display settings', () => {
  it('preserves valid settings and falls back for invalid fields separately', () => {
    const result = validateSettings({
      menu: { mode: 'always', everyMinutes: 5, openForMinutes: 6 },
      snow: { enabled: false, style: 'melted', density: 180 },
      photos: { everyMinutes: 0 }, accent: 'gold', showQr: false,
    });
    expect(result.menu).toEqual({ mode: 'always', everyMinutes: 5, openForMinutes: 2.5 });
    expect(result.snow).toEqual({ enabled: false, style: 'gentle', density: 180 });
    expect(result.photos).toEqual(defaults.photos);
    expect(result.accent).toBe(defaults.accent);
    expect(result.showQr).toBe(false);
    expect(result.spotifyDisplay).toBe('5');
    expect(result.quizLayout).toBe('centre');
    expect(validateSettings({ quizLayout: 'feature' }).quizLayout).toBe('feature');
    expect(validateSettings({ quizLayout: 'huge' }).quizLayout).toBe('centre');
  });
  it('keeps song and snow limits in range', () => {
    expect(validateSettings({}).songs).toEqual({ perGuest: 5, resetMinutes: 30 });
    expect(validateSettings({ songs: { perGuest: 12, resetMinutes: 0 } }).songs).toEqual({ perGuest: 12, resetMinutes: 0 });
    expect(validateSettings({ songs: { perGuest: 50, resetMinutes: 7 } }).songs).toEqual({ perGuest: 5, resetMinutes: 30 });
    expect(validateSettings({ guestSnow: { enabled: false, cooldown: 7 } }).guestSnow).toEqual({ enabled: false, cooldown: 45 });
  });
  it('defaults older screens to one order and accepts up to four', () => {
    expect(validateSettings({}).tvOrderLimit).toBe(1);
    expect(validateSettings({ tvOrderLimit: 4 }).tvOrderLimit).toBe(4);
    expect(validateSettings({ tvOrderLimit: 5 }).tvOrderLimit).toBe(1);
  });

  it('persists disabled carousel photos and ignores stale and duplicate IDs', () => {
    expect(validateSettings({ photos: { everyMinutes: 5, hidden: ['calton-hill-snow', 'bad', 'calton-hill-snow'] } }).photos)
      .toEqual({ everyMinutes: 5, hidden: ['calton-hill-snow'] });
  });

  it('applies only recognised query overrides', () => {
    const query = new URLSearchParams('menu=off&snow=off&snowStyle=crystal&photoMinutes=1&accent=%23a9d3c4&button=off');
    expect(withQuery(defaults, query)).toMatchObject({
      menu: { mode: 'off' }, snow: { enabled: false, style: 'crystal' },
      photos: { everyMinutes: 1 }, accent: '#a9d3c4', showDrinksButton: false,
    });
  });
});
