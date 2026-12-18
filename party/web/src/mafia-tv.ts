import './mafia.css';
import { api, escape } from './common';
import type { MafiaResponse, MafiaSummary, MafiaTable } from './mafia-types';

export function mafiaTv(stage: HTMLElement, endpoint: string) {
  const root = document.createElement('section');
  root.className = 'mafia-tv';
  root.hidden = true;
  root.setAttribute('aria-label', 'Mafia / Werewolf');
  root.innerHTML = `
    <header>
      <p class="mafia-kicker">Mafia / Werewolf</p>
      <h2 class="mafia-title" aria-live="polite"></h2>
      <p class="mafia-detail"></p>
    </header>
    <ol class="mafia-roster" aria-label="Players"></ol>
    <ul class="mafia-log" aria-label="Story so far"></ul>`;
  stage.querySelector('.scrim')?.after(root);

  const title = root.querySelector<HTMLElement>('.mafia-title')!;
  const detail = root.querySelector<HTMLElement>('.mafia-detail')!;
  const roster = root.querySelector<HTMLElement>('.mafia-roster')!;
  const log = root.querySelector<HTMLElement>('.mafia-log')!;
  let table: MafiaTable | null = null;
  let version = 0;
  let polling = 0;
  let active = false;

  function render() {
    if (!table) {
      root.hidden = true;
      return;
    }
    root.hidden = !active;
    title.textContent = table.title;
    detail.textContent = table.detail;
    roster.innerHTML = table.players.map(p => `<li class="${p.alive ? '' : 'out'}"><span>${escape(p.name)}</span>
      <small>${p.alive ? 'In' : 'Out'}</small></li>`).join('');
    log.innerHTML = table.log.slice(-6).map(entry => `<li>${escape(entry.text)}</li>`).join('');
  }

  async function pull() {
    window.clearTimeout(polling);
    if (!active) return;
    try {
      const result = await api<MafiaResponse>(`${endpoint}/mafia?since=${version}`);
      if (!result.same) {
        version = result.version;
        table = result.table;
        render();
      }
    } catch { /* display offline */ }
    polling = window.setTimeout(() => { void pull(); }, document.hidden ? 8000 : 2500);
  }

  return {
    update(summary: MafiaSummary | null | undefined) {
      const next = Boolean(summary && summary.phase !== 'closed');
      if (next === active && (!summary || summary.version === version)) return;
      active = next;
      if (!active) {
        table = null;
        render();
        return;
      }
      if (summary && summary.version !== version) version = summary.version - 1;
      void pull();
    },
  };
}