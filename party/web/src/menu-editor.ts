import { api, element, escape, message, setBusy, setFeedback } from './common';
import { alcoholTypes } from './types';
import type { Choice, Drink, HostData } from './types';

const key = () => crypto.randomUUID().slice(0, 16);

export class MenuEditor {
  private draft: Drink[];
  private revision: number;
  private changed = false;
  private stale = false;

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
        <div class="split"><h2>Drinks list</h2><button class="btn" type="button" data-add-drink>Add drink</button></div>
        <p class="small">Menu changes appear on the guest page and TV when you publish.</p>
        <div class="stack">${this.draft.map((drink, i) => this.card(drink, i, open)).join('')}</div>
        <p class="feedback menu-feedback" role="status"></p>
        <div class="flow"><button class="btn primary" type="submit">Publish menu</button>
        <button class="btn quiet" type="button" data-reload>Reload published menu</button></div>
      </form>`;
    const form = element<HTMLFormElement>(this.root, 'form');
    const feedback = element<HTMLElement>(form, '.menu-feedback');

    form.addEventListener('invalid', event => {
      const card = (event.target as HTMLElement).closest<HTMLDetailsElement>('details');
      if (card) card.open = true;
    }, true);
    form.addEventListener('input', event => {
      const field = event.target as HTMLInputElement | HTMLTextAreaElement;
      const drink = this.draft.find(d => d.id === field.closest<HTMLElement>('[data-drink]')?.dataset.drink);
      if (!drink) return;
      const group = drink.groups.find(g => g.id === field.closest<HTMLElement>('[data-group]')?.dataset.group);
      const choice = group?.choices.find(c => c.id === field.closest<HTMLElement>('[data-choice]')?.dataset.choice);
      const checked = Boolean((field as HTMLInputElement).checked);
      switch (field.dataset.field) {
        case 'name': drink.name = field.value; break;
        case 'category': drink.category = field.value; break;
        case 'description': drink.description = field.value; break;
        case 'serve': drink.serve = field.value; break;
        case 'available': drink.available = checked; break;
        case 'alcohol': {
          const alcohol = alcoholTypes.find(type => type === field.value);
          if (alcohol) {
            const current = new Set(drink.alcohols ?? []);
            if (checked) current.add(alcohol);
            else current.delete(alcohol);
            drink.alcohols = [...current];
          }
          break;
        }
        case 'group-label': if (group) group.label = field.value; break;
        case 'required': if (group) group.required = checked; break;
        case 'choice-label': if (choice) choice.label = field.value; break;
        case 'choice-available': if (choice) choice.available = checked; break;
        default: return;
      }
      this.changed = true;
    });

    form.addEventListener('click', async event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[type=button]');
      if (!button) return;
      if ('reload' in button.dataset) {
        if (this.changed && !confirm('Discard the unsaved menu changes?')) return;
        this.changed = false;
        this.stale = false;
        this.revision = 0;
        await this.refresh();
        return;
      }
      if ('addDrink' in button.dataset) {
        const id = key();
        this.draft.unshift({ id, name: '', category: '', description: '', serve: '', available: true, groups: [] });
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
      if (button.dataset.move) {
        const target = position + Number(button.dataset.move);
        if (target < 0 || target >= this.draft.length) return;
        [this.draft[target], this.draft[position]] = [this.draft[position], this.draft[target]];
      } else if ('deleteDrink' in button.dataset) {
        if (drink.name && !confirm(`Remove ${drink.name} from the published menu?`)) return;
        this.draft.splice(position, 1);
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
      if (this.stale) {
        setFeedback(feedback, 'Reload the published menu and review your edits before saving.', true);
        return;
      }
      const button = element<HTMLButtonElement>(form, 'button[type=submit]');
      setBusy(button, true);
      try {
        const result = await api<{ menuVersion: number }>(this.endpoint + '/menu', 'PUT', {
          drinks: this.draft, revision: this.revision,
        });
        this.revision = result.menuVersion;
        this.changed = false;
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
        <fieldset><legend>Alcohol in this drink</legend>
          <div class="form-grid">
            ${alcoholTypes.map(alcohol => `<label class="check"><input data-field="alcohol" type="checkbox" value="${escape(alcohol)}"
              ${drink.alcohols?.includes(alcohol) ? 'checked' : ''}>${escape(alcohol)}</label>`).join('')}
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
