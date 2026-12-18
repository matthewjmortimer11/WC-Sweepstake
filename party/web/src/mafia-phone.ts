import './mafia.css';
import { api, escape, message } from './common';
import type { MafiaMe, MafiaResponse, MafiaSummary, MafiaTable } from './mafia-types';
import { roleCopy } from './mafia-types';

export function mafiaHubStatus(summary: MafiaSummary | null | undefined): string {
  if (!summary) return '';
  if (summary.needsYou) return 'Your turn';
  if (summary.phase === 'lobby') return summary.seated ? 'You’re in · waiting to start' : summary.players ? `Join · ${summary.players} in` : 'Join the game';
  if (summary.phase === 'over') return 'Game over';
  return summary.seated ? 'Game on' : 'Watch the TV';
}

export function mafiaPhone(section: HTMLElement, endpoint: string, defaultName: () => string, onChange: () => void) {
  let table: MafiaTable | null = null;
  let me: MafiaMe | null = null;
  let canJoin = false;
  let version = 0;
  let visible = false;
  let timer = 0;
  let busy = false;
  let note = '';
  let pick: number | null | undefined;
  let reveal = false;
  section.classList.add('mafia-phone');

  function status(): [string, string] {
    if (!table) return ['Mafia / Werewolf', ''];
    if (table.phase === 'lobby') return ['Mafia / Werewolf', me ? 'You’re in. The host starts the game.' : 'Join to get your secret role'];
    if (me?.out) return ['You’re out', 'Watch the TV for the story'];
    return [table.title, table.detail];
  }

  function roleCard(): string {
    if (!me?.role || table?.phase === 'lobby') return '';
    const copy = roleCopy[me.role];
    return `<div class="mafia-role${reveal ? '' : ' is-hidden'}" role="button" tabindex="0" aria-label="Hold to see your role">
      <strong style="color:${copy.tone}">${copy.name}</strong><small>${escape(copy.hint)}</small>
      ${me.pack.length ? `<p class="mafia-pack">Your pack: ${me.pack.map(escape).join(', ')}</p>` : ''}
      ${me.packVotes?.length ? `<p class="mafia-pack">Votes: ${me.packVotes.map(v => `${v.wolf}${v.target ? ` → ${v.target}` : ' · choosing…'}`).join(' · ')}</p>` : ''}
    </div><p class="small">${reveal ? 'Tap away when you’re done peeking' : 'Hold to peek at your role'}</p>`;
  }

  function targets(label: string, allowSkip: boolean): string {
    const mine = me;
    if (!table || !mine) return '';
    const selfOk = Boolean(mine.nightAct?.kind === 'medic');
    const seats = table.players.filter(p => p.alive && (selfOk || p.seat !== mine.seat));
    const ready = pick !== undefined;
    return `<p class="mafia-ph-ask">${label}</p>
      <div class="mafia-targets">${seats.map(p => `<button type="button" class="mafia-target${pick === p.seat ? ' picked' : ''}" data-target="${p.seat}">
        <strong>${escape(p.name)}</strong></button>`).join('')}
      ${allowSkip ? `<button type="button" class="mafia-target${pick === null ? ' picked' : ''}" data-target="skip"><strong>Abstain</strong></button>` : ''}</div>
      <button type="button" class="btn primary wide" data-mafia="go" ${ready ? '' : 'disabled'}>Confirm</button>`;
  }

  function controls(): string {
    if (!table) return '';
    if (table.phase === 'lobby') {
      if (me) return `<ul class="mafia-host-players">${table.players.map(p => `<li>${escape(p.name)}</li>`).join('')}</ul>
        <button type="button" class="btn quiet" data-mafia="leave">Leave</button>`;
      if (!canJoin) return '<p class="small">The game is full or closed.</p>';
      return `<form class="stack" data-mafia-join><label>Your name <input name="name" maxlength="20" required value="${escape(defaultName())}"></label>
        <button class="btn primary" type="submit">Join</button></form>`;
    }
    if (!me || me.out) return '<p class="small">You’re watching now. The TV tells the public story.</p>';
    if (me.nightAct && me.nightAct.chosen === null) {
      return targets(me.nightAct.kind === 'wolf' ? 'Who do the wolves target?' : 'Who does the Medic protect?', false);
    }
    if (table.phase === 'day' && me.dayVote === null && me.alive) {
      return targets('Who do you vote out?', true);
    }
    if (table.phase === 'over') return '<p class="small">The host can deal again for another round.</p>';
    return '<p class="small">Wait for the host — or for everyone else to choose.</p>';
  }

  function draw() {
    const [title, detail] = status();
    section.innerHTML = `<div class="split"><h2 id="mafia-title" tabindex="-1">${escape(title)}</h2></div>
      <p class="small">${escape(detail)}</p>${roleCard()}${controls()}
      <p class="feedback${note ? ' error' : ''}" role="status">${escape(note)}</p>`;
    const role = section.querySelector<HTMLElement>('.mafia-role');
    const peek = (on: boolean) => { reveal = on; role?.classList.toggle('is-hidden', !on); };
    role?.addEventListener('pointerdown', () => peek(true));
    role?.addEventListener('pointerup', () => peek(false));
    role?.addEventListener('pointerleave', () => peek(false));
    role?.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); peek(true); }
    });
    role?.addEventListener('keyup', event => {
      if (event.key === ' ' || event.key === 'Enter') peek(false);
    });
    section.querySelector('[data-mafia-join]')?.addEventListener('submit', event => {
      event.preventDefault();
      const name = new FormData(event.target as HTMLFormElement).get('name')?.toString().trim();
      if (name) void send('join', { name });
    });
  }

  async function send(path: string, body?: unknown) {
    if (busy) return;
    busy = true;
    note = '';
    draw();
    try {
      const result = await api<MafiaResponse>(`${endpoint}/mafia/${path}`, 'POST', body);
      version = result.version;
      table = result.table;
      me = result.me ?? null;
      canJoin = Boolean(result.canJoin);
      pick = undefined;
      onChange();
    } catch (error) { note = message(error); }
    finally { busy = false; draw(); }
  }

  async function pull() {
    window.clearTimeout(timer);
    if (!visible || !section.isConnected) return;
    try {
      const result = await api<MafiaResponse>(`${endpoint}/mafia?since=${version}`);
      if (!result.same) {
        version = result.version;
        table = result.table;
        me = result.me ?? null;
        canJoin = Boolean(result.canJoin);
        pick = undefined;
        if (!busy) draw();
        onChange();
      }
    } catch { /* guest connection banner */ }
    timer = window.setTimeout(() => { void pull(); }, document.hidden ? 6000 : 2000);
  }

  section.addEventListener('click', event => {
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-target],[data-mafia]');
    if (!el || busy) return;
    if (el.dataset.target === 'skip') { pick = null; draw(); return; }
    if (el.dataset.target) { pick = Number(el.dataset.target); draw(); return; }
    if (el.dataset.mafia === 'leave') { void send('leave'); return; }
    if (el.dataset.mafia === 'go' && table && me) {
      const step = table.step;
      if (me.nightAct && me.nightAct.chosen === null && pick !== undefined && pick !== null) {
        void send('night', { step, target: pick });
        return;
      }
      if (table.phase === 'day' && me.dayVote === null && pick !== undefined && pick !== null) {
        void send('vote', { step, target: pick });
        return;
      }
      if (table.phase === 'day' && me.dayVote === null && pick === null) {
        void send('vote', { step, target: null });
      }
    }
  });

  draw();
  return {
    show(on: boolean) {
      visible = on;
      if (on) { version = 0; void pull(); }
      else window.clearTimeout(timer);
    },
  };
}