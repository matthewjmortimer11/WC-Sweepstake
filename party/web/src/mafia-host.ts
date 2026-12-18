import './mafia.css';
import { api, escape, message } from './common';
import type { MafiaResponse, MafiaTable } from './mafia-types';

export function hostMafia(section: HTMLElement, endpoint: string) {
  let table: MafiaTable | null = null;
  let version = -1;
  let note = '';
  let armed = '';
  let busy = false;
  let timer = 0;

  function button(action: string, label: string, kind = '', confirm = '') {
    const isArmed = armed === action;
    return `<button type="button" class="btn ${kind}" data-mafia-host="${action}"${confirm ? ` data-confirm="${escape(confirm)}"` : ''}${busy ? ' disabled' : ''}>
      ${escape(isArmed ? confirm : label)}</button>`;
  }

  function players() {
    if (!table?.players.length) return '<p class="small">Nobody has joined yet. Guests open Mafia / Werewolf on their party menu.</p>';
    const playing = table.phase !== 'lobby';
    return `<ul class="mafia-host-players">${table.players.map(p => `<li class="${p.alive ? '' : 'out'}">
      <span>${escape(p.name)}${playing && !p.alive ? ' · out' : ''}</span>
      ${table!.phase === 'lobby' || table!.phase === 'over' ? button(`remove:${p.seat}`, 'Remove', 'quiet', `Remove ${p.name}?`) : ''}</li>`).join('')}</ul>`;
  }

  function draw() {
    const phase = table?.phase;
    let body = '';
    if (!table) {
      body = `<p class="small">Classic werewolf on phones: secret roles, night kills, Medic saves, day votes. Needs at least four players.</p>
        <div class="flow">${button('open', 'Open the game', 'primary')}</div>`;
    } else if (phase === 'lobby') {
      body = `${players()}<div class="flow">${table.players.length >= 4
        ? button('start', `Deal roles · ${table.players.length} players`, 'primary')
        : '<span class="small">Four players needed to start</span>'}
        ${button('close', 'Close game', 'quiet', 'Close and hide from guests?')}</div>`;
    } else if (phase === 'over') {
      body = `<p class="mafia-host-now"><strong>${escape(table.title)}</strong></p>${players()}
        <div class="flow">${button('again', 'Same players again', 'primary')}${button('close', 'Close game', 'quiet', 'Close and hide from guests?')}</div>`;
    } else if (phase === 'night') {
      body = `<p class="mafia-host-now"><strong>${escape(table.title)}</strong><span>${escape(table.detail)}</span></p>${players()}
        <div class="flow">${table.nightReady ? button('dawn', 'Dawn · resolve night', 'primary') : ''}
        ${button('hurry-night', 'Hurry night', '', 'Fill in missing night picks?')}
        ${button('end', 'Back to lobby', 'quiet', 'End this round for everyone?')}</div>`;
    } else {
      body = `<p class="mafia-host-now"><strong>${escape(table.title)}</strong><span>${escape(table.detail)}</span></p>${players()}
        <div class="flow">${button('hurry-day', 'Hurry day vote', '', 'Count abstentions and move on?')}
        ${button('end', 'Back to lobby', 'quiet', 'End this round for everyone?')}</div>`;
    }
    section.innerHTML = `<div class="split"><h3>Mafia / Werewolf</h3>${table ? `<span class="pill">${phase === 'lobby' ? 'Open' : phase === 'over' ? 'Over' : 'Playing'}</span>` : ''}</div>
      ${body}<p class="feedback${note ? ' error' : ''}" role="status">${escape(note)}</p>`;
  }

  async function pull() {
    window.clearTimeout(timer);
    if (!section.isConnected) return;
    try {
      const result = await api<MafiaResponse>(`${endpoint}/mafia?since=${version}`);
      if (!result.same) {
        version = result.version;
        table = result.table;
        if (!busy) draw();
      }
    } catch { /* host connection */ }
    timer = window.setTimeout(() => { void pull(); }, document.hidden ? 8000 : 2000);
  }

  async function run(action: string) {
    const [name, seat] = action.split(':');
    const paths: Record<string, [string, string, unknown?]> = {
      open: ['/mafia/open', 'POST'], start: ['/mafia/start', 'POST'], dawn: ['/mafia/dawn', 'POST'],
      'hurry-night': ['/mafia/hurry-night', 'POST'], 'hurry-day': ['/mafia/hurry-day', 'POST'],
      end: ['/mafia/end', 'POST'], again: ['/mafia/again', 'POST'], close: ['/mafia/close', 'POST'],
      remove: ['/mafia/remove', 'POST', { seat: Number(seat) }],
    };
    const [path, method, payload] = paths[name];
    busy = true;
    draw();
    try {
      const result = await api<MafiaResponse>(endpoint + path, method, payload);
      note = '';
      version = result.version;
      table = result.table;
    } catch (error) { note = message(error); }
    finally { busy = false; armed = ''; draw(); }
  }

  section.addEventListener('click', event => {
    const control = (event.target as Element).closest<HTMLButtonElement>('[data-mafia-host]');
    if (!control || busy) return;
    const action = control.dataset.mafiaHost!;
    if (control.dataset.confirm && armed !== action) { armed = action; draw(); return; }
    void run(action);
  });

  draw();
  void pull();
}