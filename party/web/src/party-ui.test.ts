import { describe, expect, it } from 'vitest';
import { longestWaiting, progressIndex, trackLength, trackVersion, waitText } from './party-ui';

describe('order progress', () => {
  it('follows the normal path and stops for declined orders', () => {
    expect(progressIndex('new')).toBe(0);
    expect(progressIndex('ready')).toBe(3);
    expect(progressIndex('served')).toBe(4);
    expect(progressIndex('needs_change')).toBe(-1);
    expect(progressIndex('rejected')).toBe(-1);
  });
});

describe('host waiting times', () => {
  const now = Date.parse('2026-12-24T23:30:00Z');
  it('reads plainly', () => {
    expect(waitText('2026-12-24T23:29:40Z', now)).toBe('Just now');
    expect(waitText('2026-12-24T23:18:00Z', now)).toBe('12 min');
    expect(waitText('2026-12-24T22:05:00Z', now)).toBe('1 h 25 min');
    expect(waitText('not a date', now)).toBe('Just now');
  });
  it('flags the longest wait only when there is a queue', () => {
    const order = (id: string, created: string, state: 'new' | 'making' | 'ready' = 'new') => ({ id, created, state });
    expect(longestWaiting([order('a', '2026-12-24T23:00:00Z')])).toBeNull();
    expect(longestWaiting([order('a', '2026-12-24T23:10:00Z'), order('b', '2026-12-24T23:01:00Z', 'making')])).toBe('b');
    expect(longestWaiting([order('a', '2026-12-24T23:10:00Z'), order('b', '2026-12-24T23:01:00Z', 'ready')])).toBeNull();
  });
});

describe('song versions', () => {
  it('names the version from the track and album', () => {
    expect(trackVersion('Silver Lanterns - Live at the Usher Hall')).toEqual(['Live']);
    expect(trackVersion('Silver Lanterns (Acoustic)')).toEqual(['Acoustic']);
    expect(trackVersion('Silver Lanterns - 2011 Remaster')).toEqual(['Remastered']);
    expect(trackVersion('Silver Lanterns', 'Live from Edinburgh')).toEqual(['Live']);
    expect(trackVersion('Silver Lanterns', 'Winter Rooms')).toEqual([]);
    expect(trackVersion('Live Forever', 'Definitely Maybe')).toEqual([]);
  });
  it('formats track length', () => {
    expect(trackLength(222000)).toBe('3:42');
    expect(trackLength(65400)).toBe('1:05');
    expect(trackLength(undefined)).toBe('');
  });
});
