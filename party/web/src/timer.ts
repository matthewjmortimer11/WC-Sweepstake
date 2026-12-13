import type { OrderService, PartyTimer } from './types';

export function secondsLeft(timer: PartyTimer, now = Date.now()): number {
  return timer.endsAt ? Math.max(0, Math.ceil((Date.parse(timer.endsAt) - now) / 1000)) : timer.remaining;
}

export function timerText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes + ':' + String(seconds % 60).padStart(2, '0');
}

export function lastOrdersClock(data: OrderService, now: number) {
  const ends = data.lastOrdersUntil ? Date.parse(data.lastOrdersUntil) : 0;
  const remaining = Math.max(0, Math.ceil((ends - now) / 1000));
  const ended = Boolean(ends && now >= ends);
  return { remaining, ended, state: data.state === 'open' && ended ? 'paused' as const : data.state };
}
