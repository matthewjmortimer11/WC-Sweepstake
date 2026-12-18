import type { State } from './types';

export const labels: Record<State, string> = {
  new: 'Received', accepted: 'Accepted', making: 'Making', ready: 'On its way',
  served: 'Served', rejected: 'Declined', cancelled: 'Cancelled', needs_change: 'Change requested',
};

export const active = new Set<State>(['new', 'accepted', 'making', 'ready', 'needs_change']);

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function timeoutSignal(ms: number): AbortSignal | undefined {
  // iOS 15 and older Safari have no AbortSignal.timeout.
  if (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal) return AbortSignal.timeout(ms);
  if (typeof AbortController === 'undefined') return undefined;
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

/** Random id that also works on Safari before 15.4 (no crypto.randomUUID). */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function api<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  const response = await fetch('/christmas/api' + path, {
    method, cache: 'no-store', credentials: 'same-origin', signal: timeoutSignal(9000),
    headers: method === 'GET' ? undefined : {
      'Content-Type': 'application/json', 'X-Party-Request': '1',
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    const detail = problem.detail;
    const field = Array.isArray(detail) ? detail[0]?.loc?.slice(-1)[0] : null;
    const message = typeof detail === 'string' ? detail
      : field === 'label' ? 'Enter a short name for the order.'
      : response.status === 422 ? 'Check the entered values and try again.'
      : 'The bar could not be reached. Try again shortly.';
    throw new ApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export function escape(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!
  ));
}

export function element<T extends Element = HTMLElement>(parent: ParentNode, selector: string): T {
  const node = parent.querySelector<T>(selector);
  if (!node) throw new Error('Missing party element ' + selector);
  return node;
}

export function message(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Connection lost. Try again when you’re back online.';
}

export function poll(refresh: () => Promise<void>, interval: number | (() => number) = 3000) {
  let timer = 0;
  let suspended = false;
  let refreshing = false;
  let wakePending = false;
  const base = () => typeof interval === 'function' ? interval() : interval;
  const delay = () => document.hidden ? Math.max(base(), 13000) : base();

  function schedule(ms: number) {
    window.clearTimeout(timer);
    if (!suspended) timer = window.setTimeout(() => { void tick(); }, ms);
  }

  async function tick() {
    if (suspended) return;
    if (refreshing) { wakePending = true; return; }
    refreshing = true;
    try { await refresh(); }
    finally {
      refreshing = false;
      const next = wakePending && !document.hidden ? 0 : delay();
      wakePending = false;
      schedule(next);
    }
  }

  function wake() { if (!document.hidden) schedule(0); }
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  window.addEventListener('pagehide', () => { suspended = true; window.clearTimeout(timer); });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    suspended = false;
    schedule(0);
  });
  schedule(delay());
}

export function setFeedback(node: HTMLElement, text: string, error = false) {
  node.textContent = text;
  node.classList.toggle('error', error);
}

export function safeId(value: string) {
  return encodeURIComponent(value);
}

export function useStorage<T>(kind: 'sessionStorage' | 'localStorage', key: string, next?: T): T | null {
  try {
    const storage = window[kind];
    if (next === null) storage.removeItem(key);
    else if (next !== undefined) storage.setItem(key, JSON.stringify(next));
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch { return null; }
}

export function setBusy(button: HTMLButtonElement, busy: boolean) {
  button.disabled = busy;
  button.setAttribute('aria-busy', String(busy));
}
