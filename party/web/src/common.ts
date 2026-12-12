import type { State } from './types';

export const labels: Record<State, string> = {
  new: 'Received', accepted: 'Accepted', making: 'Making', ready: 'Ready to collect',
  served: 'Served', rejected: 'Declined', cancelled: 'Cancelled', needs_change: 'Change requested',
};

export const active = new Set<State>(['new', 'accepted', 'making', 'ready', 'needs_change']);

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function api<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  const response = await fetch('/party/api' + path, {
    method, cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(9000),
    headers: method === 'GET' ? undefined : {
      'Content-Type': 'application/json', 'X-Party-Request': '1',
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    const detail = problem.detail;
    const field = Array.isArray(detail) ? detail[0]?.loc?.at(-1) : null;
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

export function poll(refresh: () => Promise<void>, interval = 3000) {
  let timer = 0;
  const tick = async () => {
    try { await refresh(); }
    finally { timer = window.setTimeout(tick, document.hidden ? 13000 : interval); }
  };
  timer = window.setTimeout(tick, interval);
  window.addEventListener('pagehide', () => clearTimeout(timer), { once: true });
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
