import { api, ApiError, element, escape, message, poll, setFeedback } from './common';
import { Composer, isActive, receiptItems, statePill } from './composer';
import type { Drink, GuestData, Order } from './types';

export async function guest(app: HTMLElement, publicId: string) {
  const endpoint = '/guest/' + publicId;
  let data: GuestData;
  try {
    data = await api<GuestData>(endpoint);
    if (!data.joined && data.state !== 'closed') {
      await api(endpoint + '/join', 'POST');
      data = await api<GuestData>(endpoint);
    }
  } catch (error) {
    app.innerHTML = `<div class="initial"><p class="eyebrow">Christmas in Edinburgh</p>
      <h1>${error instanceof ApiError && error.status === 404 ? 'Party unavailable' : 'The bar is out of reach'}</h1>
      <p>${escape(message(error))}</p><button class="btn" id="guest-retry">Try again</button></div>`;
    element(app, '#guest-retry').addEventListener('click', () => location.reload());
    return;
  }
  app.innerHTML = `
    <header class="cover guest-hero">
      <div class="cover-content">
        <p class="eyebrow">Christmas in Edinburgh · 13 December</p>
        <h1>At <em>the bar</em></h1>
      </div>
    </header>
    <div class="shell">
      <p class="feedback" id="guest-feedback" role="status"></p>
      <section id="receipts" class="section" aria-labelledby="receipts-title" hidden>
        <h2 id="receipts-title">Your orders</h2><div id="receipt-list"></div>
      </section>
      <section class="section" aria-labelledby="drinks-title">
        <div class="split"><h2 id="drinks-title">Drinks list</h2><span class="pill" id="guest-state"></span></div>
        <p class="subtle" id="guest-availability" hidden></p>
        <div class="tabs guest-tabs" id="drink-tabs" role="group" aria-label="Drink categories"></div>
        <div class="drink-grid" id="guest-menu"></div>
      </section>
    </div>
    <aside class="cart-bar" id="cart-bar" hidden>
      <div class="shell split"><div class="small" id="cart-size"></div><button class="btn primary" id="view-cart">View order</button></div>
    </aside>
    <dialog id="order-dialog" aria-labelledby="dialog-title"></dialog>`;

  const menu = element(app, '#guest-menu');
  const tabs = element(app, '#drink-tabs');
  const receipts = element(app, '#receipt-list');
  const feedback = element<HTMLElement>(app, '#guest-feedback');
  const cartButton = element<HTMLButtonElement>(app, '#view-cart');
  const availability = element<HTMLElement>(app, '#guest-availability');
  const composer = new Composer(
    element(app, '#order-dialog'), endpoint + '/orders',
    (draft, pending, edit) => edit
      ? api<Order>(edit.path, 'PATCH', { ...draft, revision: edit.revision })
      : api<Order>(pending.path, 'POST', { ...pending.draft, key: pending.key }),
    updateCart,
    order => {
      data.orders = [order, ...data.orders.filter(current => current.id !== order.id)];
      renderReceipts();
      setFeedback(feedback, `Order ${order.number} received.`);
      element(app, '#receipts').scrollIntoView({ block: 'nearest' });
      void refresh();
    },
  );
  let category = '';
  let receiptState = '';
  let menuState = '';
  let refreshCount = 0;

  function updateCart() {
    element<HTMLElement>(app, '#cart-bar').hidden = composer.total === 0 && !composer.checking;
    element(app, '#cart-size').textContent = composer.checking ? 'Waiting for a receipt'
      : `${composer.total} ${composer.total === 1 ? 'drink' : 'drinks'}`;
    cartButton.textContent = composer.checking ? 'Check order'
      : composer.editing ? 'Review changes' : 'View order';
  }

  function renderReceipts() {
    const key = JSON.stringify(data.orders) + ':' + data.state;
    if (key === receiptState) return;
    receiptState = key;
    element<HTMLElement>(app, '#receipts').hidden = data.orders.length === 0;
    receipts.innerHTML = data.orders.slice(0, 10).map(order => {
      const editable = order.state === 'new' || order.state === 'needs_change';
      return `
        <article class="panel receipt" aria-label="Order ${order.number}">
          <div class="split"><h3>Order ${order.number}</h3>${statePill(order)}</div>
          ${receiptItems(order)}
          ${order.reason ? `<p class="reason">${escape(order.reason)}</p>` : ''}
          ${editable ? `<div class="flow">
            ${data.state !== 'closed' ? `<button class="btn" data-edit="${order.id}">Edit order</button>` : ''}
            <button class="btn quiet" data-cancel="${order.id}">Cancel order</button>
          </div>` : ''}
        </article>`;
    }).join('');
  }

  function renderMenu(force = false) {
    const key = `${data.menuVersion}:${data.state}:${category}`;
    if (!force && key === menuState) return;
    menuState = key;
    const categories = [...new Set(data.menu.map(drink => drink.category))];
    if (!categories.includes(category)) category = '';
    const visible = data.menu.filter(drink => !category || drink.category === category);
    tabs.replaceChildren(...['', ...categories].map(value => {
      const button = document.createElement('button');
      button.className = 'btn';
      button.textContent = value || 'All drinks';
      button.setAttribute('aria-pressed', String(category === value));
      button.onclick = () => {
        category = value;
        renderMenu(true);
        Array.from(tabs.querySelectorAll('button')).find(b => b.textContent === (value || 'All drinks'))?.focus();
      };
      return button;
    }));
    element(app, '#guest-state').textContent =
      { open: 'Taking orders', paused: 'Orders paused', closed: 'Bar closed' }[data.state];
    availability.hidden = data.state === 'open';
    availability.textContent = data.state === 'closed' ? 'That’s all for tonight.' : 'You can browse the menu while orders are paused.';
    menu.innerHTML = visible.map(drink => card(drink, data.state)).join('') || '<p>The menu is being prepared.</p>';
  }

  function apply() {
    composer.sync(data.menu, data.menuVersion, data.maxPerOrder);
    renderReceipts();
    renderMenu();
    updateCart();
  }

  async function refresh() {
    const version = ++refreshCount;
    try {
      const update = await api<GuestData>(endpoint);
      if (version !== refreshCount) return;
      data = update;
      if (feedback.classList.contains('error')) setFeedback(feedback, '');
      apply();
    } catch {
      if (version === refreshCount) setFeedback(feedback, 'Connection lost. Check again when you’re back online.', true);
    }
  }

  menu.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-drink]');
    const drink = data.menu.find(item => item.id === button?.dataset.drink);
    if (drink) composer.choose(drink);
  });
  receipts.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    const order = data.orders.find(entry => entry.id === (button?.dataset.edit || button?.dataset.cancel));
    if (!button || !order || !isActive(order)) return;
    if (button.dataset.edit) composer.startEdit(order);
    else if (button.textContent === 'Cancel order') button.textContent = 'Confirm cancellation';
    else {
      button.disabled = true;
      try {
        await api(endpoint + '/orders/' + order.id + '/cancel', 'POST', {
          action: 'cancelled', revision: order.revision,
        });
        await refresh();
      } catch (error) { setFeedback(feedback, message(error), true); button.disabled = false; }
    }
  });
  cartButton.addEventListener('click', () => composer.cart());
  apply();
  poll(refresh);
}

function card(drink: Drink, state: GuestData['state']): string {
  const soldOut = !drink.available || drink.groups.some(group =>
    group.required && group.choices.every(choice => !choice.available));
  return `<article class="drink-card"><h3>${escape(drink.name)}</h3>
    <p class="muted">${escape(drink.description)}</p>${drink.serve ? `<p class="eyebrow">${escape(drink.serve)}</p>` : ''}
    ${soldOut ? '<span class="pill">Sold out</span>' : state === 'open'
      ? `<button class="btn icon" data-drink="${escape(drink.id)}" aria-label="Add ${escape(drink.name)}">+</button>` : ''}
  </article>`;
}
