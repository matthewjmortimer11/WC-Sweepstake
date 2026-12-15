import './coup.css';
import { api, ApiError, escape, message } from './common';
import { ROLES, cardBack, cardFace, portrait, roleInfo, type Role } from './coup-art';
import { moveNames, type CoupMe, type CoupOption, type CoupResponse, type CoupSummary, type CoupTable } from './coup-types';

const cheat = `<details class="coup-ph-cheat">
  <summary>Who does what</summary>
  <ul>${ROLES.map(role => `<li><span class="coup-ph-mini" style="--card:${roleInfo[role].colour}">${portrait(role)}</span>
    <span><strong>${roleInfo[role].name}</strong>${[roleInfo[role].power, roleInfo[role].counter].filter(Boolean).join('. ')}.</span></li>`).join('')}
  </ul>
  <p>Anyone can take 1, take 2 (Santa can block it) or pay 7 for the naughty list. With 10 coins you must use the naughty list.</p>
  <p>Claim any character, true or not. Think someone is bluffing? Challenge them. Whoever is wrong loses a card. Lose both and you are out.</p>
</details>`;

function card(role: Role | null, lost = false, extra = ''): string {
  return `<div class="coup-card${lost ? ' up lost' : ''} ${extra}"><div class="coup-card-inner">
    <div class="coup-side coup-back-side">${cardBack()}</div>
    <div class="coup-side front">${role ? cardFace(role) : ''}</div></div></div>`;
}

export function coupPhone(section: HTMLElement, endpoint: string, defaultName: () => string, onChange: () => void) {
  let table: CoupTable | null = null;
  let me: CoupMe | null = null;
  let canJoin = false;
  let version = 0;
  let visible = false;
  let timer = 0;
  let offset = 0;
  let busy = false;
  let note = '';
  let pick: string | null = null;
  let target: number | null = null;
  let loseSlot: number | null = null;
  let keep: number[] = [];
  let lastStep = -1;
  let drawnKey = '';
  let loaded = false;
  let buzzed = '';

  section.classList.add('coup-phone');

  function status(): [string, string] {
    if (!table) return ['Naughty or Nice', loaded ? 'The table is closed' : ''];
    if (table.phase === 'lobby') return ['Naughty or Nice', me ? 'You’re in. The host starts the game.' : 'Join the table to play'];
    if (!me || table.phase === 'over') return [table.title, table.detail];
    if (me.out) return ['You’re out', 'Watch the TV and stay for the next game'];
    if (me.act) return ['Your turn', me.coins >= 10 ? 'With 10 coins you must use the naughty list' : 'Choose a move'];
    if (me.lose) return ['Lose a card', 'Choose which card to give up'];
    if (me.swap) return ['Swap cards', `Keep ${me.swap.keep}, the rest go back in the sack`];
    return [table.title, table.detail];
  }

  function hand(): string {
    if (!me || table?.phase === 'lobby') return '';
    const open = me.lose || Boolean(me.swap);
    return `<div class="coup-ph-hand${open ? ' open' : ''}" role="button" tabindex="0" aria-label="Hold to see your cards">
      ${me.cards.map((c, slot) => card(c.role, c.lost, `${me!.lose && !c.lost ? 'choosable' : ''}${loseSlot === slot ? ' chosen' : ''}" data-slot="${slot}`)).join('')}
    </div><p class="coup-ph-hint">${me.out ? 'Both cards are face up' : open ? '' : 'Hold to peek at your cards'}</p>`;
  }

  function actionRow(option: CoupOption): string {
    const info = moveNames[option.kind];
    const art = option.claim ? `<span class="coup-ph-mini" style="--card:${roleInfo[option.claim].colour}">${portrait(option.claim)}</span>`
      : `<span class="coup-ph-mini plain">${option.kind === 'naughty' ? '7' : option.kind === 'aid' ? '+2' : '+1'}</span>`;
    const tag = option.claim ? `<em class="coup-ph-tag ${option.bluff ? 'bluff' : 'true'}">${option.bluff ? 'Bluff' : 'You have it'}</em>` : '';
    return `<button type="button" class="coup-ph-move${pick === option.kind ? ' picked' : ''}" data-move="${option.kind}" ${option.allowed ? '' : 'disabled'}>
      ${art}<span><strong>${info.label}</strong><small>${option.allowed ? escape(info.note) : escape(option.reason)}</small></span>${tag}</button>`;
  }

  function controls(): string {
    if (!table) return '';
    if (table.phase === 'lobby') {
      if (me) return `<div class="coup-ph-lobby"><ul class="coup-ph-names">${table.players.map(p => `<li>${escape(p.name)}</li>`).join('')}</ul>
        <button type="button" class="btn quiet" data-coup="leave">Leave the table</button></div>`;
      if (!canJoin) return '<p class="coup-ph-wait">The table is full. You can watch on the TV.</p>';
      return `<form class="coup-ph-join stack"><label>Your name <input name="name" maxlength="20" autocomplete="nickname" required value="${escape(defaultName())}"></label>
        <button class="btn primary" type="submit">Join the table</button></form>
        ${table.players.length ? `<p class="small">At the table: ${table.players.map(p => escape(p.name)).join(', ')}</p>` : ''}`;
    }
    if (!me) return '';
    if (me.act) {
      const chosen = me.act.find(option => option.kind === pick);
      if (chosen?.target) {
        const others = table.players.filter(p => !p.out && p.seat !== me!.seat);
        return `<div class="coup-ph-confirm"><p class="coup-ph-ask">${moveNames[chosen.kind].label}: who?</p>
          <div class="coup-ph-targets">${others.map(p => `<button type="button" class="coup-ph-target${target === p.seat ? ' picked' : ''}" data-target="${p.seat}">
            <strong>${escape(p.name)}</strong><small>${p.coins} ${p.coins === 1 ? 'coin' : 'coins'} · ${p.cards.filter(c => !c.lost).length} ${p.cards.filter(c => !c.lost).length === 1 ? 'card' : 'cards'}</small></button>`).join('')}</div>
          <div class="flow"><button type="button" class="btn primary" data-coup="go" ${target === null ? 'disabled' : ''}>${target === null ? 'Choose a player' : `${moveNames[chosen.kind].label}: ${escape(table.players[target].name)}`}</button>
          <button type="button" class="btn quiet" data-coup="back">Back</button></div></div>`;
      }
      if (chosen) return `<div class="coup-ph-confirm"><p class="coup-ph-ask">${moveNames[chosen.kind].label}?</p>
        <div class="flow"><button type="button" class="btn primary" data-coup="go">${moveNames[chosen.kind].label}</button>
        <button type="button" class="btn quiet" data-coup="back">Back</button></div></div>`;
      return `<div class="coup-ph-moves">${me.act.map(actionRow).join('')}</div>`;
    }
    if (me.respond.pass) {
      const blocks = me.respond.block.map(role => `<button type="button" class="coup-ph-answer block" data-block="${role}">
        <span class="coup-ph-mini" style="--card:${roleInfo[role].colour}">${portrait(role)}</span><span><strong>Block</strong><small>as ${roleInfo[role].name}</small></span></button>`).join('');
      return `<div class="coup-ph-answers">
        ${me.respond.challenge ? '<button type="button" class="coup-ph-answer challenge" data-answer="challenge"><span><strong>Challenge</strong><small>I think it’s a bluff</small></span></button>' : ''}
        ${blocks}
        <button type="button" class="coup-ph-answer pass" data-answer="pass"><span><strong>Let it go</strong></span></button></div>`;
    }
    if (me.lose) return `<button type="button" class="btn primary wide" data-coup="lose" ${loseSlot === null ? 'disabled' : ''}>
      ${loseSlot === null ? 'Tap the card to lose' : `Lose ${roleInfo[me.cards[loseSlot].role].name}`}</button>`;
    if (me.swap) {
      const swap = me.swap;
      return `<div class="coup-ph-swap">${swap.options.map((role, index) => `<button type="button" class="coup-ph-pick${keep.includes(index) ? ' picked' : ''}" data-keep="${index}">
        ${card(role, false, 'up')}<small>${index < swap.keep ? 'In your hand' : 'From the sack'}</small></button>`).join('')}</div>
        <button type="button" class="btn primary wide" data-coup="swap" ${keep.length === swap.keep ? '' : 'disabled'}>
        ${keep.length === swap.keep ? 'Keep these' : `Choose ${swap.keep - keep.length} more`}</button>`;
    }
    if (table.phase === 'over') return '<p class="coup-ph-wait">The host can start another game.</p>';
    return '';
  }

  function others(): string {
    if (!table || table.phase === 'lobby') return '';
    return `<ul class="coup-ph-table">${table.players.map(p => `<li class="${p.out ? 'out' : ''}${table!.turn === p.seat && table!.phase !== 'over' ? ' on' : ''}">
      <span class="coup-ph-who">${escape(p.name)}${me?.seat === p.seat ? ' <em>you</em>' : ''}</span>
      <span class="coup-ph-cards">${p.cards.map(c => c.lost && c.role ? `<span class="coup-ph-mini lost" style="--card:${roleInfo[c.role].colour}">${portrait(c.role)}</span>`
        : '<span class="coup-ph-back"></span>').join('')}</span>
      <span class="coup-ph-purse"><span class="coup-coin"></span>${p.coins}</span></li>`).join('')}</ul>`;
  }

  function draw() {
    const [title, detail] = status();
    const coins = me && table?.phase !== 'lobby' ? `<span class="coup-ph-coins"><span class="coup-coin"></span>${me.coins}</span>` : '';
    section.innerHTML = `<header class="coup-ph-top"><div><p class="eyebrow">Naughty or Nice</p>
        <h2 id="coup-title" tabindex="-1">${escape(title)}</h2><p class="coup-ph-detail">${escape(detail)}</p></div>${coins}</header>
      <div class="coup-ph-bar"><span></span></div>
      ${hand()}
      <p class="feedback${note ? ' error' : ''}" role="status">${escape(note)}</p>
      <div class="coup-ph-controls">${controls()}</div>
      ${others()}
      ${cheat.replace('<details', table?.phase === 'lobby' ? '<details open' : '<details')}`;
    section.classList.toggle('your-turn', Boolean(me?.act || me?.respond.pass || me?.lose || me?.swap));
    tick();
  }

  function tick() {
    const bar = section.querySelector<HTMLElement>('.coup-ph-bar');
    if (!bar || !table) return;
    const live = table.deadline !== null && table.phase !== 'lobby' && table.phase !== 'over';
    bar.classList.toggle('live', live);
    if (!live) return;
    const total = table.phase === 'respond' ? table.settings.respond : table.phase === 'turn' ? table.settings.turn : table.phase === 'lose' ? 30 : 45;
    const left = Math.max(0, table.deadline! - (Date.now() / 1000 + offset));
    bar.querySelector<HTMLElement>('span')!.style.width = `${Math.min(100, (left / total) * 100)}%`;
  }

  function take(result: CoupResponse) {
    if (result.serverNow) offset = result.serverNow - Date.now() / 1000;
    if (result.same) return;
    version = result.version;
    loaded = true;
    table = result.table;
    me = result.me ?? null;
    canJoin = Boolean(result.canJoin);
    if (table && table.step !== lastStep) {
      lastStep = table.step;
      pick = null; target = null; loseSlot = null; keep = [];
    }
    // Buzz once when something new needs this player, not every time someone else answers.
    const need = me?.act ? `act:${table?.step}` : me?.respond.pass ? `respond:${table?.window?.id}`
      : me?.lose ? `lose:${table?.step}` : me?.swap ? `swap:${table?.step}` : '';
    if (need && need !== buzzed) navigator.vibrate?.(40);
    buzzed = need;
    const key = JSON.stringify([table, me, canJoin]);
    if (key !== drawnKey) {
      drawnKey = key;
      draw();
    }
  }

  async function pull() {
    window.clearTimeout(timer);
    if (!visible) return;
    try {
      take(await api<CoupResponse>(`${endpoint}/coup?since=${version}`));
    } catch { /* the hub shows connection problems */ }
    if (visible) timer = window.setTimeout(() => { void pull(); }, document.hidden ? 5000 : 700);
  }

  async function send(path: string, payload: unknown = {}) {
    if (busy) return;
    busy = true;
    section.classList.add('busy');
    try {
      note = '';
      take(await api<CoupResponse>(`${endpoint}/coup/${path}`, 'POST', payload));
      onChange();
    } catch (error) {
      note = message(error);
      drawnKey = '';
      if (error instanceof ApiError && error.status === 409) { version = 0; await pull(); }
      else draw();
    } finally {
      busy = false;
      section.classList.remove('busy');
    }
  }

  const peek = (on: boolean) => section.classList.toggle('peek', on);
  section.addEventListener('pointerdown', event => {
    if ((event.target as Element).closest('.coup-ph-hand:not(.open)')) peek(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) section.addEventListener(type, () => peek(false));
  section.addEventListener('contextmenu', event => {
    if ((event.target as Element).closest('.coup-ph-hand')) event.preventDefault();
  });
  section.addEventListener('keydown', event => {
    if ((event.target as Element).closest('.coup-ph-hand') && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); peek(true); }
  });
  section.addEventListener('keyup', () => peek(false));

  section.addEventListener('submit', event => {
    event.preventDefault();
    const name = (new FormData(event.target as HTMLFormElement).get('name') as string || '').trim();
    if (name) void send('join', { name });
  });

  section.addEventListener('click', event => {
    const el = (event.target as Element).closest<HTMLElement>('button, .coup-card.choosable');
    if (!el || !table) return;
    const step = table.step;
    if (el.dataset.move) { pick = el.dataset.move; target = null; draw(); return; }
    if (el.dataset.target) { target = Number(el.dataset.target); draw(); return; }
    if (el.dataset.answer) { void send('respond', { step: table.window?.id ?? step, choice: el.dataset.answer }); return; }
    if (el.dataset.block) { void send('respond', { step: table.window?.id ?? step, choice: 'block', role: el.dataset.block }); return; }
    if (el.dataset.keep) {
      const index = Number(el.dataset.keep);
      keep = keep.includes(index) ? keep.filter(i => i !== index) : [...keep, index].slice(-(me?.swap?.keep ?? 2));
      draw();
      return;
    }
    if (el.classList.contains('choosable')) { loseSlot = Number(el.dataset.slot); draw(); return; }
    switch (el.dataset.coup) {
      case 'back': pick = null; target = null; draw(); break;
      case 'go': if (pick) void send('act', { step, kind: pick, ...(target === null ? {} : { target }) }); break;
      case 'lose': if (loseSlot !== null) void send('lose', { step, slot: loseSlot }); break;
      case 'swap': void send('swap', { step, keep }); break;
      case 'leave': void send('leave'); break;
    }
  });

  window.setInterval(() => { if (visible) tick(); }, 250);
  draw();

  return {
    show(on: boolean) {
      visible = on;
      if (on) { drawnKey = ''; version = 0; void pull(); }
      else window.clearTimeout(timer);
    },
  };
}

export function hubStatus(summary: CoupSummary | null | undefined): string {
  if (!summary) return '';
  if (summary.needsYou) return 'Your move';
  if (summary.phase === 'lobby') return summary.seated ? 'You’re in. Waiting to start' : summary.players ? `Join the table · ${summary.players} in` : 'Join the table';
  if (summary.phase === 'over') return 'Game over';
  return summary.seated ? 'Game on' : 'Game on. Watch the TV';
}
