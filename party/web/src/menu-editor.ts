import { active, api, element, escape, message, setBusy, setFeedback, uuid } from './common';
import { alcoholTypes } from './types';
import type { Choice, Drink, Order, StockMenu } from './types';

/** Open orders that a sold-out drink or ingredient would touch. */
export function ordersUsing(orders: Order[], menu: Drink[], kind: 'drinks' | 'ingredients', id: string): Order[] {
  return orders.filter(order => active.has(order.state) && order.items.some(item => {
    if (kind === 'drinks') return item.drink === id;
    const drink = menu.find(row => row.id === item.drink);
    if (!drink) return false;
    if (drink.stockIds?.includes(id)) return true;
    return Object.entries(item.choices).some(([group, choice]) =>
      drink.groups.find(row => row.id === group)?.choices.find(row => row.id === choice)?.stockIds?.includes(id));
  }));
}

const key = () => uuid().slice(0, 16);
type HouseUpdates = {
  revision: number; ingredients: string[];
  drinks: { id: string; name: string; category: string; description: string }[];
  options: { label: string; drinks: string[] }[];
  remove?: { id: string; name: string; reason: string }[];
};
const listWords = (items: string[]) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];

export class MenuEditor {
  private draft: Drink[];
  private revision: number;
  private changed = false;
  private stale = false;
  private publishing = false;
  private spirits = new Set<string>();
  private query = '';
  private pendingAlcohol = new Map<string, string>();
  private stock: StockMenu;
  private stockBusy = false;
  private stockListKey = '';
  private stockOptionsKey = '';
  private ingredientQuery = '';
  private form?: HTMLFormElement;
  private orders: Order[] = [];
  private house: HouseUpdates | null = null;
  private houseDismissed = false;
  private houseLoaded = -1;
  private armed = '';
  private armedNote = '';

  constructor(private root: HTMLElement, private endpoint: string, data: StockMenu,
              private refresh: () => Promise<void>) {
    this.stock = data;
    this.orders = ordersOf(data);
    this.draft = structuredClone(data.recipeMenu);
    this.revision = data.recipeRevision;
    this.render();
    void this.loadHouse();
  }

  private async loadHouse() {
    if (this.houseLoaded === this.stock.recipeRevision) return;
    this.houseLoaded = this.stock.recipeRevision;
    try { this.house = await api<HouseUpdates>(this.endpoint + '/menu/house-updates'); }
    catch { this.house = null; }
    this.paintHouse();
  }

  private paintHouse() {
    const panel = this.root.querySelector<HTMLElement>('[data-house-updates]');
    if (!panel) return;
    const house = this.house;
    const empty = !house || (!house.ingredients.length && !house.drinks.length && !house.options.length && !house.remove?.length);
    panel.hidden = empty || this.houseDismissed;
    if (panel.hidden || !house) return;
    const options = house.options.map(row => `the ${row.label} choice to ${row.drinks.length} ${row.drinks.length === 1 ? 'drink' : 'drinks'}`);
    panel.innerHTML = `
      <div class="split"><h3>New on the house menu</h3></div>
      ${house.ingredients.length ? `<p class="small">Adds ${escape(listWords(house.ingredients))} to your stock list.</p>` : ''}
      ${house.drinks.length ? `<fieldset class="house-drinks"><legend>Drinks to add</legend>${house.drinks.map(drink => `
        <label class="check"><input type="checkbox" name="house-drink" value="${escape(drink.id)}" checked>
          <span><strong>${escape(drink.name)}</strong><small>${escape(drink.category)}${drink.description ? ' · ' + escape(drink.description) : ''}</small></span></label>`).join('')}
      </fieldset>` : ''}
      ${options.length ? `<label class="check"><input type="checkbox" name="house-options" checked>Add ${escape(listWords(options))}</label>` : ''}
      ${house.remove?.length ? `<fieldset class="house-drinks"><legend>Take off the menu</legend>${house.remove.map(drink => `
        <label class="check"><input type="checkbox" name="house-remove" value="${escape(drink.id)}" checked>
          <span><strong>${escape(drink.name)}</strong><small>${escape(drink.reason)}</small></span></label>`).join('')}
      </fieldset>` : ''}
      <p class="small" data-house-blocked ${this.changed ? '' : 'hidden'}>Publish or reload your recipe edits first.</p>
      <p class="feedback" data-house-feedback role="status"></p>
      <div class="flow"><button class="btn primary" type="button" data-house-apply ${this.changed ? 'disabled' : ''}>Add to the menu</button>
      <button class="btn quiet" type="button" data-house-dismiss>Not now</button></div>`;
  }

  private async applyHouse(button: HTMLButtonElement) {
    const panel = button.closest<HTMLElement>('[data-house-updates]');
    if (!panel || !this.house || this.publishing || this.stockBusy) return;
    if (this.changed) {
      setFeedback(element(panel, '[data-house-feedback]'), 'Publish or reload your recipe edits first.', true);
      return;
    }
    const drinks = [...panel.querySelectorAll<HTMLInputElement>('input[name=house-drink]:checked')].map(input => input.value);
    const options = panel.querySelector<HTMLInputElement>('input[name=house-options]')?.checked ?? false;
    const remove = [...panel.querySelectorAll<HTMLInputElement>('input[name=house-remove]:checked')].map(input => input.value);
    setBusy(button, true);
    try {
      const result = await api<StockMenu>(this.endpoint + '/menu/house-updates', 'POST', { revision: this.house.revision, drinks, options, remove });
      const added = drinks.length;
      this.sync(result);
      setFeedback(element(this.root, '[data-stock-feedback]'), added
        ? `Added ${added} ${added === 1 ? 'drink' : 'drinks'} from the house menu.` : 'House menu updates added.');
      await this.refresh();
    } catch (error) {
      setFeedback(element(panel, '[data-house-feedback]'), message(error), true);
      setBusy(button, false);
    }
  }

  sync(data: StockMenu) {
    if (this.publishing || this.stockBusy) return;
    this.stock = data;
    void this.loadHouse();
    if ('orders' in data) this.orders = ordersOf(data);
    if (data.recipeRevision === this.revision) {
      this.paintTonight();
      this.paintStock();
    } else if (this.changed) {
      this.stale = true;
      this.paintTonight();
      this.paintStock();
      setFeedback(element(this.root, '.menu-feedback'), 'The recipes changed elsewhere. Reload the published menu before saving.', true);
    } else {
      this.draft = structuredClone(data.recipeMenu);
      this.revision = data.recipeRevision;
      this.stale = false;
      this.render();
    }
  }

  private async changeStock(path: string, method: 'PUT' | 'POST', body: unknown, resultMessage: string) {
    if (this.publishing || this.stockBusy) return false;
    const mounted = this.form;
    this.stockBusy = true;
    this.paintTonight();
    this.paintStock();
    let result: StockMenu | undefined;
    let feedback = resultMessage;
    try { result = await api<StockMenu>(this.endpoint + '/stock/' + path, method, body); }
    catch (error) { feedback = message(error); }
    this.stockBusy = false;
    if (mounted?.isConnected && mounted === this.form) {
      if (result) this.sync(result);
      else {
        this.paintTonight();
        this.paintStock();
      }
      setFeedback(element(this.root, '[data-stock-feedback]'), feedback, !result);
    }
    await this.refresh();
    return Boolean(result);
  }

  private async setTonight(available: boolean) {
    if (this.publishing || this.stockBusy) return;
    const mounted = this.form;
    this.stockBusy = true;
    this.paintTonight();
    let result: StockMenu | undefined;
    let feedback = available ? 'All drinks on for guests.' : 'Bar cleared. Tap drinks to put them back on.';
    try {
      result = await api<StockMenu>(this.endpoint + '/stock/drinks/availability', 'POST', { available });
    } catch (error) {
      feedback = message(error);
    }
    this.stockBusy = false;
    if (mounted?.isConnected && mounted === this.form) {
      if (result) this.sync(result);
      else this.paintTonight();
      setFeedback(element(this.root, '[data-stock-feedback]'), feedback, !result);
    }
    await this.refresh();
  }

  private paintPublishBar() {
    const bar = this.root.querySelector<HTMLElement>('[data-publish-bar]');
    if (bar) bar.hidden = !this.changed;
  }

  private paintTonight() {
    const panel = this.root.querySelector<HTMLElement>('[data-tonight-bar]');
    if (!panel) return;
    const tonight = [...this.stock.recipeMenu].sort((a, b) => a.name.localeCompare(b.name));
    const onTonight = tonight.filter(drink => drink.available).length;
    const copy = panel.querySelector('.small');
    if (copy) copy.textContent = `${onTonight} of ${tonight.length} on for guests. Tap a drink to put it on or take it off.`;
    const clear = panel.querySelector<HTMLButtonElement>('[data-tonight-clear]');
    const all = panel.querySelector<HTMLButtonElement>('[data-tonight-all]');
    if (clear) clear.disabled = !onTonight || this.stockBusy || this.publishing;
    if (all) all.disabled = !tonight.length || onTonight === tonight.length || this.stockBusy || this.publishing;
    for (const chip of panel.querySelectorAll<HTMLButtonElement>('[data-tonight-id]')) {
      const drink = tonight.find(row => row.id === chip.dataset.tonightId);
      if (!drink) continue;
      chip.setAttribute('aria-pressed', String(drink.available));
      chip.disabled = this.stockBusy || this.publishing;
    }
  }

  private paintStock() {
    const form = this.form;
    if (!form?.isConnected) return;
    const ingredients = [...this.stock.ingredients].sort((a, b) => a.label.localeCompare(b.label));
    const usage = new Map<string, number>();
    for (const drink of this.stock.recipeMenu) {
      const ids = new Set([...(drink.stockIds ?? []),
        ...drink.groups.flatMap(group => group.choices.flatMap(choice => choice.stockIds ?? []))]);
      for (const id of ids) usage.set(id, (usage.get(id) ?? 0) + 1);
    }
    const list = element(this.root, '[data-stock-list]');
    const query = this.ingredientQuery.trim().toLowerCase();
    const key = JSON.stringify([ingredients, [...usage], query, this.armed]);
    if (this.stockListKey !== key) {
      this.stockListKey = key;
      list.innerHTML = ingredients.filter(item => item.label.toLowerCase().includes(query)).map(item => {
        const count = usage.get(item.id) ?? 0;
        return `<div class="stock-row">
          <div><strong>${escape(item.label)}</strong>
          <small${this.armed === 'ingredients:' + item.id ? ' class="stock-warning"' : ''}>${this.armed === 'ingredients:' + item.id ? escape(this.armedNote)
            : (item.available ? 'In stock' : 'Sold out') + ' · ' + (count ? count + (count === 1 ? ' drink' : ' drinks') : 'No linked drinks')}</small></div>
          <button class="btn${item.available && this.armed !== 'ingredients:' + item.id ? ' quiet' : ''}" type="button" data-stock-toggle="ingredients" data-stock-id="${escape(item.id)}"
            aria-label="${item.available ? 'Mark ' + escape(item.label) + ' sold out' : 'Restore ' + escape(item.label)}">${!item.available ? 'Restore' : this.armed === 'ingredients:' + item.id ? 'Confirm sold out' : 'Mark sold out'}</button>
        </div>`;
      }).join('') || (query ? '<p class="small">No ingredients match that search.</p>'
        : '<p class="small">Add a bottle or mixer to start tracking stock.</p>');
    }
    const optionsKey = JSON.stringify(ingredients.map(item => [item.id, item.label]));
    if (this.stockOptionsKey !== optionsKey) {
      this.stockOptionsKey = optionsKey;
      for (const select of form.querySelectorAll<HTMLSelectElement>('[data-link-stock]')) {
        const drink = this.draft.find(row => row.id === select.closest<HTMLElement>('[data-drink]')?.dataset.drink);
        const group = drink?.groups.find(row => row.id === select.closest<HTMLElement>('[data-group]')?.dataset.group);
        const choice = group?.choices.find(row => row.id === select.closest<HTMLElement>('[data-choice]')?.dataset.choice);
        select.innerHTML = this.stockOptions((choice ?? drink)?.stockIds ?? []);
      }
    }
    for (const row of form.querySelectorAll<HTMLElement>('[data-menu-row]')) {
      const id = row.dataset.menuRow;
      const recipe = this.stock.recipeMenu.find(drink => drink.id === id);
      const available = this.stock.menu.find(drink => drink.id === id)?.available;
      const button = element<HTMLButtonElement>(row, '[data-stock-toggle]');
      button.hidden = !recipe;
      if (!recipe) continue;
      button.disabled = this.stockBusy || this.publishing;
      const armed = recipe.available && this.armed === 'drinks:' + recipe.id;
      button.textContent = armed ? 'Confirm sold out' : recipe.available ? 'Mark sold out' : 'Restore';
      button.classList.toggle('quiet', recipe.available && !armed);
      button.setAttribute('aria-label', recipe.available ? 'Mark ' + recipe.name + ' sold out' : 'Restore ' + recipe.name);
      element(row, '[data-drink-stock-label]').textContent = armed ? this.armedNote
        : recipe.available ? (available ? '' : 'Ingredient unavailable') : 'Sold out';
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-stock-list] button, [data-new-ingredient] button')) {
      button.disabled = this.stockBusy || this.publishing;
    }
  }

  private render(open?: string) {
    const stockOpen = this.root.querySelector<HTMLDetailsElement>('[data-ingredient-stock]')?.open ?? false;
    const ingredientText = this.root.querySelector<HTMLInputElement>('[data-new-ingredient] input')?.value ?? '';
    const stockMessage = this.root.querySelector<HTMLElement>('[data-stock-feedback]');
    const stockFeedback = stockMessage?.textContent ?? '';
    const stockError = stockMessage?.classList.contains('error') ?? false;
    this.stockListKey = '';
    this.stockOptionsKey = '';
    const tonight = [...this.stock.recipeMenu].sort((a, b) => a.name.localeCompare(b.name));
    const onTonight = tonight.filter(drink => drink.available).length;
    this.root.innerHTML = `
      <section class="panel stack tonight-bar" data-tonight-bar>
        <div class="split">
          <div>
            <h3>Tonight’s bar</h3>
            <p class="small">${onTonight} of ${tonight.length} on for guests. Tap a drink to put it on or take it off.</p>
          </div>
          <div class="flow">
            <button class="btn quiet" type="button" data-tonight-clear ${!onTonight || this.stockBusy ? 'disabled' : ''}>Clear all</button>
            <button class="btn" type="button" data-tonight-all ${onTonight === tonight.length || this.stockBusy ? 'disabled' : ''}>All on</button>
          </div>
        </div>
        <div class="tonight-grid" role="group" aria-label="Drinks for tonight">${tonight.length
          ? tonight.map(drink =>
            `<button type="button" class="tonight-chip" data-tonight-id="${escape(drink.id)}"
              aria-pressed="${drink.available}" ${this.stockBusy ? 'disabled' : ''}>${escape(drink.name)}</button>`).join('')
          : '<p class="small">No drinks on the list yet. Add some from the drink library above.</p>'}</div>
      </section>
      <section class="panel stack house-updates" data-house-updates hidden></section>
      <details class="panel ingredient-stock" data-ingredient-stock ${stockOpen ? 'open' : ''}>
        <summary>Ingredient stock</summary>
        <div class="stack">
          <input type="search" data-ingredient-search aria-label="Find an ingredient" placeholder="Find an ingredient" value="${escape(this.ingredientQuery)}">
          <div data-stock-list></div>
          <form class="spirit-control" data-new-ingredient>
            <label>New ingredient <input name="label" maxlength="80" required value="${escape(ingredientText)}" placeholder="e.g. Soda water"></label>
            <button class="btn" type="submit">Add ingredient</button>
          </form>
        </div>
      </details>
      <p data-stock-feedback class="feedback" role="status"></p>
      <form class="menu-editor stack">
        <div class="split"><h2>Drinks list</h2><div class="flow">
          <button class="btn" type="button" data-add-drink>Add drink</button>
          <button class="btn" type="button" data-add-spirit>Add spirit</button>
        </div></div>
        <datalist id="alcohol-labels">${this.alcoholLabels().map(label => `<option value="${escape(label)}"></option>`).join('')}</datalist>
        <p class="small">Stock switches take effect straight away. Publish to save changes to recipes.</p>
        <input type="search" data-menu-search aria-label="Find a menu item" placeholder="Find a menu item" value="${escape(this.query)}">
        <p class="small" data-no-menu-results hidden>No drinks match that search.</p>
        <div class="stack">${this.draft.map((drink, i) => this.card(drink, i, open)).join('')}</div>
        <p class="feedback menu-feedback" role="status"></p>
        <div class="flow menu-publish-inline"><button class="btn primary" type="submit">Publish menu</button>
        <button class="btn quiet" type="button" data-reload>Reload published menu</button></div>
      </form>
      <div class="menu-publish-bar" data-publish-bar ${this.changed ? '' : 'hidden'}>
        <span>Unsaved recipe edits</span>
        <button class="btn quiet" type="button" data-reload>Reload</button>
        <button class="btn primary" type="button" data-publish-sticky>Publish menu</button>
      </div>`;
    const form = element<HTMLFormElement>(this.root, '.menu-editor');
    this.form = form;
    this.paintHouse();
    element(this.root, '[data-house-updates]').addEventListener('click', event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!button) return;
      if ('houseDismiss' in button.dataset) { this.houseDismissed = true; this.paintHouse(); }
      else if ('houseApply' in button.dataset) void this.applyHouse(button);
    });
    this.root.querySelector<HTMLElement>('[data-publish-bar]')?.addEventListener('click', event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!button || this.publishing || this.stockBusy) return;
      if ('publishSticky' in button.dataset) {
        form.requestSubmit();
        return;
      }
      if ('reload' in button.dataset) {
        if (this.changed && !confirm('Discard the unsaved menu changes?')) return;
        this.changed = false;
        this.stale = false;
        this.revision = 0;
        this.spirits.clear();
        this.pendingAlcohol.clear();
        void this.refresh();
      }
    });
    element(this.root, '[data-tonight-bar]').addEventListener('click', event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!button || this.stockBusy || this.publishing) return;
      if ('tonightClear' in button.dataset) {
        void this.setTonight(false);
        return;
      }
      if ('tonightAll' in button.dataset) {
        void this.setTonight(true);
        return;
      }
      const id = button.dataset.tonightId;
      if (!id) return;
      const drink = this.stock.recipeMenu.find(row => row.id === id);
      if (!drink) return;
      void this.changeStock('drinks/' + id, 'PUT', { available: !drink.available, expected: drink.available },
        drink.name + (drink.available ? ' taken off for tonight.' : ' on for tonight.'));
    });
    setFeedback(element(this.root, '[data-stock-feedback]'), stockFeedback, stockError);
    this.paintStock();
    const ingredientPanel = element(this.root, '[data-ingredient-stock]');
    const ingredientSearch = element<HTMLInputElement>(ingredientPanel, '[data-ingredient-search]');
    ingredientSearch.addEventListener('input', () => {
      this.ingredientQuery = ingredientSearch.value;
      this.paintStock();
    });
    const addIngredient = element<HTMLFormElement>(ingredientPanel, 'form');
    addIngredient.addEventListener('submit', async event => {
      event.preventDefault();
      const input = element<HTMLInputElement>(addIngredient, 'input');
      const label = input.value.trim();
      if (!label) return;
      if (await this.changeStock('ingredients', 'POST', { label }, label + ' added.')) {
        const current = this.root.querySelector<HTMLInputElement>('[data-new-ingredient] input');
        if (current?.value.trim() === label) current.value = '';
      }
    });
    const stockClick = (event: Event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-stock-toggle]');
      if (!button || button.disabled) return;
      const id = button.dataset.stockId;
      const kind = button.dataset.stockToggle === 'ingredients' ? 'ingredients' : 'drinks';
      const current = kind === 'ingredients' ? this.stock.ingredients.find(row => row.id === id)?.available
        : this.stock.recipeMenu.find(row => row.id === id)?.available;
      const touched = current && id ? ordersUsing(this.orders, this.stock.recipeMenu, kind, id) : [];
      const armKey = kind + ':' + id;
      if (touched.length && this.armed !== armKey) {
        this.armed = armKey;
        const name = kind === 'ingredients' ? this.stock.ingredients.find(row => row.id === id)?.label
          : this.stock.recipeMenu.find(row => row.id === id)?.name;
        const list = touched.slice(0, 4).map(order => `#${order.number} ${order.label}`).join(', ') + (touched.length > 4 ? ' and more' : '');
        this.armedNote = `In ${touched.length === 1 ? 'an open order' : touched.length + ' open orders'}: ${list}`;
        setFeedback(element(this.root, '[data-stock-feedback]'), `${name} is ${this.armedNote.charAt(0).toLowerCase()}${this.armedNote.slice(1)}. Tap Confirm sold out to go ahead.`, true);
        this.stockListKey = '';
        this.paintStock();
        return;
      }
      this.armed = '';
      this.armedNote = '';
      if (button.dataset.stockToggle === 'ingredients') {
        const item = this.stock.ingredients.find(row => row.id === id);
        if (item) void this.changeStock('ingredients/' + item.id, 'PUT', { available: !item.available, expected: item.available },
          item.label + (item.available ? ' marked sold out.' : ' restored.'));
      } else {
        const item = this.stock.recipeMenu.find(row => row.id === id);
        if (item) void this.changeStock('drinks/' + item.id, 'PUT', { available: !item.available, expected: item.available },
          item.name + (item.available ? ' marked sold out.' : ' manual sold-out mark removed.'));
      }
    };
    ingredientPanel.addEventListener('click', stockClick);
    form.addEventListener('click', stockClick);
    const feedback = element<HTMLElement>(form, '.menu-feedback');
    const search = element<HTMLInputElement>(form, '[data-menu-search]');
    const filter = (keepOpen = false) => {
      const query = this.query.trim().toLowerCase();
      let visible = 0;
      for (const card of form.querySelectorAll<HTMLElement>('[data-menu-row]')) {
        const drink = this.draft.find(item => item.id === card.dataset.menuRow);
        if (!drink) continue;
        card.hidden = !(keepOpen && card.dataset.menuRow === open) && ![drink.name, drink.category, drink.description, ...(drink.alcohols ?? [])]
          .some(value => value.toLowerCase().includes(query));
        if (!card.hidden) visible++;
      }
      element<HTMLElement>(form, '[data-no-menu-results]').hidden = visible > 0 || !query;
    };
    search.addEventListener('input', () => { this.query = search.value; filter(); });
    filter(true);

    form.addEventListener('invalid', event => {
      const card = (event.target as HTMLElement).closest<HTMLDetailsElement>('details');
      const row = card?.closest<HTMLElement>('[data-menu-row]');
      if (row && card) { row.hidden = false; card.open = true; }
    }, true);
    form.addEventListener('input', event => {
      const field = event.target as HTMLInputElement | HTMLTextAreaElement;
      const drink = this.draft.find(d => d.id === field.closest<HTMLElement>('[data-drink]')?.dataset.drink);
      if (!drink) return;
      if (field.hasAttribute('data-custom-alcohol')) {
        this.pendingAlcohol.set(drink.id, field.value);
        this.changed = true;
        this.paintPublishBar();
        return;
      }
      const group = drink.groups.find(g => g.id === field.closest<HTMLElement>('[data-group]')?.dataset.group);
      const choice = group?.choices.find(c => c.id === field.closest<HTMLElement>('[data-choice]')?.dataset.choice);
      const checked = Boolean((field as HTMLInputElement).checked);
      switch (field.dataset.field) {
        case 'name': drink.name = field.value; break;
        case 'category': drink.category = field.value; break;
        case 'description': drink.description = field.value; break;
        case 'serve': drink.serve = field.value; break;
        case 'group-label': if (group) group.label = field.value; break;
        case 'required': if (group) group.required = checked; break;
        case 'choice-label': if (choice) choice.label = field.value; break;
        case 'choice-available': if (choice) choice.available = checked; break;
        default: return;
      }
      this.changed = true;
      this.paintPublishBar();
    });

    form.addEventListener('change', event => {
      const field = event.target as HTMLSelectElement;
      if (!field.matches('[data-link-stock]') || !field.value) return;
      const card = field.closest<HTMLElement>('[data-drink]');
      const drink = this.draft.find(row => row.id === card?.dataset.drink);
      if (!drink) return;
      const group = drink.groups.find(row => row.id === field.closest<HTMLElement>('[data-group]')?.dataset.group);
      const choice = group?.choices.find(row => row.id === field.closest<HTMLElement>('[data-choice]')?.dataset.choice);
      const target = choice ?? drink;
      target.stockIds = [...(target.stockIds ?? []), field.value];
      this.changed = true;
      this.render(drink.id);
    });

    form.addEventListener('keydown', event => {
      const field = event.target as HTMLElement;
      if (event.key !== 'Enter' || !field.matches('[data-custom-alcohol], [data-menu-search]')) return;
      event.preventDefault();
      field.closest('fieldset')?.querySelector<HTMLButtonElement>('[data-add-alcohol]')?.click();
    });
    form.addEventListener('click', async event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[type=button]');
      if (!button || button.dataset.stockToggle) return;
      if ('reload' in button.dataset) {
        if (this.changed && !confirm('Discard the unsaved menu changes?')) return;
        this.changed = false;
        this.stale = false;
        this.revision = 0;
        this.spirits.clear();
        this.pendingAlcohol.clear();
        await this.refresh();
        return;
      }
      if ('addDrink' in button.dataset || 'addSpirit' in button.dataset) {
        const id = key();
        const isSpirit = 'addSpirit' in button.dataset;
        if (isSpirit) this.spirits.add(id);
        const category = isSpirit ? 'Spirits & mixers' : '';
        this.draft.unshift({ id, name: '', category, description: '', serve: '', available: true, groups: [] });
        this.changed = true;
        this.render(id);
        this.root.querySelector<HTMLInputElement>(`[data-drink="${id}"] [data-field="name"]`)?.focus();
        return;
      }
      const card = button.closest<HTMLElement>('[data-drink]');
      const position = this.draft.findIndex(drink => drink.id === card?.dataset.drink);
      if (position < 0) return;
      const drink = this.draft[position];
      const groupId = button.closest<HTMLElement>('[data-group]')?.dataset.group;
      const group = drink.groups.find(g => g.id === groupId);
      if (button.dataset.unlinkStock) {
        const choice = group?.choices.find(row => row.id === button.closest<HTMLElement>('[data-choice]')?.dataset.choice);
        const target = choice ?? drink;
        target.stockIds = (target.stockIds ?? []).filter(id => id !== button.dataset.unlinkStock);
      } else if ('addAlcohol' in button.dataset) {
        const field = element<HTMLInputElement>(card!, '[data-custom-alcohol]');
        const name = field.value.trim();
        const selected = drink.alcohols ?? [];
        if (!name || name.length > 40 || selected.length >= 8) {
          field.setCustomValidity(!name ? 'Enter a spirit or alcohol name.' : 'Use up to eight alcohol names of 40 characters or fewer.');
          field.reportValidity();
          field.setCustomValidity('');
          return;
        }
        if (selected.some(label => label.toLowerCase() === name.toLowerCase())) {
          this.pendingAlcohol.delete(drink.id);
          field.value = '';
          field.focus();
          return;
        }
        const canonical = this.alcoholLabels().find(label => label.toLowerCase() === name.toLowerCase()) ?? name;
        drink.alcohols = [...selected, canonical];
        this.pendingAlcohol.delete(drink.id);
      } else if (button.dataset.removeAlcohol !== undefined) {
        drink.alcohols = (drink.alcohols ?? []).filter((_, index) => index !== Number(button.dataset.removeAlcohol));
      } else if (button.dataset.move) {
        const target = position + Number(button.dataset.move);
        if (target < 0 || target >= this.draft.length) return;
        [this.draft[target], this.draft[position]] = [this.draft[position], this.draft[target]];
      } else if ('deleteDrink' in button.dataset) {
        if (drink.name && !confirm(`Remove ${drink.name} from the published menu?`)) return;
        this.draft.splice(position, 1);
        this.spirits.delete(drink.id);
        this.pendingAlcohol.delete(drink.id);
      } else if ('addGroup' in button.dataset) {
        drink.groups.push({ id: key(), label: '', required: false, choices: [this.newChoice()] });
      } else if (group && 'addChoice' in button.dataset) {
        group.choices.push(this.newChoice());
      } else if (group && 'deleteGroup' in button.dataset) {
        drink.groups = drink.groups.filter(g => g.id !== group.id);
      } else if (group && 'deleteChoice' in button.dataset) {
        const id = button.closest<HTMLElement>('[data-choice]')?.dataset.choice;
        group.choices = group.choices.filter(c => c.id !== id);
        if (!group.choices.length) drink.groups = drink.groups.filter(g => g.id !== group.id);
      } else return;
      this.changed = true;
      this.render(drink.id);
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (this.publishing || this.stockBusy) return;
      const unadded = Array.from(form.querySelectorAll<HTMLInputElement>('[data-custom-alcohol]')).find(field => field.value.trim());
      if (unadded) {
        unadded.closest('fieldset')?.querySelector<HTMLButtonElement>('[data-add-alcohol]')?.click();
        setFeedback(element(this.root, '.menu-feedback'), 'Review the alcohol labels, then publish the menu.');
        return;
      }
      if (this.stale) {
        setFeedback(feedback, 'Reload the published menu and review your edits before saving.', true);
        return;
      }
      const button = element<HTMLButtonElement>(form, 'button[type=submit]');
      const openDrink = form.querySelector<HTMLElement>('[data-drink][open]')?.dataset.drink;
      setBusy(button, true);
      this.publishing = true;
      this.paintStock();
      form.inert = true;
      let saved = false;
      try {
        const drinks = this.draft.map(drink => this.spirits.has(drink.id) && !drink.alcohols?.length
          ? { ...drink, alcohols: [drink.name.trim().slice(0, 40)] } : drink);
        const result = await api<StockMenu>(this.endpoint + '/recipes', 'PUT', { drinks, revision: this.revision });
        this.stock = result;
        this.spirits.clear();
        this.pendingAlcohol.clear();
        this.draft = structuredClone(result.recipeMenu);
        this.revision = result.recipeRevision;
        this.changed = false;
        this.stale = false;
        saved = true;
        this.publishing = false;
        this.render(openDrink);
        setFeedback(element(this.root, '.menu-feedback'), 'Menu published.');
      } catch (error) {
        setFeedback(feedback, message(error), true);
      } finally {
        this.publishing = false;
        form.inert = false;
        setBusy(button, false);
        this.paintStock();
      }
      if (saved) await this.refresh();
    });
  }

  private alcoholLabels() {
    return [...new Map([...alcoholTypes, ...this.draft.flatMap(drink => drink.alcohols ?? [])]
      .map(label => [label.toLowerCase(), label])).values()].sort((a, b) => a.localeCompare(b));
  }

  private stockOptions(selected: string[]) {
    return '<option value="">Link an ingredient</option>' +
      this.stock.ingredients.filter(item => !selected.includes(item.id))
        .map(item => `<option value="${escape(item.id)}">${escape(item.label)}</option>`).join('');
  }

  private stockLinks(ids: string[] = [], choice = false) {
    const linked = this.stock.ingredients.filter(item => ids.includes(item.id));
    return `<div class="recipe-stock-links stack">
      ${linked.length ? `<div class="flow">${linked.map(item =>
        `<button type="button" class="btn spirit-label" data-unlink-stock="${escape(item.id)}" aria-label="Unlink ${escape(item.label)}">
          ${escape(item.label)} <span aria-hidden="true">×</span></button>`).join('')}</div>` : ''}
      <label>${choice ? 'Stock ingredient for this choice' : 'Stock ingredients required for this drink'}
        <select data-link-stock ${linked.length >= 12 ? 'disabled' : ''}>${this.stockOptions(ids)}</select>
      </label>
    </div>`;
  }

  private newChoice(): Choice { return { id: key(), label: '', available: true }; }

  private card(drink: Drink, i: number, open?: string) {
    return `<div class="stock-menu-row" data-menu-row="${escape(drink.id)}">
      <details class="panel" data-drink="${escape(drink.id)}" ${open === drink.id ? 'open' : ''}>
      <summary>${escape(drink.name || 'New drink')} <small data-drink-stock-label></small></summary>
      <div class="stack">
        <div class="form-grid">
          <label>Name <input data-field="name" value="${escape(drink.name)}" maxlength="80" required></label>
          <label>Category <input data-field="category" value="${escape(drink.category)}" maxlength="80" required></label>
        </div>
        <label>Ingredients <textarea data-field="description" maxlength="200" rows="2">${escape(drink.description)}</textarea></label>
        <div class="form-grid">
          <label>Served <input data-field="serve" value="${escape(drink.serve)}" maxlength="24"></label>
        </div>
        ${this.stockLinks(drink.stockIds)}
        <fieldset class="stack"><legend>Alcohol in this drink · used in stats</legend>
          ${drink.alcohols?.length ? `<div class="flow">${drink.alcohols.map((alcohol, index) =>
            `<button class="btn spirit-label" type="button" data-remove-alcohol="${index}" aria-label="Remove ${escape(alcohol)}">${escape(alcohol)} <span aria-hidden="true">×</span></button>`).join('')}</div>` : ''}
          <div class="spirit-control">
            <label>Spirit or alcohol name <input data-custom-alcohol list="alcohol-labels" maxlength="40" value="${escape(this.pendingAlcohol.get(drink.id))}" placeholder="e.g. Tequila"></label>
            <button class="btn" type="button" data-add-alcohol>Add label</button>
          </div>
        </fieldset>
        ${drink.groups.map(group => `<fieldset class="stack" data-group="${group.id}">
          <legend>Option group</legend>
          <label>Label <input data-field="group-label" value="${escape(group.label)}" maxlength="80" required></label>
          <label class="check"><input data-field="required" type="checkbox" ${group.required ? 'checked' : ''}>Require a choice</label>
          ${group.choices.map(choice => `<div class="option-group stack" data-choice="${choice.id}">
            <label>Choice <input data-field="choice-label" value="${escape(choice.label)}" maxlength="80" required></label>
            <div class="split"><label class="check"><input data-field="choice-available" type="checkbox" ${choice.available ? 'checked' : ''}>Available</label>
            <button class="btn quiet" type="button" data-delete-choice>Remove choice</button></div>
            ${this.stockLinks(choice.stockIds, true)}
          </div>`).join('')}
          <div class="flow"><button class="btn" type="button" data-add-choice>Add choice</button><button class="btn quiet" type="button" data-delete-group>Remove group</button></div>
        </fieldset>`).join('')}
        <div class="flow"><button class="btn" type="button" data-add-group>Add option group</button>
        <button class="btn quiet" type="button" data-move="-1" ${i === 0 ? 'disabled' : ''}>Move up</button>
        <button class="btn quiet" type="button" data-move="1" ${i === this.draft.length - 1 ? 'disabled' : ''}>Move down</button>
        <button class="btn quiet danger" type="button" data-delete-drink>Remove drink</button></div>
      </div>
    </details>
    <button class="btn quiet" type="button" data-stock-toggle="drinks" data-stock-id="${escape(drink.id)}" hidden></button>
    </div>`;
  }
}

function ordersOf(data: StockMenu): Order[] {
  return 'orders' in data && Array.isArray((data as { orders?: unknown }).orders) ? (data as { orders: Order[] }).orders : [];
}
