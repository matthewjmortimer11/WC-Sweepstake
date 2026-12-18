import { ApiError, active, element, escape, labels, message, setBusy, setFeedback, useStorage, uuid } from './common';
import { icon } from './icons';
import { progressIndex, progressSteps } from './party-ui';
import type { Draft, Drink, Line, Order } from './types';

type Pending = { key: string; path: string; draft: Draft; scope?: string | null };
type Basket = { scope: string; items: Line[] };
type Edit = { path: string; revision: number };

export function receiptItems(order: Order): string {
  return `<ul>${order.items.map(line => `
    <li>${line.quantity} × ${escape(line.name)}
      ${line.selected.length ? `<div class="small">${escape(line.selected.join(' · '))}</div>` : ''}
    </li>`).join('')}</ul>`;
}

export function orderProgress(order: Order): string {
  const current = progressIndex(order.state);
  if (current < 0) return '';
  return `<ol class="order-progress" aria-label="Order progress">${progressSteps.map(([, label], index) => {
    const state = index < current ? 'done' : index === current ? 'now' : '';
    return `<li class="${state}"${state === 'now' ? ' aria-current="step"' : ''}><span class="step-dot">${index < current ? icon('check') : ''}</span><span>${label}</span></li>`;
  }).join('')}</ol>`;
}

export function statePill(order: Order): string {
  return `<span class="pill ${order.state}">${labels[order.state]}</span>`;
}

export function isActive(order: Order) {
  return active.has(order.state);
}

export class Composer {
  lines: Line[] = [];
  defaultName = '';
  hideKnownName = false;
  rememberName?: (name: string) => void;
  browse?: () => void;
  needsReceiptCheck = false;
  private menu: Drink[] = [];
  private version = 1;
  private max = 3;
  private edit?: Edit;
  private label = '';
  private note = '';
  private pending: Pending | null;
  private busy = false;

  constructor(
    private dialog: HTMLDialogElement,
    private endpoint: string,
    private send: (draft: Draft, pending: Pending, edit?: Edit) => Promise<Order>,
    private updated: () => void,
    private complete: (order: Order) => void,
    private scope?: string | null,
    restoreLegacy = false,
  ) {
    const saved = useStorage<Pending>('sessionStorage', this.storageKey);
    const legacy = saved && saved.scope === undefined && restoreLegacy;
    this.pending = saved && (saved.scope === scope || legacy) ? { ...saved, scope } : null;
    if (saved && !this.pending) {
      this.needsReceiptCheck = true;
      useStorage('sessionStorage', this.storageKey, null);
    } else if (legacy) useStorage('sessionStorage', this.storageKey, this.pending);
    if (scope) this.lines = this.readBasket();
    if (this.pending) {
      this.lines = this.pending.draft.items;
      this.label = this.pending.draft.label;
      this.note = this.pending.draft.note;
    }
    dialog.addEventListener('cancel', event => { if (this.busy) event.preventDefault(); });
  }

  private get storageKey() { return 'wheesht-party-pending:' + this.endpoint; }
  private get basketKey() { return 'wheesht-party-cart:' + this.endpoint; }

  private readBasket(): Line[] {
    if (!this.scope) return [];
    const saved = useStorage<Basket>('sessionStorage', this.basketKey);
    if (saved?.scope === this.scope && Array.isArray(saved.items)) return saved.items;
    useStorage('sessionStorage', this.basketKey, null);
    return [];
  }

  private saveBasket() {
    if (this.scope && !this.edit) {
      useStorage('sessionStorage', this.basketKey, this.lines.length ? { scope: this.scope, items: this.lines } : null);
    }
  }
  get total() { return this.lines.reduce((total, line) => total + line.quantity, 0); }
  get checking() { return this.pending !== null; }
  get editing() { return this.edit !== undefined; }

  sync(menu: Drink[], version: number, max: number) {
    this.menu = menu;
    this.version = version;
    this.max = max;
  }

  startEdit(order: Order) {
    if (this.pending) return this.cart();
    this.edit = { path: this.endpoint + '/' + order.id, revision: order.revision };
    this.lines = order.items.map(({ drink, quantity, choices }) => ({ drink, quantity, choices }));
    this.label = order.label;
    this.note = order.note;
    this.updated();
    this.cart();
  }

  cancelEdit() {
    if (!this.edit || this.busy) return;
    this.edit = undefined;
    this.lines = this.readBasket();
    this.note = '';
    this.dialog.close();
    this.updated();
  }

  private show(markup: string) {
    this.dialog.innerHTML = markup;
    element(this.dialog, '[data-close]').addEventListener('click', () => this.dialog.close());
    if (!this.dialog.open) this.dialog.showModal();
  }

  choose(drink: Drink, index?: number) {
    if (this.pending) return this.cart();
    if (!drink.available) return;
    const line = index === undefined ? undefined : this.lines[index];
    const remaining = this.max - this.total + (line?.quantity ?? 0);
    const options = drink.groups.map(group => {
      const open = group.choices.filter(choice => choice.available);
      const picked = line?.choices[group.id] ?? (group.required && open.length === 1 ? open[0].id : '');
      const chip = (value: string, label: string, available = true, note = '') => `
        <label class="choice-chip${available ? '' : ' unavailable'}">
          <input type="radio" name="${escape(group.id)}" value="${escape(value)}" ${picked === value ? 'checked' : ''}
            ${available ? '' : 'disabled'} ${group.required ? 'required' : ''}>
          <span>${escape(label)}${note ? ` <small>${note}</small>` : ''}</span>
        </label>`;
      return `<fieldset class="choice-group">
        <legend>${escape(group.label)} <small>${group.required ? 'Choose one' : 'Optional'}</small></legend>
        <div class="choice-chips">
          ${group.required ? '' : chip('', 'No preference')}
          ${group.choices.map(choice => chip(choice.id, choice.label, choice.available, choice.available ? '' : 'Sold out')).join('')}
        </div>
      </fieldset>`;
    }).join('');
    const quantity = Math.max(1, Math.min(line?.quantity ?? 1, remaining));
    const stepper = `<div class="quantity-field">
        <span id="quantity-label">Quantity</span>
        <div class="stepper" role="group" aria-labelledby="quantity-label">
          <button type="button" class="step" data-step="-1" aria-label="One fewer">${icon('minus')}</button>
          <output aria-live="polite">${quantity}</output>
          <button type="button" class="step" data-step="1" aria-label="One more">${icon('plus')}</button>
        </div>
        <input type="hidden" name="quantity" value="${quantity}">
      </div>
      <p class="small quantity-limit" hidden>Up to ${this.max} ${this.max === 1 ? 'drink' : 'drinks'} per order.</p>`;
    this.show(`
      <form class="stack">
        <div class="split"><p class="eyebrow">${escape(drink.category)}</p><button type="button" class="btn icon" data-close aria-label="Close">×</button></div>
        <h2 id="dialog-title">${escape(drink.name)}</h2>
        <p class="muted">${escape(drink.description)}</p>
        ${remaining > 0 ? `${options}${stepper}
          <button class="btn primary">${line ? 'Save item' : 'Add to order'}</button>` : `<p>You can order up to ${this.max} drinks at a time.</p><button type="button" class="btn" data-cart>Review order</button>`}
        ${line && remaining > 0 ? '<button class="btn quiet" type="button" data-cart>Back to order</button>' : ''}
      </form>`);
    this.dialog.querySelector('[data-cart]')?.addEventListener('click', () => this.cart());
    const amount = this.dialog.querySelector<HTMLInputElement>('input[name=quantity]');
    const drawAmount = () => {
      if (!amount) return;
      const value = Number(amount.value);
      element(this.dialog, '.stepper output').textContent = String(value);
      element<HTMLButtonElement>(this.dialog, '[data-step="-1"]').disabled = value <= 1;
      element<HTMLButtonElement>(this.dialog, '[data-step="1"]').disabled = value >= remaining;
      element<HTMLElement>(this.dialog, '.quantity-limit').hidden = value < remaining;
    };
    for (const step of this.dialog.querySelectorAll<HTMLButtonElement>('[data-step]')) {
      step.addEventListener('click', () => {
        if (!amount) return;
        amount.value = String(Math.max(1, Math.min(remaining, Number(amount.value) + Number(step.dataset.step))));
        drawAmount();
      });
    }
    drawAmount();
    if (line) element(this.dialog, '[data-close]').addEventListener('click', () => this.cart());
    element(this.dialog, 'form').addEventListener('submit', event => {
      event.preventDefault();
      const typed = new FormData(event.currentTarget as HTMLFormElement);
      const choices: Record<string, string> = {};
      for (const group of drink.groups) {
        const choice = String(typed.get(group.id) || '');
        if (choice) choices[group.id] = choice;
      }
      const next = { drink: drink.id, quantity: Number(typed.get('quantity')), choices };
      if (index === undefined) this.lines.push(next);
      else this.lines.splice(index, 1, next);
      this.saveBasket();
      this.updated();
      if (line) this.cart();
      else this.dialog.close();
    });
  }

  cart() {
    const lines = this.lines.map((line, i) => {
      const drink = this.menu.find(item => item.id === line.drink);
      const options = Object.entries(line.choices).map(([id, key]) => ({
        key, choice: drink?.groups.find(group => group.id === id)?.choices.find(choice => choice.id === key),
      }));
      const choices = options.map(({ key, choice }) => choice?.label ?? key);
      const unavailable = !drink?.available ? 'Drink unavailable'
        : options.some(({ choice }) => !choice?.available) ? 'Selected option unavailable' : '';
      return `<li class="row"><div>${line.quantity} × ${escape(drink?.name ?? line.drink)}
        <div class="small">${escape([...choices, unavailable].filter(Boolean).join(' · '))}</div></div>
        ${this.pending ? '' : `<div class="flow item-actions">
          ${drink?.available ? `<button type="button" class="btn quiet" data-edit-line="${i}" aria-label="Edit ${escape(drink.name)}">${icon('pencil')}Edit</button>` : ''}
          <button type="button" class="btn quiet" data-remove="${i}" aria-label="Remove ${escape(drink?.name ?? 'drink')}">${icon('trash')}Remove</button></div>`}</li>`;
    }).join('');
    const name = this.pending?.draft.label || (this.edit ? this.label : this.defaultName || this.label);
    const nameField = this.hideKnownName && name && (this.defaultName || this.pending || this.edit)
      ? `<input type="hidden" name="label" value="${escape(name)}">`
      : `<label>Name for the order <input name="label" maxlength="30" autocomplete="nickname" value="${escape(name)}" required ${this.pending ? 'readonly' : ''}></label>`;
    this.show(`
      <form class="stack">
        <div class="split"><p class="eyebrow">Your order</p><button type="button" class="btn icon" data-close aria-label="Close">×</button></div>
        <h2 id="dialog-title">${this.pending ? 'Check your order' : this.edit ? 'Update your order' : 'Review your order'}</h2>
        <ul class="order-list stack">${lines || '<li>Choose a drink from the menu.</li>'}</ul>
        ${this.total > 0 ? `
          ${nameField}
          <label>Quick note <span class="small">Optional · shared with the host</span>
            <textarea name="note" rows="2" maxlength="200" ${this.pending ? 'readonly' : ''}>${escape(this.note)}</textarea>
          </label>
          <p class="feedback" role="status">${this.pending ? 'The last submission didn’t return a receipt. Check it again before placing a new order.' : ''}</p>
          <button class="btn primary" type="submit">${this.pending ? 'Check submission' : this.edit ? 'Save changes' : 'Place order'}</button>` : ''}
        ${this.browse && !this.pending ? '<button class="btn quiet" type="button" data-browse>Add another drink</button>' : ''}
        ${this.edit ? '<button class="btn quiet" type="button" data-cancel-edit>Stop editing</button>' : ''}
      </form>`);
    // Closing the receipt sheet ends an edit, so the next drink starts a fresh order.
    if (this.edit) element(this.dialog, '[data-close]').addEventListener('click', () => this.cancelEdit());
    const form = element<HTMLFormElement>(this.dialog, 'form');
    const capture = () => {
      const values = new FormData(form);
      this.label = String(values.get('label') ?? this.label);
      this.note = String(values.get('note') ?? this.note);
    };
    form.addEventListener('input', capture);
    for (const button of this.dialog.querySelectorAll<HTMLButtonElement>('[data-remove]')) {
      button.addEventListener('click', () => {
        capture();
        this.lines.splice(Number(button.dataset.remove), 1);
        this.saveBasket();
        this.updated();
        this.cart();
      });
    }
    for (const button of this.dialog.querySelectorAll<HTMLButtonElement>('[data-edit-line]')) {
      button.addEventListener('click', () => {
        capture();
        const index = Number(button.dataset.editLine);
        const drink = this.menu.find(item => item.id === this.lines[index]?.drink);
        if (drink?.available) this.choose(drink, index);
      });
    }
    this.dialog.querySelector('[data-browse]')?.addEventListener('click', () => {
      capture();
      this.dialog.close();
      this.browse?.();
    });
    this.dialog.querySelector('[data-cancel-edit]')?.addEventListener('click', () => this.cancelEdit());
    form.addEventListener('submit', async event => {
      event.preventDefault();
      capture();
      const button = element<HTMLButtonElement>(form, 'button[type=submit]');
      const feedback = element<HTMLElement>(form, '.feedback');
      this.label = this.label.trim();
      if (!this.label) {
        setFeedback(feedback, 'Enter your name for this order.', true);
        return;
      }
      if (!this.edit && !this.pending) this.rememberName?.(this.label);
      const draft = { menuVersion: this.version, label: this.label, note: this.note, items: this.lines };
      if (!this.edit && !this.pending) {
        this.pending = { key: uuid(), path: this.endpoint, draft, scope: this.scope };
        useStorage('sessionStorage', this.storageKey, this.pending);
      }
      const pending = this.pending ?? { key: '', path: this.endpoint, draft };
      this.busy = true;
      setBusy(button, true);
      for (const action of form.querySelectorAll<HTMLButtonElement>('button[type=button]')) action.disabled = true;
      setFeedback(feedback, 'Checking with the bar…');
      try {
        const order = await this.send(draft, pending, this.edit);
        this.pending = null;
        useStorage('sessionStorage', this.storageKey, null);
        const wasEdit = this.edit !== undefined;
        this.edit = undefined;
        this.lines = wasEdit ? this.readBasket() : [];
        this.saveBasket();
        this.note = '';
        this.dialog.close();
        this.updated();
        this.complete(order);
      } catch (error) {
        const definitive = error instanceof ApiError && error.status < 500 && error.status !== 429;
        if (definitive) {
          this.pending = null;
          useStorage('sessionStorage', this.storageKey, null);
          if (this.edit && error.status === 409) {
            this.edit = undefined;
            this.lines = this.readBasket();
            this.note = '';
          }
          this.updated();
          this.cart();
          setFeedback(element(this.dialog, '.feedback'), message(error), true);
        } else {
          this.updated();
          this.cart();
          setFeedback(element(this.dialog, '.feedback'),
            this.edit ? 'Your changes need checking. Reopen your receipt.' : 'No receipt yet. Check this submission when your connection returns.', true);
        }
      } finally { this.busy = false; }
    });
  }
}
