import { api, escape, message, setBusy, setFeedback } from './common';
import { icon } from './icons';
import type { Bottle, BottleKind, BringData, Order, ReceivedThanks } from './types';

const KINDS: { id: BottleKind; label: string; hint: string; unit: [string, string] }[] = [
  { id: 'beer', label: 'Beer', hint: 'e.g. Corona, Peroni, Guinness', unit: ['bottle or can', 'bottles or cans'] },
  { id: 'cider', label: 'Cider', hint: 'e.g. Kopparberg, Thatchers', unit: ['bottle or can', 'bottles or cans'] },
  { id: 'wine', label: 'Wine', hint: 'e.g. Rioja, Sauvignon Blanc', unit: ['bottle', 'bottles'] },
  { id: 'fizz', label: 'Fizz', hint: 'e.g. Prosecco, Cava', unit: ['bottle', 'bottles'] },
  { id: 'spirit', label: 'Spirit', hint: 'e.g. Pink gin, Spiced rum, Tequila', unit: ['bottle', 'bottles'] },
  { id: 'mixer', label: 'Mixer', hint: 'e.g. Ginger beer, Tonic, Cranberry', unit: ['bottle', 'bottles'] },
];
const STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 24, 30, 36, 48];
const PRESETS = ['Cheers!', 'You legend', 'Merry Christmas!', 'Best drink tonight'];
const kindOf = (id: string) => KINDS.find(kind => kind.id === id) ?? KINDS[0];

export function amount(bottle: Pick<Bottle, 'kind' | 'quantity'>): string {
  const [one, many] = kindOf(bottle.kind).unit;
  return bottle.quantity === 1 ? `1 ${one}` : `${bottle.quantity} ${many}`;
}

/** Hub line for the Bring a bottle link. */
export function bringStatus(bring?: BringData, thanks?: ReceivedThanks): string {
  if (thanks?.unseen) return thanks.unseen === 1 ? 'Someone said thanks' : `${thanks.unseen} people said thanks`;
  const people = new Set(bring?.all.map(row => row.name)).size;
  if (!people) return 'Brought something? Put it on the bar.';
  return people === 1 ? '1 person has brought something' : `${people} people have brought something`;
}

/** The thank-you strip on a receipt: whose bottle went into this order, and a quick way to say thanks. */
export function thanksBlock(order: Order): string {
  if (!order.thanks?.length) return '';
  return `<div class="thanks-strip">${order.thanks.map(target => target.sent
    ? `<p class="thanks-sent">${icon('heart')}<span>You thanked ${escape(target.name)}: <q>${escape(target.sent)}</q></span></p>`
    : `<div class="thanks-ask" data-thanks-order="${escape(order.id)}" data-thanks-bottle="${escape(target.bottle)}">
        <p>${icon('heart')}<span>Made with <strong>${escape(target.name)}</strong>’s ${escape(target.brand)}. Say thanks?</span></p>
        <div class="thanks-presets">${PRESETS.map(text => `<button type="button" class="chip" data-thanks-say="${escape(text)}">${escape(text)}</button>`).join('')}
          <button type="button" class="chip" data-thanks-own>Write your own</button></div>
        <form class="thanks-own" hidden><input name="message" maxlength="80" required placeholder="Say something nice" aria-label="Your thank you">
          <button class="btn primary" type="submit">Send</button></form>
      </div>`).join('')}</div>`;
}

/** Wire the thank-you buttons inside a receipts list. */
export function wireThanks(root: HTMLElement, endpoint: string, getName: () => Promise<string>, feedback: HTMLElement,
                           done: () => void) {
  async function send(box: HTMLElement, text: string, button?: HTMLButtonElement) {
    const name = await getName();
    if (!name || !text.trim()) return;
    if (button) setBusy(button, true);
    try {
      const result = await api<{ name: string }>(`${endpoint}/orders/${encodeURIComponent(box.dataset.thanksOrder ?? '')}/thanks`,
        'POST', { bottle: box.dataset.thanksBottle, name, message: text.trim() });
      setFeedback(feedback, `Sent. ${result.name} will see it, and so will the TV.`);
      done();
    } catch (error) {
      setFeedback(feedback, message(error), true);
      if (button) setBusy(button, false);
    }
  }
  root.addEventListener('click', event => {
    const target = event.target as HTMLElement;
    const box = target.closest<HTMLElement>('[data-thanks-order]');
    if (!box) return;
    const preset = target.closest<HTMLButtonElement>('[data-thanks-say]');
    if (preset) { void send(box, preset.dataset.thanksSay ?? '', preset); return; }
    if (target.closest('[data-thanks-own]')) {
      const form = box.querySelector<HTMLFormElement>('.thanks-own');
      if (form) { form.hidden = false; form.querySelector('input')?.focus(); }
    }
  });
  root.addEventListener('submit', event => {
    const form = (event.target as HTMLElement).closest<HTMLFormElement>('.thanks-own');
    const box = form?.closest<HTMLElement>('[data-thanks-order]');
    if (!form || !box) return;
    event.preventDefault();
    void send(box, new FormData(form).get('message')?.toString() ?? '', form.querySelector('button') ?? undefined);
  });
}

/** The guest's Bring a bottle screen. */
export function guestBring(root: HTMLElement, endpoint: string, getName: () => Promise<string>, refresh: () => Promise<void>) {
  let kind: BottleKind = 'beer';
  let colour: 'red' | 'white' | 'rose' = 'red';
  let quantity = 1;
  let busy = false;
  let lastKey = '';
  root.innerHTML = `
    <h2 id="bring-title" tabindex="-1">Bring a bottle</h2>
    <p class="muted">Brought something? Put it on the bar. Beer, cider, wine and fizz go straight on the menu.
      Bottles and mixers open up cocktails. When someone orders a drink made with yours, they can say thanks.</p>
    <div class="bring-thanks" data-bring-thanks hidden></div>
    <form class="panel stack bring-form" data-bring-form>
      <fieldset class="bring-kinds"><legend>What did you bring?</legend>
        ${KINDS.map(row => `<label class="bring-kind"><input type="radio" name="kind" value="${row.id}"${row.id === kind ? ' checked' : ''}><span>${row.label}</span></label>`).join('')}
      </fieldset>
      <fieldset class="bring-colours" data-bring-colours hidden><legend>Which wine?</legend>
        ${(['red', 'white', 'rose'] as const).map(value => `<label class="bring-kind small-kind"><input type="radio" name="colour" value="${value}"${value === colour ? ' checked' : ''}><span>${value === 'rose' ? 'Rosé' : value[0].toUpperCase() + value.slice(1)}</span></label>`).join('')}
      </fieldset>
      <label class="bring-brand">Brand or name <input name="brand" maxlength="40" required autocomplete="off"></label>
      <div class="bring-count"><span>How many?</span><div class="bring-count-row">
        <div class="stepper"><button type="button" class="step" data-step="-1" aria-label="One fewer">${icon('minus')}</button>
          <output data-bring-quantity>1</output>
          <button type="button" class="step" data-step="1" aria-label="One more">${icon('plus')}</button></div>
        <small data-bring-unit></small></div></div>
      <button class="btn primary" type="submit">${icon('bottle')}Put it on the bar</button>
      <p class="feedback" role="status" data-bring-feedback></p>
    </form>
    <section class="bring-mine" data-bring-mine hidden><h3>What you brought</h3><div data-bring-mine-list></div></section>
    <section class="bring-everyone" data-bring-all hidden><h3>On the bar tonight</h3><div data-bring-all-list></div></section>`;
  const form = root.querySelector<HTMLFormElement>('[data-bring-form]')!;
  const feedback = root.querySelector<HTMLElement>('[data-bring-feedback]')!;
  const brand = form.querySelector<HTMLInputElement>('[name=brand]')!;

  function paintForm() {
    const row = kindOf(kind);
    brand.placeholder = row.hint;
    root.querySelector<HTMLElement>('[data-bring-colours]')!.hidden = kind !== 'wine';
    const max = kind === 'beer' || kind === 'cider' ? 48 : 12;
    quantity = Math.min(Math.max(quantity, 1), max);
    root.querySelector('[data-bring-quantity]')!.textContent = String(quantity);
    root.querySelector('[data-bring-unit]')!.textContent = quantity === 1 ? row.unit[0] : row.unit[1];
    for (const button of form.querySelectorAll<HTMLButtonElement>('[data-step]')) {
      const step = Number(button.dataset.step);
      button.disabled = step < 0 ? quantity <= 1 : quantity >= max;
    }
  }

  form.addEventListener('change', event => {
    const input = event.target as HTMLInputElement;
    if (input.name === 'kind') kind = input.value as BottleKind;
    if (input.name === 'colour') colour = input.value as typeof colour;
    paintForm();
  });
  form.addEventListener('click', event => {
    const step = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-step]');
    if (!step) return;
    // Packs come in sixes, twelves and twenty-fours, so the steps grow as the number does.
    const up = Number(step.dataset.step) > 0;
    quantity = up ? STEPS.find(value => value > quantity) ?? quantity : [...STEPS].reverse().find(value => value < quantity) ?? 1;
    paintForm();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !brand.value.trim()) return;
    const name = await getName();
    if (!name) return;
    busy = true;
    const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
    setBusy(submit, true);
    try {
      const result = await api<BringData & { opened: string[]; openedCount: number }>(endpoint + '/bring', 'POST', {
        name, kind, brand: brand.value.trim(), quantity, ...(kind === 'wine' ? { colour } : {}),
      });
      const opened = result.openedCount
        ? ` It opens up ${result.opened.slice(0, 3).join(', ')}${result.openedCount > 3 ? ` and ${result.openedCount - 3} more` : ''}.` : '';
      setFeedback(feedback, `Thank you, ${name}. ${brand.value.trim()} is on the bar.${opened}`);
      brand.value = '';
      quantity = 1;
      paintForm();
      draw(result);
      void refresh();
    } catch (error) {
      setFeedback(feedback, message(error), true);
    } finally {
      busy = false;
      setBusy(submit, false);
    }
  });
  root.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-finish]');
    if (!button) return;
    setBusy(button, true);
    try {
      draw(await api<BringData>(`${endpoint}/bring/${encodeURIComponent(button.dataset.finish ?? '')}`, 'POST',
        { finished: button.dataset.done !== 'true' }));
      void refresh();
    } catch (error) {
      setFeedback(feedback, message(error), true);
      setBusy(button, false);
    }
  });

  function row(bottle: Bottle, mine: boolean) {
    const left = bottle.left !== null && !bottle.finished
      ? (bottle.left === 0 ? 'All gone' : `${bottle.left} left`) : bottle.finished ? 'Finished' : '';
    return `<div class="bring-row${bottle.finished ? ' finished' : ''}">
      <span class="bring-icon" aria-hidden="true">${icon('bottle')}</span>
      <div><strong>${escape(bottle.brand)}</strong><small>${mine ? '' : escape(bottle.name) + ' · '}${escape(amount(bottle))}${left ? ' · ' + left : ''}</small></div>
      ${mine ? `<button type="button" class="btn${bottle.finished ? '' : ' quiet'}" data-finish="${escape(bottle.id)}" data-done="${bottle.finished}">${bottle.finished ? 'Back on the bar' : 'It’s finished'}</button>` : ''}
    </div>`;
  }

  function draw(bring?: BringData, thanks?: ReceivedThanks) {
    const key = JSON.stringify([bring, thanks?.received]);
    if (key === lastKey) return;
    lastKey = key;
    form.hidden = !bring?.open;
    const mine = bring?.mine ?? [];
    const others = (bring?.all ?? []).filter(item => !item.mine);
    root.querySelector<HTMLElement>('[data-bring-mine]')!.hidden = !mine.length;
    root.querySelector('[data-bring-mine-list]')!.innerHTML = mine.map(item => row(item, true)).join('');
    root.querySelector<HTMLElement>('[data-bring-all]')!.hidden = !others.length;
    root.querySelector('[data-bring-all-list]')!.innerHTML = others.map(item => row(item, false)).join('');
    const box = root.querySelector<HTMLElement>('[data-bring-thanks]')!;
    const received = thanks?.received ?? [];
    box.hidden = !received.length;
    box.innerHTML = `<h3>${icon('heart')}Thank yous</h3>` + received.map(item =>
      `<div class="thanks-card${item.seen ? '' : ' fresh'}"><q>${escape(item.message)}</q><small>${escape(item.from)} · ${escape(item.drink)}</small></div>`).join('');
  }

  paintForm();
  return {
    draw,
    async seen(thanks?: ReceivedThanks) {
      if (!thanks?.unseen) return;
      try { await api(endpoint + '/thanks/seen', 'POST'); } catch { /* it will try again next time */ }
    },
  };
}
