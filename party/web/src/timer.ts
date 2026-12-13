import type { PartyTimer } from './types';

export function secondsLeft(timer: PartyTimer, now = Date.now()): number {
  return timer.endsAt ? Math.max(0, Math.ceil((Date.parse(timer.endsAt) - now) / 1000)) : timer.remaining;
}

export function timerText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes + ':' + String(seconds % 60).padStart(2, '0');
}
