import { api, element, escape, labels, message } from './common';
import type { State } from './types';

type Rank = { label: string; count: number };
type Statistics = {
  orders: number; drinks: number; served: number; declined: number; cancelled: number;
  byDrink: Rank[]; byAlcohol: Rank[];
  guests: { label: string; drinks: number; orders: {
    number: number; state: State; items: { name: string; quantity: number }[];
  }[] }[];
  timeline: { minutes: number; points: { at: string; orders: number; drinks: number }[] };
  bringers?: { name: string; items: string[]; count: number; thanks: number }[];
};

const clock = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London',
});
const hour = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London',
});

export class HostStats {
  private previous = '';
  private revision = 0;

  constructor(private root: HTMLElement, private endpoint: string) {
    root.innerHTML = '<h2>Bar stats</h2><p class="feedback" role="status">Loading orders…</p><div class="stack stats-content"></div>';
  }

  async refresh() {
    const revision = ++this.revision;
    try {
      const data = await api<Statistics>(this.endpoint + '/stats');
      if (!this.root.isConnected || revision !== this.revision) return;
      element(this.root, '.feedback').textContent = '';
      const key = JSON.stringify(data);
      if (this.previous === key) return;
      this.previous = key;
      const content = element(this.root, '.stats-content');
      const opened = new Set([...content.querySelectorAll<HTMLDetailsElement>('details[open]')].map(d => d.dataset.detail));
      content.innerHTML = this.render(data);
      for (const details of content.querySelectorAll<HTMLDetailsElement>('details')) details.open = opened.has(details.dataset.detail);
      for (const bar of content.querySelectorAll<HTMLButtonElement>('.stat-column')) {
        const show = () => { element(content, '.stat-selection').textContent = bar.title; };
        bar.addEventListener('click', show);
        bar.addEventListener('focus', show);
        bar.addEventListener('pointerenter', show);
      }
    } catch (error) {
      if (this.root.isConnected) element(this.root, '.feedback').textContent = message(error);
    }
  }

  private render(data: Statistics) {
    const metric = (count: number, label: string) => `<div class="panel stat-metric"><strong>${count}</strong><span>${label}</span></div>`;
    if (!data.orders) return '<p class="subtle">The first order will appear here.</p>';
    return `
      <div class="stats-metrics">
        ${metric(data.orders, 'Orders placed')}${metric(data.drinks, 'Drinks ordered')}
        ${metric(data.served, 'Drinks served')}${metric(data.declined + data.cancelled, 'Declined or cancelled orders')}
      </div>
      <p class="small">Drink totals include active and served orders. Declined and cancelled drinks are excluded.</p>
      ${this.chart(data.timeline)}
      <div class="host-grid">
        ${this.rank('Most ordered drinks', data.byDrink)}
        ${this.rank('Most common alcohol', data.byAlcohol)}
      </div>
      ${data.bringers?.length ? `<section class="panel stack"><h3>Top bringers</h3>
        <ol class="order-list stack">${data.bringers.map(row => `<li class="stat-rank"><span>${escape(row.name)}
          <small class="small"> · ${escape(row.items.join(', '))}${row.count > row.items.length ? '…' : ''}</small></span>
          <strong>♥ ${row.thanks}</strong></li>`).join('')}</ol></section>` : ''}
      <section class="panel stack"><h3>By guest</h3>
        ${data.guests.map((guest, i) => `<details class="stat-guest" data-detail="guest-${i}">
          <summary><span>${escape(guest.label)}</span><span class="small">${guest.drinks} ${guest.drinks === 1 ? 'drink' : 'drinks'} · ${guest.orders.length} ${guest.orders.length === 1 ? 'order' : 'orders'}</span></summary>
          <ul class="stack order-list">${guest.orders.map(order => `<li>
            <span class="eyebrow">Order ${order.number} · ${labels[order.state]}</span>
            <div>${order.items.map(item => `${item.quantity} × ${escape(item.name)}`).join(' · ')}</div>
          </li>`).join('')}</ul>
        </details>`).join('')}
      </section>`;
  }

  private rank(title: string, values: Rank[]) {
    return `<section class="panel stack"><h3>${title}</h3>
      ${values.length ? `<ol class="order-list stack">${values.slice(0, 8).map((item, index) => `
        <li class="stat-rank"><span>${escape(item.label)}</span><strong>${item.count}</strong>
          <div aria-hidden="true" class="${index === 0 ? 'top' : ''}" style="--bar:${100 * item.count / values[0].count}%"></div>
        </li>`).join('')}</ol>` : '<p class="small">No drinks counted yet.</p>'}</section>`;
  }

  private chart(timeline: Statistics['timeline']) {
    const peak = Math.max(1, ...timeline.points.map(point => point.orders));
    return `<section class="panel stack">
      <div class="split"><h3>Orders over time</h3><span class="pill">${timeline.minutes} min intervals</span></div>
      <div class="stat-chart" role="group" aria-label="Orders over time">
        ${timeline.points.map(point => {
          const at = new Date(point.at);
          const label = `${clock.format(at)} · ${point.orders} ${point.orders === 1 ? 'order' : 'orders'} · ${point.drinks} ${point.drinks === 1 ? 'drink' : 'drinks'}`;
          return `<button class="stat-column" type="button" title="${escape(label)}" aria-label="${escape(label)}"
            style="--bar:${point.orders / peak * 100}%"><span aria-hidden="true">${point.orders || ''}</span>
            <i aria-hidden="true"></i><small aria-hidden="true">${hour.format(at)}</small></button>`;
        }).join('')}
      </div>
      <p class="small stat-selection" role="status">Select a bar to see the time and counts.</p>
      <details data-detail="time"><summary>See times and counts</summary>
        <table class="stat-table"><thead><tr><th scope="col">Time</th><th scope="col">Orders</th><th scope="col">Drinks</th></tr></thead>
        <tbody>${timeline.points.map(point => `<tr><th scope="row">${clock.format(new Date(point.at))}</th><td>${point.orders}</td><td>${point.drinks}</td></tr>`).join('')}</tbody></table>
      </details>
    </section>`;
  }
}
