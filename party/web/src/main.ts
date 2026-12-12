import './fonts';
import './mobile.css';
import { element } from './common';

const app = element(document, '#app');
const [, , view, id] = location.pathname.split('/');

async function start() {
  if (id && view === 'e') await (await import('./guest')).guest(app, id);
  else if (id && view === 'host') await (await import('./host')).host(app, id);
  else app.innerHTML = `
    <article class="cover">
      <div class="cover-content">
        <p class="eyebrow">Edinburgh · Christmas 2026</p>
        <h1>Christmas <em>in Edinburgh</em></h1>
        <p>Scan the code on the party screen to see the drinks list.</p>
      </div>
    </article>`;
}

void start().catch(() => {
  app.innerHTML = '<div class="initial"><p class="eyebrow">Christmas in Edinburgh</p><h1>The party couldn’t load</h1><p>Check your connection and refresh the page.</p></div>';
}).finally(() => app.setAttribute('aria-busy', 'false'));
