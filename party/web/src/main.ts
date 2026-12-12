import './fonts';
import './mobile.css';
import { element } from './common';

const app = element(document, '#app');
const [, , view, id] = location.pathname.split('/');

async function start() {
  if (id && view === 'e') await (await import('./guest')).guest(app, id);
  else if (id && view === 'host') await (await import('./host')).host(app, id);
  else app.innerHTML = `
    <article class="entry-cover">
      <div class="entry-content">
        <p class="eyebrow">Edinburgh · 13 December 2026</p>
        <h1>Christmas <em><span>in</span> Edinburgh</em></h1>
        <nav class="entry-actions flow" aria-label="Christmas party">
          <a class="btn primary" href="/christmas/display/christmas">Open TV display</a>
          <a class="btn" href="/christmas/host/christmas">Host controls</a>
        </nav>
        <p class="muted">Guests can scan the QR on the TV to see the drinks list and place an order.</p>
      </div>
    </article>`;
}

void start().catch(() => {
  app.innerHTML = '<div class="initial"><p class="eyebrow">Christmas in Edinburgh</p><h1>The party couldn’t load</h1><p>Check your connection and refresh the page.</p></div>';
}).finally(() => app.setAttribute('aria-busy', 'false'));
