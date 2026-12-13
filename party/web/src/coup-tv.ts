import './coup.css';
import { api, escape } from './common';
import { ROLES, cardBack, cardFace, roleInfo, sackArt, type Role } from './coup-art';
import type { CoupLog, CoupResponse, CoupSummary, CoupTable, Place } from './coup-types';

// Seat centres as percentages of the screen, clockwise from the top left.
const LAYOUTS: Record<number, [number, number][]> = {
  2: [[15, 50], [85, 50]],
  3: [[14, 44], [86, 44], [50, 86]],
  4: [[14, 41], [86, 41], [72, 86], [28, 86]],
  5: [[13, 40], [87, 40], [84, 79], [50, 88], [16, 79]],
  6: [[13, 38], [87, 38], [86, 75], [63, 88], [37, 88], [14, 75]],
};
const PILE = [7, 6, 5, 4, 3, 1];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;

function swapText(node: HTMLElement, text: string) {
  if (node.textContent === text) return;
  const had = Boolean(node.textContent);
  node.textContent = text;
  if (had && !still()) node.animate([
    { opacity: 0, transform: 'translateY(-.3em)', filter: 'blur(5px)' },
    { opacity: 1, transform: 'none', filter: 'blur(0)' },
  ], { duration: 650, easing: 'cubic-bezier(.33,.1,.25,1)' });
}

function seatCard(): string {
  return `<div class="coup-card"><div class="coup-card-inner"><div class="coup-side coup-back-side">${cardBack()}</div>
    <div class="coup-side front"></div></div></div>`;
}

export function coupTv(stage: HTMLElement, endpoint: string, celebrate: () => void) {
  const root = document.createElement('section');
  root.className = 'coup-tv';
  root.hidden = true;
  root.setAttribute('aria-label', 'Naughty or Nice');
  root.innerHTML = `
    <div class="coup-felt" aria-hidden="true"></div>
    <header class="coup-head">
      <p class="coup-kicker">Naughty or Nice<span class="coup-round"></span></p>
      <h2 class="coup-title" aria-live="polite"></h2>
      <p class="coup-detail"></p>
      <div class="coup-timer" aria-hidden="true"><span></span></div>
    </header>
    <ol class="coup-log" aria-label="What just happened"></ol>
    <div class="coup-centre">
      <div class="coup-bank"><div class="coup-pile" aria-hidden="true"></div><span class="coup-centre-label">Bank</span><strong class="coup-bank-n"></strong></div>
      <div class="coup-sack">${sackArt}<span class="coup-centre-label">Sack</span><strong class="coup-sack-n"></strong></div>
    </div>
    <p class="coup-moment" role="status" hidden></p>
    <div class="coup-seats"></div>
    <div class="coup-lobby" hidden>
      <p class="coup-kicker">Tonight’s game</p>
      <h2 class="coup-lobby-title">Naughty <em>or</em> Nice</h2>
      <p class="coup-lobby-join">Join from the party menu on your phone</p>
      <div class="coup-lobby-row"><img class="coup-lobby-qr" alt=""><ul class="coup-lobby-names"></ul></div>
      <div class="coup-cast">${ROLES.map(role => `<figure>
        <div class="coup-card up"><div class="coup-card-inner"><div class="coup-side coup-back-side">${cardBack()}</div>
        <div class="coup-side front">${cardFace(role)}</div></div></div>
        <figcaption>${[roleInfo[role].power, roleInfo[role].counter].filter(Boolean).join('. ')}</figcaption></figure>`).join('')}</div>
      <p class="coup-lobby-rule">Take turns to grab coins. Claim any character, true or not. If you think someone is bluffing, challenge them. Whoever is wrong loses a card. Lose both and you are out.</p>
    </div>
    <div class="coup-finale" hidden><p class="coup-kicker">Last one on the nice list</p><h2></h2><ul class="coup-wins"></ul></div>
    <p class="coup-drinks" hidden></p>
    <div class="coup-fly" aria-hidden="true"></div>`;
  stage.querySelector('.scrim')?.after(root);

  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const seatsBox = $('.coup-seats');
  const fly = $('.coup-fly');
  let table: CoupTable | null = null;
  let version = 0;
  let active = false;
  let polling = 0;
  let offset = 0;
  let seatKey = '';
  let lastLog = -1;
  // Coins still in the air, so the numbers count up as they land.
  const arriving = new Map<Place, number>();
  const leaving = new Map<Place, number>();
  let momentTimer = 0;
  let winnerShown = '';
  const showing = new Set<string>();

  function place(where: Place): HTMLElement | null {
    if (where === 'bank') return $('.coup-pile');
    return seatsBox.querySelector<HTMLElement>(`[data-seat="${where}"] .coup-seat-coin`);
  }

  function centre(node: HTMLElement) {
    const box = node.getBoundingClientRect();
    const frame = root.getBoundingClientRect();
    return { x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2 };
  }

  function shown(where: Place): number {
    if (!table) return 0;
    const actual = where === 'bank' ? table.bank : table.players[where]?.coins ?? 0;
    return Math.max(0, actual - (arriving.get(where) ?? 0) + (leaving.get(where) ?? 0));
  }

  const adjust = (map: Map<Place, number>, where: Place, by: number) => map.set(where, Math.max(0, (map.get(where) ?? 0) + by));

  function drawNumbers() {
    if (!table) return;
    $('.coup-bank-n').textContent = String(shown('bank'));
    const pile = $('.coup-pile');
    const want = Math.min(26, Math.ceil(shown('bank') / 2));
    while (pile.children.length < want) {
      const index = pile.children.length;
      let row = 0;
      let start = 0;
      while (index >= start + PILE[row]) { start += PILE[row]; row += 1; }
      const inRow = index - start;
      const coin = document.createElement('span');
      coin.className = 'coup-coin';
      coin.style.left = `${50 + (inRow - (PILE[row] - 1) / 2) * 12 + ((index * 37) % 5) - 2}%`;
      coin.style.bottom = `${row * 11 + ((index * 53) % 4)}%`;
      coin.style.zIndex = String(row + 1);
      pile.append(coin);
    }
    while (pile.children.length > want) pile.lastElementChild?.remove();
    for (const player of table.players) {
      const node = seatsBox.querySelector<HTMLElement>(`[data-seat="${player.seat}"] .coup-seat-coins strong`);
      if (node) node.textContent = String(shown(player.seat));
    }
  }

  function flyCoins(from: Place, to: Place, count: number, delay: number) {
    const start = place(from);
    const end = place(to);
    if (!start || !end || still()) return 0;
    const a = centre(start);
    const b = centre(end);
    const coins = Math.min(count, 7);
    adjust(arriving, to, count);
    adjust(leaving, from, count);
    for (let i = 0; i < coins; i += 1) {
      const coin = document.createElement('span');
      coin.className = 'coup-coin coup-fly-coin';
      coin.style.left = `${a.x}px`;
      coin.style.top = `${a.y}px`;
      fly.append(coin);
      const lift = Math.min(220, 80 + Math.abs(b.x - a.x) * 0.18);
      const wobble = (i % 2 ? 1 : -1) * (10 + i * 4);
      const animation = coin.animate([
        { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.08 },
        { transform: `translate(calc(-50% + ${(b.x - a.x) / 2 + wobble}px), calc(-50% + ${(b.y - a.y) / 2 - lift}px)) scale(1.35) rotate(${wobble * 4}deg)`, offset: 0.5 },
        { transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(1)`, opacity: 1, offset: 0.94 },
        { transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(.8)`, opacity: 0 },
      ], { duration: 1150, delay: delay + i * 140, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'backwards' });
      const share = i === coins - 1 ? count - (coins - 1) : 1;
      window.setTimeout(() => {
        adjust(leaving, from, -share);
        drawNumbers();
      }, delay + i * 140);
      const land = () => {
        coin.remove();
        adjust(arriving, to, -share);
        drawNumbers();
        (end.closest('.coup-seat-coins') ?? end.closest('.coup-bank'))?.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
      };
      animation.onfinish = land;
      animation.oncancel = land;
    }
    return delay + coins * 140 + 1150;
  }

  function moment(text: string) {
    const node = $('.coup-moment');
    node.textContent = text;
    node.hidden = false;
    node.classList.remove('go');
    void node.offsetWidth;
    node.classList.add('go');
    window.clearTimeout(momentTimer);
    momentTimer = window.setTimeout(() => { node.hidden = true; }, 3600);
  }

  function showProof(entry: CoupLog) {
    const card = seatsBox.querySelectorAll<HTMLElement>(`[data-seat="${entry.claimant}"] .coup-card`)[entry.slot ?? 0];
    if (!card || !entry.role) return;
    const key = `${entry.claimant}:${entry.slot}`;
    showing.add(key);
    card.querySelector('.front')!.innerHTML = cardFace(entry.role);
    card.classList.add('up', 'proved');
    window.setTimeout(() => {
      card.classList.remove('up');
      window.setTimeout(() => {
        card.classList.remove('proved');
        showing.delete(key);
        const sack = $('.coup-sack');
        if (!still()) sack.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08) rotate(-3deg)' }, { transform: 'scale(1)' }],
          { duration: 700, easing: 'ease-out' });
        if (table) drawSeats(table);
      }, 900);
    }, 2600);
  }

  function playLog(entries: CoupLog[]) {
    let delay = 0;
    // After a long gap (a sleeping TV), only the last few moves are worth animating.
    const animated = new Set(entries.filter(entry => entry.moves?.length).slice(-4));
    for (const entry of entries) {
      for (const move of animated.has(entry) ? entry.moves ?? [] : []) {
        if (move.n > 0) delay = Math.max(delay, flyCoins(move.from, move.to, move.n, delay ? delay - 700 : 0));
      }
      if (entry.kind === 'proved') { showProof(entry); moment(entry.text); }
      if (entry.kind === 'caught') {
        moment(entry.text);
        const seat = seatsBox.querySelector<HTMLElement>(`[data-seat="${entry.claimant}"]`);
        if (seat && !still()) seat.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(calc(-50% - 10px),-50%)' },
          { transform: 'translate(calc(-50% + 10px),-50%)' }, { transform: 'translate(-50%,-50%)' }], { duration: 420, iterations: 2 });
      }
      if (entry.kind === 'blocked' || entry.kind === 'out') moment(entry.text);
    }
    drawNumbers();
  }

  function buildSeats(data: CoupTable) {
    const layout = LAYOUTS[data.players.length] ?? LAYOUTS[6];
    seatsBox.innerHTML = data.players.map(player => {
      const [x, y] = layout[player.seat];
      return `<div class="coup-seat" data-seat="${player.seat}" style="left:${x}%;top:${y}%">
        <div class="coup-seat-glow" aria-hidden="true"></div>
        <div class="coup-seat-cards">${player.cards.map(() => seatCard()).join('')}</div>
        <p class="coup-seat-name">${escape(player.name)}</p>
        <p class="coup-seat-coins"><span class="coup-coin coup-seat-coin"></span><strong></strong></p>
        <p class="coup-seat-tag"></p>
      </div>`;
    }).join('');
  }

  function drawSeats(data: CoupTable) {
    const window_ = data.window;
    for (const player of data.players) {
      const seat = seatsBox.querySelector<HTMLElement>(`[data-seat="${player.seat}"]`);
      if (!seat) continue;
      const turn = data.phase !== 'over' && data.phase !== 'lobby' && data.turn === player.seat;
      seat.classList.toggle('on', turn);
      seat.classList.toggle('out', player.out);
      seat.classList.toggle('aimed', Boolean(data.action && data.action.target === player.seat && data.phase !== 'turn'));
      seat.classList.toggle('winner', data.winner === player.seat);
      seat.classList.toggle('losing', data.losing === player.seat);
      const waiting = Boolean(window_ && window_.eligible.includes(player.seat) && !window_.passed.includes(player.seat));
      const passed = Boolean(window_ && window_.passed.includes(player.seat));
      const tag = player.out ? 'Out in the cold'
        : data.winner === player.seat ? 'Wins'
        : data.losing === player.seat ? 'Choosing a card to lose'
        : data.block?.by === player.seat && data.phase === 'respond' ? 'Blocks'
        : waiting ? 'Thinking'
        : passed ? 'Let it go'
        : turn && data.phase === 'turn' ? (player.coins >= 10 ? 'Must use the naughty list' : 'Their turn')
        : turn && data.phase === 'swap' ? 'Swapping'
        : '';
      const tagNode = seat.querySelector<HTMLElement>('.coup-seat-tag')!;
      if (tagNode.textContent !== tag) tagNode.textContent = tag;
      tagNode.classList.toggle('thinking', waiting);
      seat.querySelectorAll<HTMLElement>('.coup-card').forEach((card, slot) => {
        if (showing.has(`${player.seat}:${slot}`)) return;
        const info = player.cards[slot];
        const face = card.querySelector<HTMLElement>('.front')!;
        if (info?.lost && info.role) {
          if (card.dataset.role !== info.role) {
            face.innerHTML = cardFace(info.role);
            card.dataset.role = info.role;
            if (still()) card.classList.add('up', 'lost');
            else requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('up', 'lost')));
          }
        } else if (card.dataset.role) {
          card.dataset.role = '';
          card.classList.remove('up', 'lost');
        }
      });
    }
  }

  function drawLog(data: CoupTable) {
    const list = $('.coup-log');
    const recent = data.log.filter(entry => entry.kind !== 'deal' && entry.kind !== 'gain').slice(-4).reverse();
    list.innerHTML = recent.map((entry, index) => `<li class="${index === 0 ? 'new' : ''}">${escape(entry.text)}</li>`).join('');
  }

  function drawLobby(data: CoupTable) {
    const lobby = $('.coup-lobby');
    lobby.hidden = data.phase !== 'lobby';
    if (lobby.hidden) return;
    const qr = document.querySelector<HTMLImageElement>('#qr-code');
    const mine = $<HTMLImageElement>('.coup-lobby-qr');
    if (qr?.src && mine.src !== qr.src) mine.src = qr.src;
    mine.hidden = !qr?.src;
    const names = $('.coup-lobby-names');
    const html = data.players.length
      ? data.players.map(p => `<li>${escape(p.name)}</li>`).join('') + (data.players.length < 6 ? `<li class="seat-free">${6 - data.players.length} ${data.players.length === 5 ? 'seat' : 'seats'} left</li>` : '')
      : '<li class="seat-free">Up to 6 can play</li>';
    if (names.innerHTML !== html) names.innerHTML = html;
  }

  function drawFinale(data: CoupTable) {
    const finale = $('.coup-finale');
    finale.hidden = data.phase !== 'over' || data.winner === null;
    if (finale.hidden) return;
    const winner = data.players[data.winner!];
    finale.querySelector('h2')!.innerHTML = `${escape(winner.name)} <em>wins</em>`;
    finale.querySelector('.coup-wins')!.innerHTML = data.wins.map(w =>
      `<li><span>${escape(w.name)}</span><strong>${w.n}</strong></li>`).join('');
    const key = `${data.round}:${data.winner}`;
    if (winnerShown !== key) { winnerShown = key; celebrate(); }
  }

  function tickTimer() {
    const bar = $('.coup-timer');
    if (!table || table.deadline === null || table.phase === 'lobby' || table.phase === 'over') { bar.classList.remove('live'); return; }
    const total = table.phase === 'respond' ? table.settings.respond : table.phase === 'turn' ? table.settings.turn
      : table.phase === 'lose' ? 30 : 45;
    const left = Math.max(0, table.deadline - (Date.now() / 1000 + offset));
    bar.classList.add('live');
    bar.classList.toggle('urgent', left < 4 && table.phase === 'respond');
    bar.querySelector<HTMLElement>('span')!.style.width = `${Math.min(100, (left / total) * 100)}%`;
  }

  function drawDrinks() {
    const count = document.querySelectorAll('#order-cards > *:not(.leaving)').length;
    const node = $('.coup-drinks');
    node.hidden = !count;
    node.textContent = count === 1 ? '1 drink order waiting' : `${count} drink orders waiting`;
  }

  function apply(data: CoupTable) {
    const first = table === null;
    const key = `${data.round}:${data.phase === 'lobby' ? 'lobby' : 'game'}:${data.players.map(p => p.name).join('|')}`;
    if (key !== seatKey) {
      seatKey = key;
      buildSeats(data);
      lastLog = data.phase === 'lobby' ? data.logId : Math.max(lastLog, -1);
    }
    const fresh = first || lastLog < 0 ? [] : data.log.filter(entry => entry.id > lastLog);
    const dealt = data.log.some(entry => entry.kind === 'deal' && entry.id > lastLog);
    table = data;
    root.dataset.phase = data.phase;
    root.dataset.players = String(data.players.length);
    swapText($('.coup-title'), data.phase === 'lobby' ? '' : data.title);
    swapText($('.coup-detail'), data.phase === 'lobby' ? '' : data.detail);
    $('.coup-round').textContent = data.round > 1 ? ` · Game ${data.round}` : '';
    $('.coup-sack-n').textContent = String(data.sack);
    drawSeats(data);
    drawLog(data);
    drawLobby(data);
    drawFinale(data);
    if (fresh.length && !dealt) playLog(fresh);
    else drawNumbers();
    if (dealt && !still()) {
      seatsBox.querySelectorAll<HTMLElement>('.coup-card').forEach((card, index) => card.animate([
        { transform: 'translateY(-40vh) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 },
      ], { duration: 900, delay: index * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    }
    lastLog = data.logId;
    tickTimer();
  }

  async function pull() {
    if (!active) return;
    try {
      const result = await api<CoupResponse>(`${endpoint}/coup?since=${version}`);
      if (result.serverNow) offset = result.serverNow - Date.now() / 1000;
      if (!result.same) {
        version = result.version;
        if (result.table) apply(result.table);
        else setActive(false);
      }
    } catch { /* the main refresh shows connection problems */ }
    if (active) polling = window.setTimeout(() => { void pull(); }, document.hidden ? 4000 : 800);
  }

  function setActive(on: boolean) {
    if (on === active) return;
    active = on;
    stage.classList.toggle('coup-on', on);
    window.clearTimeout(polling);
    if (on) {
      root.hidden = false;
      root.classList.remove('leaving');
      void pull();
    } else {
      root.classList.add('leaving');
      window.setTimeout(() => {
        if (active) return;
        root.hidden = true;
        root.classList.remove('leaving');
        table = null;
        arriving.clear();
        leaving.clear();
        seatKey = '';
        lastLog = -1;
        version = 0;
      }, 900);
    }
  }

  window.setInterval(() => { if (active) { tickTimer(); drawDrinks(); } }, 250);

  return {
    update(summary: CoupSummary | null | undefined) {
      setActive(Boolean(summary));
    },
  };
}

export type { Role };
