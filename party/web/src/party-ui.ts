import type { State } from './types';

// Pure helpers shared by the guest and host phones. Kept free of the DOM so they can be tested.

export const progressSteps: [State, string][] = [
  ['new', 'Received'], ['accepted', 'Accepted'], ['making', 'Making'], ['ready', 'On its way'],
];

/** Index of the current step, the step count once served, or -1 when the order is off the normal path. */
export function progressIndex(state: State): number {
  if (state === 'served') return progressSteps.length;
  return progressSteps.findIndex(([step]) => step === state);
}

/** Minutes an order has waited, as the host reads it. */
export function waitText(created: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(created)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + ' min';
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min`;
}

/** The waiting order that has been in the queue longest. Only meaningful with two or more waiting. */
export function longestWaiting<T extends { id: string; state: State; created: string }>(orders: T[]): string | null {
  const waiting = orders.filter(order => order.state === 'new' || order.state === 'accepted' || order.state === 'making');
  if (waiting.length < 2) return null;
  return waiting.reduce((oldest, order) => Date.parse(order.created) < Date.parse(oldest.created) ? order : oldest).id;
}

export function clockTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function trackLength(ms?: number | null): string {
  if (!ms || ms < 0) return '';
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const versionWords: [RegExp, string][] = [
  [/\blive\b/i, 'Live'], [/\bacoustic\b/i, 'Acoustic'], [/\bremaster(ed)?\b/i, 'Remastered'],
  [/\b(re)?mix\b|\bremix(ed)?\b/i, 'Remix'], [/\bradio edit\b|\bedit\b/i, 'Edit'],
  [/\binstrumental\b/i, 'Instrumental'], [/\bkaraoke\b/i, 'Karaoke'], [/\bdemo\b/i, 'Demo'],
  [/\bcover\b/i, 'Cover'], [/\b(christmas|xmas) version\b/i, 'Christmas version'],
];

/**
 * Words that tell two versions of the same song apart, read from the end of the track name
 * ("Song - Live at …", "Song (Acoustic)") and, for live recordings, the album name.
 */
export function trackVersion(name: string, album = ''): string[] {
  const extras = [
    ...name.split(/\s[-–]\s/).slice(1),
    ...[...name.matchAll(/[([]([^)\]]+)[)\]]/g)].map(match => match[1]),
  ].join(' ');
  const found = versionWords.filter(([pattern]) => pattern.test(extras)).map(([, label]) => label);
  if (!found.includes('Live') && /^live\b|\blive (at|from|in)\b|\(live\)/i.test(album)) found.unshift('Live');
  return [...new Set(found)].slice(0, 2);
}
