import { api, element, escape, message, setBusy, setFeedback } from './common';
import type { StockMenu } from './types';

type Need = { label: string; optional: boolean; pantry: boolean; have: string[]; ok: boolean };
type Row = { id: string; name: string; section: string; method: string; needs: Need[]; missing: string[];
  onMenu: boolean; status: 'ready' | 'short' | 'far' };
type StockType = { id: string; label: string; type: string; set: boolean };
type Library = { total: number; ready: Row[]; short: Row[]; shortCount: number; results: Row[]; sections: string[];
  stock: StockType[]; types: { id: string; label: string; group: string }[]; revision: number };
type View = 'ready' | 'short' | 'types';
type Brought = { id: string; name: string; kind: string; brand: string; quantity: number; finished: boolean; left: number | null };
type HostBring = { bottles: Brought[]; fresh: { bottle: string; name: string; brand: string; drinks: { id: string; name: string }[] }[] };

/** The drink library on the host's Drinks tab: what the house can pour right now, and one tap to put it on the menu. */
export class LibraryPanel {
  private lib: Library | null = null;
  private view: View = 'ready';
  private query = '';
  private section = '';
  private picked = new Set<string>();
  private loadedKey = '';
  private busy = false;
  private searchTimer = 0;
  private bring: HostBring = { bottles: [], fresh: [] };
  private dismissed = new Set<string>(JSON.parse(sessionStorage.getItem('party-fresh-dismissed') ?? '[]') as string[]);

  constructor(private root: HTMLElement, private endpoint: string, private refresh: () => Promise<void>) {
    root.className = 'panel library';
    root.innerHTML = `
      <div class="library-fresh" data-library-fresh hidden></div>
      <details data-library-open open>
        <summary><span class="library-title">Drink library</span><span class="pill" data-library-count>Loading</span></summary>
        <div class="stack library-body">
          <p class="small">Every drink a home bar can pour. It checks your stock list, so add a bottle and the drinks it opens up appear here.</p>
          <div class="library-tabs" role="tablist">
            <button type="button" class="btn" role="tab" data-view="ready">Can make</button>
            <button type="button" class="btn" role="tab" data-view="short">One away</button>
            <button type="button" class="btn" role="tab" data-view="types">Your bottles</button>
          </div>
          <input type="search" data-library-search placeholder="Search, e.g. negroni" aria-label="Search the drink library">
          <div class="library-sections" data-library-sections></div>
          <div data-library-list class="library-list"></div>
          <div class="library-bar" data-library-bar hidden>
            <span data-library-picked></span>
            <button type="button" class="btn quiet" data-library-clear>Clear</button>
            <button type="button" class="btn primary" data-library-add>Add to menu</button>
          </div>
          <p class="feedback" role="status" data-library-feedback></p>
        </div>
      </details>`;
    const details = element<HTMLDetailsElement>(root, '[data-library-open]');
    details.addEventListener('toggle', () => { if (details.open) void this.load(true); });
    root.addEventListener('click', event => this.click(event));
    root.addEventListener('change', event => this.change(event));
    const search = element<HTMLInputElement>(root, '[data-library-search]');
    search.addEventListener('input', () => {
      window.clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => { this.query = search.value.trim(); void this.load(true); }, 250);
    });
  }

  /** Called on every host refresh; reloads only when the stock or recipes have moved. */
  sync(data: StockMenu) {
    const key = JSON.stringify([data.recipeRevision, data.ingredients]);
    if (key === this.loadedKey) return;
    this.loadedKey = key;
    void this.load(false);
  }

  private async load(force: boolean) {
    if (this.busy && !force) return;
    try {
      const q = this.query ? '?q=' + encodeURIComponent(this.query) : '';
      [this.lib, this.bring] = await Promise.all([api<Library>(this.endpoint + '/library' + q),
        api<HostBring>(this.endpoint + '/bring')]);
      for (const id of [...this.picked]) {
        if (!this.lib.ready.some(row => row.id === id && !row.onMenu)) this.picked.delete(id);
      }
      this.paint();
    } catch (error) {
      setFeedback(element(this.root, '[data-library-feedback]'), message(error), true);
    }
  }

  private rows(): Row[] {
    const lib = this.lib;
    if (!lib) return [];
    if (this.query) return lib.results;
    const rows = this.view === 'ready' ? lib.ready : this.view === 'short' ? lib.short : [];
    return this.section ? rows.filter(row => row.section === this.section) : rows;
  }

  private paintFresh() {
    const box = element(this.root, '[data-library-fresh]');
    const onMenu = new Set(this.lib?.ready.filter(row => row.onMenu).map(row => row.id));
    const fresh = this.bring.fresh.map(row => ({ ...row, drinks: row.drinks.filter(drink => !onMenu.has(drink.id)) }))
      .filter(row => row.drinks.length && !this.dismissed.has(row.bottle));
    box.hidden = !fresh.length;
    box.innerHTML = fresh.map(row => `<div class="fresh-card">
      <div><strong>${escape(row.name)} brought ${escape(row.brand)}</strong>
        <small>It opens up ${row.drinks.length === 1 ? escape(row.drinks[0].name) : `${row.drinks.length} drinks: ${escape(row.drinks.slice(0, 3).map(drink => drink.name).join(', '))}${row.drinks.length > 3 ? '…' : ''}`}</small></div>
      <div class="flow"><button type="button" class="btn quiet" data-fresh-skip="${escape(row.bottle)}">Not now</button>
        <button type="button" class="btn" data-fresh-pick="${escape(row.bottle)}">Choose</button>
        <button type="button" class="btn primary" data-fresh-add="${escape(row.bottle)}">Add ${row.drinks.length === 1 ? 'it' : 'all ' + row.drinks.length}</button></div>
    </div>`).join('');
    return fresh;
  }

  private paint() {
    const lib = this.lib;
    if (!lib) return;
    this.paintFresh();
    const fresh = lib.ready.filter(row => !row.onMenu).length;
    element(this.root, '[data-library-count]').textContent = `${lib.ready.length} you can make`;
    for (const tab of this.root.querySelectorAll<HTMLButtonElement>('[data-view]')) {
      const view = tab.dataset.view as View;
      const selected = !this.query && view === this.view;
      tab.setAttribute('aria-selected', String(selected));
      tab.classList.toggle('primary', selected);
      tab.textContent = view === 'ready' ? `Can make · ${lib.ready.length}` : view === 'short' ? `One away · ${lib.shortCount}` : 'Your bottles';
    }
    const sections = element(this.root, '[data-library-sections]');
    const pool = this.view === 'ready' ? lib.ready : lib.short;
    const present = lib.sections.filter(name => pool.some(row => row.section === name));
    sections.hidden = Boolean(this.query) || this.view === 'types' || present.length < 2;
    sections.innerHTML = ['', ...present].map(name =>
      `<button type="button" class="chip" data-section="${escape(name)}" aria-pressed="${name === this.section}">${escape(name || 'All')}</button>`).join('');
    const list = element(this.root, '[data-library-list]');
    if (!this.query && this.view === 'types') list.innerHTML = this.bottles(lib);
    else {
      const rows = this.rows();
      const empty = this.query ? 'No drinks match that search.'
        : this.view === 'ready' ? 'Nothing yet. Add bottles and mixers to your stock list.' : 'Nothing is one bottle away.';
      const groups = [...new Set(rows.map(row => row.section))];
      list.innerHTML = rows.length ? groups.map(group => `
        <h3 class="library-group">${escape(group)}</h3>
        ${rows.filter(row => row.section === group).map(row => this.row(row)).join('')}`).join('')
        : `<p class="small">${empty}</p>`;
      if (!this.query && this.view === 'ready' && fresh) {
        list.insertAdjacentHTML('afterbegin', `<button type="button" class="btn quiet library-all" data-library-all>Pick all ${this.section ? 'shown' : fresh} not on the menu</button>`);
      }
    }
    this.paintBar();
  }

  private row(row: Row): string {
    const ready = row.status === 'ready';
    const needs = row.needs.filter(need => !need.pantry).map(need => {
      const have = need.have.length ? need.have.join(' or ') : need.label;
      const mark = need.ok ? 'has' : need.optional ? 'extra' : 'missing';
      return `<span class="need ${mark}">${escape(need.ok ? have : need.label)}${need.optional && !need.ok ? ' (optional)' : ''}</span>`;
    }).join('');
    const state = row.onMenu ? '<span class="pill">On the menu</span>'
      : ready ? '' : `<span class="pill need-pill">Needs ${escape(row.missing.join(', '))}</span>`;
    const pick = ready && !row.onMenu
      ? `<input type="checkbox" data-pick="${escape(row.id)}" ${this.picked.has(row.id) ? 'checked' : ''} aria-label="Pick ${escape(row.name)}">`
      : '<span class="library-spacer"></span>';
    return `<div class="library-row${row.onMenu ? ' on-menu' : ''}">
      <label class="library-pick">${pick}<span><strong>${escape(row.name)}</strong> ${state}</span></label>
      <div class="library-needs">${needs}</div>
      <details class="library-method"><summary>How to make it</summary><p>${escape(row.method)}</p></details>
    </div>`;
  }

  private bottles(lib: Library): string {
    const groups = [...new Set(lib.types.map(type => type.group))];
    const options = (selected: string) => `<option value=""${selected ? '' : ' selected'}>Not a drink ingredient</option>` +
      groups.map(group => `<optgroup label="${escape(group)}">${lib.types.filter(type => type.group === group).map(type =>
        `<option value="${escape(type.id)}"${type.id === selected ? ' selected' : ''}>${escape(type.label)}</option>`).join('')}</optgroup>`).join('');
    const rows = [...lib.stock].sort((a, b) => a.label.localeCompare(b.label)).map(item => `
      <div class="stock-row library-type">
        <div><strong>${escape(item.label)}</strong><small>${item.set ? 'Set by you' : item.type ? 'Our guess' : 'Not recognised'}</small></div>
        <select data-type-for="${escape(item.id)}" aria-label="What ${escape(item.label)} counts as">${options(item.type)}</select>
      </div>`).join('');
    const brought = this.bring.bottles.map(row => `<div class="stock-row">
        <div><strong>${escape(row.brand)}</strong><small>${escape(row.name)} · ${row.quantity} · ${row.finished ? 'finished' : row.left === null ? 'on the bar' : row.left + ' left'}</small></div>
        <button type="button" class="btn quiet" data-remove-bottle="${escape(row.id)}" aria-label="Remove ${escape(row.brand)} from ${escape(row.name)}">Remove</button>
      </div>`).join('');
    return `${brought ? `<h3 class="library-group">Brought by guests</h3>${brought}<h3 class="library-group">Everything in stock</h3>` : ''}
      <p class="small">How the library reads your stock list. A spiced rum also counts as rum, a prosecco as sparkling wine. Fix any wrong guess here.</p>
      ${rows || '<p class="small">Your stock list is empty.</p>'}`;
  }

  private paintBar() {
    const bar = element(this.root, '[data-library-bar]');
    bar.hidden = !this.picked.size;
    element(this.root, '[data-library-picked]').textContent = this.picked.size === 1 ? '1 drink picked' : `${this.picked.size} drinks picked`;
    element<HTMLButtonElement>(this.root, '[data-library-add]').textContent = this.picked.size === 1 ? 'Add it to the menu' : `Add ${this.picked.size} to the menu`;
  }

  private click(event: Event) {
    const target = event.target as HTMLElement;
    const tab = target.closest<HTMLButtonElement>('[data-view]');
    if (tab) {
      this.view = tab.dataset.view as View;
      this.section = '';
      if (this.query) {
        this.query = '';
        element<HTMLInputElement>(this.root, '[data-library-search]').value = '';
        void this.load(true);
      } else this.paint();
      return;
    }
    const chip = target.closest<HTMLButtonElement>('[data-section]');
    if (chip) { this.section = chip.dataset.section ?? ''; this.paint(); return; }
    if (target.closest('[data-library-all]')) {
      for (const row of this.rows()) if (row.status === 'ready' && !row.onMenu) this.picked.add(row.id);
      this.paint();
      return;
    }
    if (target.closest('[data-library-clear]')) { this.picked.clear(); this.paint(); return; }
    const add = target.closest<HTMLButtonElement>('[data-library-add]');
    if (add) { void this.add(add); return; }
    const fresh = target.closest<HTMLButtonElement>('[data-fresh-skip], [data-fresh-pick], [data-fresh-add]');
    if (fresh) { void this.freshAction(fresh); return; }
    const remove = target.closest<HTMLButtonElement>('[data-remove-bottle]');
    if (remove) void this.removeBottle(remove);
  }

  private async freshAction(button: HTMLButtonElement) {
    const id = button.dataset.freshSkip ?? button.dataset.freshPick ?? button.dataset.freshAdd ?? '';
    const row = this.bring.fresh.find(item => item.bottle === id);
    this.dismissed.add(id);
    sessionStorage.setItem('party-fresh-dismissed', JSON.stringify([...this.dismissed]));
    if (!row || button.dataset.freshSkip !== undefined) { this.paint(); return; }
    const onMenu = new Set(this.lib?.ready.filter(item => item.onMenu).map(item => item.id));
    const ids = row.drinks.map(drink => drink.id).filter(drinkId => !onMenu.has(drinkId));
    if (button.dataset.freshPick !== undefined) {
      for (const drinkId of ids) this.picked.add(drinkId);
      this.view = 'ready';
      element<HTMLDetailsElement>(this.root, '[data-library-open]').open = true;
      this.paint();
      return;
    }
    this.picked = new Set(ids);
    await this.add(button);
  }

  private async removeBottle(button: HTMLButtonElement) {
    setBusy(button, true);
    try {
      this.bring = await api<HostBring>(`${this.endpoint}/bring/${encodeURIComponent(button.dataset.removeBottle ?? '')}`, 'DELETE');
      setFeedback(element(this.root, '[data-library-feedback]'), 'Removed. Anything it made is off the menu.');
    } catch (error) {
      setFeedback(element(this.root, '[data-library-feedback]'), message(error), true);
    }
    await this.refresh();
    await this.load(true);
  }

  private change(event: Event) {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLInputElement && target.dataset.pick) {
      if (target.checked) this.picked.add(target.dataset.pick);
      else this.picked.delete(target.dataset.pick);
      this.paintBar();
    } else if (target instanceof HTMLSelectElement && target.dataset.typeFor) {
      void this.setType(target);
    }
  }

  private async add(button: HTMLButtonElement) {
    if (!this.lib || !this.picked.size || this.busy) return;
    const feedback = element(this.root, '[data-library-feedback]');
    this.busy = true;
    setBusy(button, true);
    try {
      const result = await api<{ added: string[] }>(this.endpoint + '/library/add', 'POST',
        { revision: this.lib.revision, ids: [...this.picked] });
      this.picked.clear();
      const names = result.added;
      setFeedback(feedback, names.length === 1 ? `${names[0]} is on the menu.` : `${names.length} drinks added to the menu.`);
    } catch (error) {
      setFeedback(feedback, message(error), true);
    } finally {
      this.busy = false;
      setBusy(button, false);
    }
    await this.refresh();
    await this.load(true);
  }

  private async setType(select: HTMLSelectElement) {
    const feedback = element(this.root, '[data-library-feedback]');
    select.disabled = true;
    try {
      await api(this.endpoint + `/stock/ingredients/${encodeURIComponent(select.dataset.typeFor ?? '')}/type`, 'PUT',
        { type: select.value || null });
      setFeedback(feedback, 'Saved. The library has been rechecked.');
    } catch (error) {
      setFeedback(feedback, message(error), true);
    }
    select.disabled = false;
    await this.refresh();
    await this.load(true);
  }
}
