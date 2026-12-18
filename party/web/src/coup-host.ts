import './coup.css';
import { api, escape, message } from './common';
import type { CoupResponse, CoupTable } from './coup-types';

const ANSWER = [8, 10, 12, 15, 20];
const TURN = [0, 45, 60, 90, 120];

export function hostCoup(section: HTMLElement, endpoint: string) {
  let table: CoupTable | null = null;
  let settings = { respond: 12, turn: 90 };
  let version = -1;
  let note = '';
  let armed = '';
  let busy = false;
  let timer = 0;

  const option = (value: number, current: number, label: string) =>
    `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;

  function settingsForm() {
    return `<div class="coup-host-settings flow">
      <label>Time to answer <select data-setting="respond">${ANSWER.map(v => option(v, settings.respond, `${v} seconds`)).join('')}</select></label>
      <label>Time for a turn <select data-setting="turn">${TURN.map(v => option(v, settings.turn, v ? `${v} seconds` : 'No limit')).join('')}</select></label>
    </div>`;
  }

  function button(action: string, label: string, kind = '', confirm = '') {
    const isArmed = armed === action;
    return `<button type="button" class="btn ${kind}" data-coup-host="${action}"${confirm ? ` data-confirm="${escape(confirm)}"` : ''}${busy ? ' disabled' : ''}>
      ${escape(isArmed ? confirm : label)}</button>`;
  }

  function players() {
    if (!table?.players.length) return '<p class="small">Nobody has joined yet. Guests join from Naughty or Nice on their party menu.</p>';
    const playing = table.phase !== 'lobby';
    return `<ul class="coup-host-players">${table.players.map(p => `<li class="${p.out ? 'out' : ''}">
      <span>${escape(p.name)}${playing ? ` <small>${p.coins} coins · ${p.cards.filter(c => !c.lost).length} cards</small>` : ''}</span>
      ${p.out || table!.phase === 'over' ? '' : button(`remove:${p.seat}`, playing ? 'Take out' : 'Remove', 'quiet', `Take ${p.name} out?`)}</li>`).join('')}</ul>`;
  }

  function draw() {
    const phase = table?.phase;
    let body = '';
    if (!table) {
      body = `<p class="small">Coup with Santa, Krampus and friends. Everyone watches the TV and plays on their phone. 2 to 6 players.</p>
        ${settingsForm()}<div class="flow">${button('open', 'Open the table', 'primary')}</div>`;
    } else if (phase === 'lobby') {
      body = `${players()}${settingsForm()}
        <div class="flow">${table.players.length >= 2 ? button('start', `Start with ${table.players.length}`, 'primary') : '<span class="small">Two players needed to start</span>'}
        ${button('close', 'Close the table', 'quiet', 'Close it and show the party again?')}</div>`;
    } else if (phase === 'over') {
      body = `<p class="coup-host-now"><strong>${escape(table.title)}</strong></p>${players()}
        <div class="flow">${button('again', 'Play again', 'primary')}${button('open', 'New players')}
        ${button('close', 'Close the table', 'quiet', 'Close it and show the party again?')}</div>`;
    } else {
      body = `<p class="coup-host-now"><strong>${escape(table.title)}</strong><span>${escape(table.detail)}</span></p>${players()}${settingsForm()}
        <div class="flow">${table.deadline !== null ? button('hurry', 'Hurry up', '', 'Run the clock out now?') : ''}
        ${button('end', 'End this game', 'quiet', 'End the game for everyone?')}</div>
        <p class="small">Hurry up runs the clock out for whoever is slow: they take 1, let it go, lose a random card or keep their cards.</p>`;
    }
    section.innerHTML = `<div class="split"><h3>Naughty or Nice</h3>${table ? `<span class="pill">${phase === 'lobby' ? 'Open' : phase === 'over' ? 'Game over' : 'Playing'}</span>` : ''}</div>
      ${body}<p class="feedback${note ? ' error' : ''}" role="status">${escape(note)}</p>`;
  }

  async function pull() {
    window.clearTimeout(timer);
    if (!section.isConnected) return;
    try {
      const result = await api<CoupResponse>(`${endpoint}/coup?since=${version}`);
      if (!result.same) {
        version = result.version;
        table = result.table;
        if (result.settings) settings = result.settings;
        if (!busy) draw();
      }
    } catch { /* the host page shows connection problems */ }
    timer = window.setTimeout(() => { void pull(); }, document.hidden ? 8000 : 2000);
  }

  async function run(action: string) {
    const [name, seat] = action.split(':');
    const paths: Record<string, [string, string, unknown?]> = {
      open: ['/coup/open', 'POST', settings], start: ['/coup/start', 'POST'], hurry: ['/coup/hurry', 'POST'],
      end: ['/coup/end', 'POST'], again: ['/coup/again', 'POST'], close: ['/coup/close', 'POST'],
      remove: ['/coup/remove', 'POST', { seat: Number(seat) }],
    };
    const [path, method, payload] = paths[name];
    busy = true;
    draw();
    try {
      const result = await api<CoupResponse>(endpoint + path, method, payload);
      note = '';
      version = result.version;
      table = result.table;
      if (result.settings) settings = result.settings;
    } catch (error) {
      note = message(error);
    } finally {
      busy = false;
      armed = '';
      draw();
    }
  }

  section.addEventListener('click', event => {
    const control = (event.target as Element).closest<HTMLButtonElement>('[data-coup-host]');
    if (!control || busy) return;
    const action = control.dataset.coupHost!;
    if (control.dataset.confirm && armed !== action) { armed = action; draw(); return; }
    void run(action);
  });

  section.addEventListener('change', async event => {
    const select = (event.target as Element).closest<HTMLSelectElement>('[data-setting]');
    if (!select) return;
    settings = { ...settings, [select.dataset.setting!]: Number(select.value) };
    if (!table) return;
    try {
      const result = await api<CoupResponse>(endpoint + '/coup/settings', 'PUT', settings);
      version = result.version;
      note = '';
    } catch (error) { note = message(error); draw(); }
  });

  draw();
  void pull();
}
