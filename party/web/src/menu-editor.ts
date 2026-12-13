import { api, element, escape, message, setBusy, setFeedback } from './common';
import { alcoholTypes } from './types';
import type { Choice, Drink, HostData } from './types';

const key = () => crypto.randomUUID().slice(0, 16);

export class MenuEditor {
  private draft: Drink[];
  private revision: number;
  private changed = false;
  private stale = false;
  private spirits = new Set<string>();
  private query = '';
  private pendingAlcohol = new Map<string, string>();

  constructor(private root: HTMLElement, private endpoint: string, data: HostData,
              private refresh: () => Promise<void>) {
    this.draft = structuredClone(data.menu);
    this.revision = data.menuVersion;
    this.render();
  }

  sync(data: HostData) {
    if (data.menuVersion === this.revision) return;
    if (this.changed) {
      this.stale = true;
      setFeedback(element(this.root, '.menu-feedback'), 'This menu changed elsewhere. Reload the published menu to continue.', true);
    } else {
      this.draft = structuredClone(data.menu);
      this.revision = data.menuVersion;
      this.stale = false;
      this.render();
    }
  }

  private render(open?: string) {
    this.root.innerHTML = `
      <form class="menu-editor stack">
        <div class="split"><h2>Drinks list</h2><div class="flow">
          <button class="btn" type="button" data-add-drink>Add drink</button>
          <button class="btn" type="button" data-add-spirit>Add spirit</button>
        </div></div>
        <datalist id="alcohol-labels">${this.alcoholLabels().map(label => `<option value="${escape(label)}"></option>`).join('')}</datalist>
        <p class="small">Menu changes appear on the guest page and TV when you publish.</p>
        <input type="search" data-menu-search aria-label="Find a menu item" placeholder="Find a menu item" value="${escape(this.query)}">
        <p class="small" data-no-menu-results hidden>No drinks match that search.</p>
        <div class="stack">${this.draft.map((drink, i) => this.card(drink, i, open)).join('')}</div>
        <p class="feedback menu-feedback" role="status"></p>
        <div class="flow"><button class="btn primary" type="submit">Publish menu</button>
        <button class="btn quiet" type="button" data-reload>Reload published menu</button></div>
      </form>`;
    const form = element<HTMLFormElement>(this.root, 'form');
    const feedback = element<HTMLElement>(form, '.menu-feedback');
    const search = element<HTMLInputElement>(form, '[data-menu-search]');
    const filter = (keepOpen = false) => {
      const query = this.query.trim().toLowerCase();
      let visible = 0;
      for (const card of form.querySelectorAll<HTMLDetailsElement>('[data-drink]')) {
        const drink = this.draft.find(item => item.id === card.dataset.drink);
        if (!drink) continue;
        card.hidden = !(keepOpen && card.dataset.drink === open) && ![drink.name, drink.category, drink.description, ...(drink.alcohols ?? [])]
          .some(value => value.toLowerCase().includes(query));
        if (!card.hidden) visible++;
      }
      element<HTMLElement>(form, '[data-no-menu-results]').hidden = visible > 0 || !query;
    };
    search.addEventListener('input', () => { this.query = search.value; filter(); });
    filter(true);

    form.addEventListener('invalid', event => {
      const card = (event.target as HTMLElement).closest<HTMLDetailsElement>('details');
      if (card) { card.hidden = false; card.open = true; }
    }, true);
    form.addEventListener('input', event => {
      const field = event.target as HTMLInputElement | HTMLTextAreaElement;
      const drink = this.draft.find(d => d.id === field.closest<HTMLElement>('[data-drink]')?.dataset.drink);
      if (!drink) return;
      if (field.hasAttribute('data-custom-alcohol')) {
        this.pendingAlcohol.set(drink.id, field.value);
        this.changed = true;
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
        case 'available': drink.available = checked; break;
        case 'group-label': if (group) group.label = field.value; break;
        case 'required': if (group) group.required = checked; break;
        case 'choice-label': if (choice) choice.label = field.value; break;
        case 'choice-available': if (choice) choice.available = checked; break;
        default: return;
      }
      this.changed = true;
    });

    form.addEventListener('keydown', event => {
      const field = event.target as HTMLElement;
      if (event.key !== 'Enter' || !field.matches('[data-custom-alcohol], [data-menu-search]')) return;
      event.preventDefault();
      field.closest('fieldset')?.querySelector<HTMLButtonElement>('[data-add-alcohol]')?.click();
    });
    form.addEventListener('click', async event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[type=button]');
      if (!button) return;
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
      if ('addAlcohol' in button.dataset) {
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
      setBusy(button, true);
      try {
        const drinks = this.draft.map(drink => this.spirits.has(drink.id) && !drink.alcohols?.length
          ? { ...drink, alcohols: [drink.name.trim().slice(0, 40)] } : drink);
        const result = await api<{ menuVersion: number }>(this.endpoint + '/menu', 'PUT', {
          drinks, revision: this.revision,
        });
        const addedSpirits = this.spirits.size > 0;
        this.spirits.clear();
        this.pendingAlcohol.clear();
        this.draft = drinks;
        this.revision = result.menuVersion;
        this.changed = false;
        if (addedSpirits) {
          this.render(form.querySelector<HTMLElement>('[data-drink][open]')?.dataset.drink);
          setFeedback(element(this.root, '.menu-feedback'), 'Menu published.');
        }
        for (const card of form.querySelectorAll<HTMLElement>('details[data-drink]')) {
          const drink = this.draft.find(d => d.id === card.dataset.drink);
          if (!drink) continue;
          element(card, 'summary').textContent = drink.name + (drink.available ? '' : ' · Sold out');
        }
        setFeedback(feedback, 'Menu published.');
        await this.refresh();
      } catch (error) { setFeedback(feedback, message(error), true); }
      finally { setBusy(button, false); }
    });
  }

  private alcoholLabels() {
    return [...new Map([...alcoholTypes, ...this.draft.flatMap(drink => drink.alcohols ?? [])]
      .map(label => [label.toLowerCase(), label])).values()].sort((a, b) => a.localeCompare(b));
  }

  private newChoice(): Choice { return { id: key(), label: '', available: true }; }

  private card(drink: Drink, i: number, open?: string) {
    return `<details class="panel" data-drink="${drink.id}" ${open === drink.id ? 'open' : ''}>
      <summary>${escape(drink.name || 'New drink')}${drink.available ? '' : ' · Sold out'}</summary>
      <div class="stack">
        <div class="form-grid">
          <label>Name <input data-field="name" value="${escape(drink.name)}" maxlength="80" required></label>
          <label>Category <input data-field="category" value="${escape(drink.category)}" maxlength="80" required></label>
        </div>
        <label>Ingredients <textarea data-field="description" maxlength="200" rows="2">${escape(drink.description)}</textarea></label>
        <div class="form-grid">
          <label>Served <input data-field="serve" value="${escape(drink.serve)}" maxlength="24"></label>
          <label class="check"><input data-field="available" type="checkbox" ${drink.available ? 'checked' : ''}>Available to order</label>
        </div>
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
          </div>`).join('')}
          <div class="flow"><button class="btn" type="button" data-add-choice>Add choice</button><button class="btn quiet" type="button" data-delete-group>Remove group</button></div>
        </fieldset>`).join('')}
        <div class="flow"><button class="btn" type="button" data-add-group>Add option group</button>
        <button class="btn quiet" type="button" data-move="-1" ${i === 0 ? 'disabled' : ''}>Move up</button>
        <button class="btn quiet" type="button" data-move="1" ${i === this.draft.length - 1 ? 'disabled' : ''}>Move down</button>
        <button class="btn quiet danger" type="button" data-delete-drink>Remove drink</button></div>
      </div>
    </details>`;
  }
}
