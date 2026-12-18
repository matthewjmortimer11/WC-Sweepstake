import QRCode from 'qrcode';
import './fonts';
import './display.css';
import { coupTv } from './coup-tv';
import { mafiaTv } from './mafia-tv';
import { tvMoments } from './tv-moments';
import spotifyLogo from './spotify-white.png';
import starterMenu from '../../menu.json';
import { api, ApiError, element, escape, message, poll, setBusy, useStorage } from './common';
import { displayPollMarkup } from './game-poll';
import { displayQuizMarkup } from './quiz';
import { photos } from './photos';
import { rulesIllustration } from './rules-illustrations';
import { boardPage, pageAt, planRules, SPOT_SECONDS, type RulesPage } from './rules-plan';
import { pageMarkup, presentationMarkup } from './rules-present';
import { createSnow } from './snow';
import { createClock } from './clock-snow';
import { removeGently, reveal, settleText } from './motion';
import { createSnowBurst } from './snow-burst';
import { playIntro } from './intro';
import { createCrystals } from './stage-fx';
import { defaults, isMenuOpen, validateSettings, withQuery } from './settings';
import { lastOrdersClock, secondsLeft, timerText } from './timer';
import type { DisplayData, DisplayNotice, Drink, GamePoll, OrderService, PartyQuiz, RulesCard, ScreenState, Settings } from './types';

const id = location.pathname.split('/')[3] || 'christmas';
const endpoint = '/display/' + id;
const stage = element<HTMLElement>(document, '#stage');
const menu = element<HTMLElement>(stage, '#menu');
const backdrop = element<HTMLElement>(stage, '#backdrop');
const list = element<HTMLElement>(stage, '#list');
const tabs = element<HTMLElement>(stage, '#tabs');
const pair = element<HTMLElement>(stage, '#display-pair');
const qr = element<HTMLElement>(stage, '#display-qr');
const music = element<HTMLElement>(stage, '#display-music');
const ordersPanel = element<HTMLElement>(stage, '#tv-orders');
const orderCards = element<HTMLElement>(ordersPanel, '#order-cards');
const connection = element<HTMLElement>(stage, '#display-connection');
const rulesPanel = element<HTMLElement>(stage, '#tv-rules');
const pollPanel = element<HTMLElement>(stage, '#tv-game-poll');
const quizPanel = element<HTMLElement>(stage, '#tv-quiz');
const toastPanel = element<HTMLElement>(stage, '#tv-toast');
const lastOrdersPanel = element<HTMLElement>(stage, '#tv-last-orders');
const timerPanel = element<HTMLElement>(stage, '#tv-timer');
const timerLabel = element(timerPanel, '#tv-timer-label');
const timerCount = element(timerPanel, '#tv-timer-count');
const timerStatus = element(timerPanel, '#tv-timer-status');
const pending = element<HTMLElement>(stage, '#pending-alerts');
const storageKey = 'wheesht-party-display:' + id;
const query = new URLSearchParams(location.search);
const previewMode = query.get('preview') === '1';
const noMotion = matchMedia('(prefers-reduced-motion: reduce)');
const saved = useStorage<Pick<DisplayData, 'settings' | 'menu'>>('localStorage', storageKey);
const snow = createSnow(element(stage, '#snow'));
const crystals = createCrystals(element<HTMLCanvasElement>(stage, '#stage-fx'));
const snowWind = () => settings.snow.enabled ? (snow as { cfg?: { wind?: number } | null }).cfg?.wind ?? 14 : 14;
const snowBurst = createSnowBurst(element<HTMLCanvasElement>(stage, '#snow-burst'), snowWind);
const coupTable = coupTv(stage, endpoint, () => {
  snowBurst.start(15_000);
  stage.classList.add('snow-burst');
  window.setTimeout(() => stage.classList.remove('snow-burst'), 15_000);
});
const mafiaBoard = mafiaTv(stage, endpoint);
const moments = tvMoments(stage);
let snowSeen: number | null = null;
let snowNoteTimer = 0;
let snowFrostTimer = 0;
const clockFace = createClock(element(stage, '#time'), element<HTMLCanvasElement>(stage, '#clock-snow'), snowWind);
let changingPhoto = false;

let screen: ScreenState = { rules: null, timer: null };
let rulesKey = '';
let rulesPages: RulesPage[] = [];
let rulesSince = 0;
let rulesPage = -1;
let rulesShown = false;
let pollKey = '';
let quizKey = '';
let gamePoll: GamePoll | null = null;
let partyQuiz: PartyQuiz | null = null;
let presenting = false;
let timerOffset = 0;
let orderService: OrderService | undefined;
let settings = withQuery(validateSettings(saved?.settings ?? defaults), query);
type DisplayDrink = Pick<Drink, 'name' | 'category' | 'description' | 'serve' | 'available' | 'credit'>;
let drinks: DisplayDrink[] = previewMode
  ? starterMenu.drinks.map((drink: Omit<DisplayDrink, 'available' | 'description'> & { description?: string }) =>
    ({ ...drink, description: drink.description ?? '', available: true }))
  : saved?.menu ?? [];
let menuVersion = 0;
let photoIndex = 0;
let activePhotos = photos;
let photoTimer = 0;
let manual: boolean | undefined;
let scheduled: boolean | undefined;
let menuOpen = false;
let category = '';
let openUntil = 0;
let qrUrl = '';
let qrGeneration = 0;
let scrollPosition = 0;
let scrollHold = 90;
let scrollReturn = false;
let scrollPaused = false;
let resize = 0;
let clockTime = '';
let nextHeartbeat = 0;
let live = false;
const visibleCards = new Map<number, { key: string; card: HTMLElement }>();
const dismissing = new Set<number>();
let refreshGeneration = 0;
let latestNotices: DisplayNotice[] = [];
let wake: WakeLockSentinel | null = null;
let musicKey = '';
let musicUntil = 0;
type PlaybackProgress = { positionMs: number; durationMs: number; playing: boolean };
let progress: (PlaybackProgress & { received: number }) | null = null;
const waveHeights = [22, 34, 48, 31, 68, 42, 83, 55, 36, 63, 97, 71, 47, 34, 64, 88, 57, 35, 68, 89, 62, 31, 54, 72, 94, 57, 38, 65, 42, 80, 46, 69, 42, 30, 62, 38, 51, 29, 42, 21];
type DisplayTrack = { title: string; artists: string; url: string; requestedBy?: string };
type DisplayMusic = { state: 'off' | 'unavailable' } | {
  state: 'ready'; current: DisplayTrack | null; upcoming: DisplayTrack[]; remaining: number; progress?: PlaybackProgress | null;
};

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function showClock(now: Date) {
  const currentClock = clock.format(now);
  if (currentClock === clockTime) return;
  clockTime = currentClock;
  clockFace.set(currentClock);
  settleText(element(stage, '#date'), date.format(now));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.UTC(now.getFullYear(), 11, 25) - today) / 86400000);
  settleText(element(stage, '#countdown'),
    days > 1 ? days + ' days to Christmas' : days === 1 ? 'Christmas Eve' : days === 0 ? 'Christmas Day' : 'Season’s greetings');
}

function showPhoto(index: number) {
  photoIndex = index;
  for (const [selector, force] of [['.slide', false], ['#caption span', false], ['.bar', true]] as const) {
    [...stage.querySelectorAll<HTMLElement>(selector)].forEach((item, i) => {
      if (force && i === index) { item.classList.remove('is-active'); void item.offsetWidth; }
      item.classList.toggle('is-active', i === index);
      if (selector !== '.bar') item.setAttribute('aria-hidden', String(i !== index));
    });
  }
}

function renderPhotos() {
  const current = activePhotos[photoIndex]?.id;
  activePhotos = photos.filter(photo => !settings.photos.hidden.includes(photo.id));
  photoIndex = Math.max(0, activePhotos.findIndex(photo => photo.id === current));
  element(stage, '#photos').innerHTML = activePhotos.map(photo =>
    `<div class="slide"><img alt="${escape(photo.alt)}" src="${photo.src}" style="object-position:${photo.position};transform-origin:${photo.origin}"></div>`).join('');
  element(stage, '#bars').innerHTML = activePhotos.map(() => '<span class="bar"><i></i></span>').join('');
  element(stage, '#caption').innerHTML = activePhotos.map(photo => '<span>' + escape(photo.caption) + '</span>').join('');
}

function startPhotos() {
  const ms = settings.photos.everyMinutes * 60_000;
  document.documentElement.style.setProperty('--photo-ms', ms + 'ms');
  showPhoto(photoIndex);
  clearInterval(photoTimer);
  if (activePhotos.length > 1) {
    photoTimer = window.setInterval(() => changePhoto((photoIndex + 1) % activePhotos.length), ms);
  }
}

// Photo changes. Crossfade is the original slow fade; the others draw the
// incoming photo over the current one, then hand back to the normal slides.
function changePhoto(index: number) {
  const look = settings.look.transition;
  const slides = [...stage.querySelectorAll<HTMLElement>('.slide')];
  const incoming = slides[index], outgoing = slides[photoIndex];
  if (look === 'crossfade' || changingPhoto || !incoming || !outgoing || incoming === outgoing || noMotion.matches ||
      document.hidden || stage.classList.contains('intro-on') || !incoming.animate) { showPhoto(index); return; }
  changingPhoto = true;
  const photosEl = element<HTMLElement>(stage, '#photos');
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    photosEl.classList.add('tx-instant');
    showPhoto(index);
    incoming.classList.remove('tx-in');
    incoming.getAnimations().forEach(animation => animation.cancel());
    outgoing.getAnimations().forEach(animation => animation.cancel());
    photosEl.querySelector('.tx-strips')?.remove();
    requestAnimationFrame(() => requestAnimationFrame(() => photosEl.classList.remove('tx-instant')));
    changingPhoto = false;
  };
  window.setTimeout(finish, 9000);
  const irisFrom = (x: number, y: number) => {
    incoming.classList.add('tx-in');
    const at = `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`;
    incoming.animate([{ clipPath: `circle(0% at ${at})`, transform: 'scale(1.14)' }, { clipPath: `circle(150% at ${at})`, transform: 'scale(1)' }],
      { duration: 2600, easing: 'cubic-bezier(.77,0,.18,1)', fill: 'both' }).onfinish = finish;
  };
  if (look === 'iris') irisFrom(0.5, 0.42);
  else if (look === 'crystal') {
    const x = 0.64, y = 0.4;
    crystals.grow({ x: stage.clientWidth * x, y: stage.clientHeight * y, r: stage.clientHeight * 0.23, grow: 2300, hold: 500, onShatter: () => irisFrom(x, y) });
  } else if (look === 'blur') {
    incoming.classList.add('tx-in');
    incoming.animate([{ opacity: 0, filter: 'blur(28px)', transform: 'scale(1.06)' }, { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' }],
      { duration: 2400, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }).onfinish = finish;
    outgoing.animate([{ filter: 'blur(0px)' }, { filter: 'blur(18px)' }], { duration: 2400, easing: 'ease-in', fill: 'both' });
  } else {
    // Slices: vertical blinds, each showing its part of the incoming photo.
    const image = incoming.querySelector('img')!, count = 8, strips = document.createElement('div');
    const transform = getComputedStyle(image).transform;
    strips.className = 'tx-strips';
    strips.innerHTML = Array.from({ length: count }, (_, i) => `<div style="left:${(i * 100) / count}%;width:${100 / count + 0.08}%">
      <img alt="" src="${image.getAttribute('src')}" style="left:${-i * 100}%;width:${count * 100}%;object-position:${image.style.objectPosition};transform-origin:${image.style.transformOrigin};transform:${transform === 'none' ? '' : transform}"></div>`).join('');
    photosEl.append(strips);
    const parts = [...strips.children] as HTMLElement[];
    parts.forEach((part, i) => {
      const animation = part.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
        { duration: 1150, delay: i * 85, easing: 'cubic-bezier(.77,0,.18,1)', fill: 'both' });
      if (i === parts.length - 1) animation.onfinish = finish;
    });
  }
}

function resetScroll(freshOpen = false) {
  scrollPosition = 0;
  scrollHold = 90;
  scrollReturn = false;
  if (freshOpen) scrollPaused = false;
  list.scrollTo({ top: 0, behavior: 'instant' });
}

function stepScroll() {
  if (!menuOpen || scrollPaused || noMotion.matches) return;
  if (scrollHold > 0) { scrollHold--; return; }
  if (scrollReturn) {
    scrollReturn = false;
    scrollPosition = 0;
    list.scrollTo({ top: 0, behavior: 'smooth' });
    scrollHold = 110;
    return;
  }
  const bottom = list.scrollHeight - list.clientHeight;
  if (bottom <= 2) return;
  // Scale the prototype's 0.65px step so the list completes in the same
  // amount of time at 4K as it does at 1080p.
  scrollPosition += 0.65 * (stage.clientWidth / 1920);
  if (scrollPosition >= bottom) {
    list.scrollTop = bottom;
    scrollHold = 130;
    scrollReturn = true;
  } else list.scrollTop = scrollPosition;
}

function renderMenu() {
  const groups = [...new Set(drinks.map(drink => drink.category))];
  if (!groups.includes(category)) category = '';
  tabs.innerHTML = ['', ...groups].map((name, index) =>
    `<button class="tab" role="tab" type="button" data-category="${index}" aria-selected="${name === category}" tabindex="${name === category ? 0 : -1}">${escape(name || 'All')}</button>`).join('');
  const shown = groups.filter(group => !category || category === group);
  list.innerHTML = shown.map(group => {
    const items = drinks.filter(drink => drink.category === group);
    return `<section class="group"><div class="group-head"><span>${escape(group)}</span><span class="count">${String(items.length).padStart(2, '0')}</span></div>${
      items.map(drink => `<article class="drink"><div class="drink-row"><h3>${escape(drink.name)}</h3>
      <span class="serve">${escape(drink.available ? drink.serve : 'Sold out')}</span></div>
      <p>${escape(drink.description)}</p>${drink.credit ? `<p class="credit">${escape(drink.credit)}</p>` : ''}</article>`).join('')
    }</section>`;
  }).join('') || '<p>Scan the QR for drinks.</p>';
  resetScroll();
}

function updateFeatureLayout() {
  stage.classList.toggle('feature-layout', presenting || (!music.hidden && !menuOpen));
}

function setMusicVisible(visible: boolean) {
  music.hidden = !visible;
  updateFeatureLayout();
}

let menuClosing = 0;
function setMenu(open: boolean) {
  if (menuOpen === open) return;
  menuOpen = open;
  window.clearTimeout(menuClosing);
  const finish = () => {
    menu.classList.remove('leaving');
    backdrop.classList.remove('leaving');
    menu.hidden = backdrop.hidden = !menuOpen;
    stage.classList.toggle('menu-open', menuOpen);
    updateFeatureLayout();
  };
  if (open || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
    if (open) resetScroll(true);
    return;
  }
  // Let the menu melt away before the room rearranges around it.
  menu.classList.add('leaving');
  backdrop.classList.add('leaving');
  menuClosing = window.setTimeout(finish, 900);
}

function tickMenu(now: Date) {
  const next = isMenuOpen(now, settings.menu);
  if (next !== scheduled) {
    manual = undefined;
    scheduled = next;
  }
  // While a quiz/toast/poll/rules card owns the room, keep the drinks menu off the feature slot.
  setMenu(manual ?? (!presenting && (now.getTime() < openUntil || next)));
}

function apply(next: Settings) {
  const restartSnow = JSON.stringify(settings.snow) !== JSON.stringify(next.snow);
  const photoSelectionChanged = settings.photos.hidden.join(',') !== next.photos.hidden.join(',');
  const restartPhotos = photoSelectionChanged || settings.photos.everyMinutes !== next.photos.everyMinutes;
  const changeSpotify = settings.spotifyDisplay !== next.spotifyDisplay;
  if (JSON.stringify(settings.menu) !== JSON.stringify(next.menu)) { scheduled = undefined; manual = undefined; }
  settings = next;
  if (settings.spotifyDisplay === 'off') setMusicVisible(false);
  else if (changeSpotify) void refreshMusic();
  document.documentElement.style.setProperty('--accent', settings.accent);
  stage.classList.toggle('no-snow', !settings.snow.enabled);
  for (const [key, selector] of Object.entries({ clock: '.clock', title: '.title', countdown: '.countdown', captions: '.now' })) {
    element<HTMLElement>(stage, selector).hidden = !settings.widgets[key as keyof Settings['widgets']];
  }
  if (restartSnow) snow.start(settings.snow);
  if (photoSelectionChanged) renderPhotos();
  if (restartPhotos) startPhotos();
  tickMenu(new Date());
}

const needsDelivery = new Set<number>();

function trackMarkup(track: DisplayTrack) {
  return `<a href="${escape(track.url)}" target="_blank" rel="noopener">${escape(track.title)}</a>
    ${track.artists ? `<p>${escape(track.artists)}</p>` : ''}
    ${track.requestedBy ? `<p class="track-requester">Requested by ${escape(track.requestedBy)}</p>` : ''}`;
}

function renderMusicProgress() {
  const meter = music.querySelector<HTMLElement>('.music-progress');
  if (!meter) return;
  meter.hidden = !progress || Date.now() >= musicUntil;
  if (!progress || meter.hidden) return;
  const elapsed = progress.playing ? performance.now() - progress.received : 0;
  const position = Math.min(progress.durationMs, progress.positionMs + elapsed);
  const percent = Math.round(100 * position / progress.durationMs);
  const remaining = Math.ceil((progress.durationMs - position) / 1000);
  const left = timerText(remaining) + ' left';
  const wave = element(meter, '.music-wave');
  wave.setAttribute('aria-valuenow', String(percent));
  wave.setAttribute('aria-valuetext', left);
  const played = Math.floor(position / progress.durationMs * waveHeights.length);
  Array.from(wave.children).forEach((bar, index) => {
    bar.classList.toggle('played', index < played);
    bar.classList.toggle('near-playhead', progress?.playing === true && played < waveHeights.length && Math.abs(index - played) < 3);
  });
  element(meter, '.music-remaining').textContent = left + (progress.playing ? '' : ' · paused');
}

async function refreshMusic() {
  const mode = settings.spotifyDisplay;
  if (!live || document.hidden || mode === 'off') return;
  try {
    const playback = await api<DisplayMusic>(endpoint + '/music');
    if (!live || mode !== settings.spotifyDisplay) return;
    if (playback.state === 'off') { progress = null; setMusicVisible(false); return; }
    if (playback.state === 'ready') musicUntil = Date.now() + 35_000;
    if (playback.state === 'unavailable' && Date.now() < musicUntil) return;
    progress = playback.state === 'ready' && playback.progress
      ? { ...playback.progress, received: performance.now() } : null;
    const upcoming = playback.state === 'ready' && mode !== 'current' ? playback.upcoming.slice(0, Number(mode)) : [];
    const key = JSON.stringify([playback.state, playback.state === 'ready' ? playback.current : null, upcoming]);
    if (key !== musicKey) {
      musicKey = key;
      music.innerHTML = `<header class="music-head"><h2>Now playing</h2>
        <img src="${spotifyLogo}" alt="Spotify" width="82" height="23"></header>
        <div class="music-current">${playback.state === 'ready'
          ? playback.current ? trackMarkup(playback.current) : '<p>Nothing playing yet</p>'
          : '<p>Waiting for Spotify</p>'}
        <div class="music-progress" hidden>
          <div class="music-wave" role="progressbar" aria-label="Song progress" aria-valuemin="0" aria-valuemax="100">
            ${waveHeights.map((height, index) => `<span aria-hidden="true" style="--bar:${height}%;--phase:${(index % 5) * -110}ms"></span>`).join('')}
          </div>
          <span class="music-remaining" aria-hidden="true"></span>
        </div></div>
        ${upcoming.length ? `
          <h3>Up next</h3><ol>${upcoming.map(track => `<li>${trackMarkup(track)}</li>`).join('')}</ol>
        ` : ''}`;
    }
    renderMusicProgress();
    setMusicVisible(true);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 404) || Date.now() >= musicUntil) setMusicVisible(false);
  }
}

function fitRules() {
  // Long custom cards shrink to fit the panel rather than scroll off a TV.
  const body = rulesPanel.querySelector<HTMLElement>('.rp-body');
  if (rulesPanel.hidden || !body) return;
  for (let scale = 1; scale >= 0.6; scale -= 0.05) {
    rulesPanel.style.setProperty('--rp-scale', scale.toFixed(2));
    if (body.scrollHeight <= body.clientHeight + 1) break;
  }
}

function showRulesPage(index: number) {
  const page = rulesPages[index];
  if (!page || index === rulesPage) return;
  rulesPage = index;
  const body = element<HTMLElement>(rulesPanel, '.rp-body');
  body.dataset.kind = page.kind;
  body.innerHTML = pageMarkup(page);
  const name = rulesPanel.querySelector('.rp-page');
  if (name) name.textContent = page.name ? ' · ' + page.name : '';
  const count = rulesPanel.querySelector('.rp-count');
  if (count) count.textContent = `${index + 1} / ${rulesPages.length}`;
  rulesPanel.querySelectorAll('.rp-bar').forEach((bar, i) => {
    bar.classList.toggle('done', i < index);
    bar.classList.remove('is-active');
    if (i === index) { void (bar as HTMLElement).offsetWidth; bar.classList.add('is-active'); }
  });
  fitRules();
}

// The original quick-reference card, kept as the Card design.
function cardMarkup(card: RulesCard) {
  const illustrated = Boolean(card.illustration);
  const pokerRanks = card.illustration === 'poker' && card.title === 'Poker hands';
  const list = pokerRanks ? 'ol' : 'ul';
  rulesPanel.classList.toggle('illustrated', illustrated);
  rulesPanel.classList.toggle('poker-ranks', pokerRanks);
  return `<header class="rules-heading">
      <h2 id="tv-rules-title">${escape(card.title)}</h2>${card.illustration ? rulesIllustration(card.illustration) : ''}
      </header>
      <${list} class="rules-lines">${card.lines.map(line => {
        const separator = illustrated ? line.indexOf(' · ') : -1;
        return separator < 0 ? `<li>${escape(line)}</li>`
          : `<li><strong>${escape(line.slice(0, separator))}</strong><span>${escape(line.slice(separator + 3))}</span></li>`;
      }).join('')}</${list}>`;
}

function spotlight(now: number) {
  const items = rulesPanel.querySelectorAll<HTMLElement>('.rp-body li');
  if (!items.length) return;
  const lit = Math.floor((now - rulesSince) / (SPOT_SECONDS * 1000)) % items.length;
  items.forEach((item, i) => item.classList.toggle('on', i === lit));
}

function renderRules(show: boolean, now = Date.now()) {
  const look = settings.look.rules;
  const key = JSON.stringify([screen.rules, look]);
  if (key !== rulesKey) {
    rulesKey = key;
    const card = screen.rules;
    rulesPanel.className = 'tv-rules';
    rulesPanel.removeAttribute('style');
    delete rulesPanel.dataset.layout;
    rulesPage = -1;
    rulesSince = now;
    if (!card) { rulesPages = []; rulesPanel.innerHTML = ''; }
    else if (look === 'card') { rulesPages = []; rulesPanel.innerHTML = cardMarkup(card); }
    else {
      rulesPages = look === 'spotlight' ? [boardPage(card)] : planRules(card);
      rulesPanel.classList.add('present', 'look-' + look);
      rulesPanel.dataset.layout = rulesPages[0]?.kind ?? '';
      rulesPanel.innerHTML = presentationMarkup(card, rulesPages);
    }
  }
  if (show && !rulesShown) { rulesSince = now; rulesPage = -1; }
  rulesShown = show;
  rulesPanel.hidden = !show;
  if (!show || !rulesPages.length) return;
  showRulesPage(pageAt(rulesPages, (now - rulesSince) / 1000).index);
  if (look === 'spotlight') spotlight(now);
}

function renderGamePoll(poll: GamePoll | null) {
  pollPanel.hidden = !poll;
  if (!poll) return;
  const key = JSON.stringify([poll, qr.hidden]);
  if (key === pollKey) return;
  pollKey = key;
  pollPanel.innerHTML = displayPollMarkup(poll, !qr.hidden);
}

function renderQuiz(quiz: PartyQuiz | null, now = Date.now()) {
  quizPanel.hidden = !quiz;
  if (!quiz) { quizKey = ''; return; }
  const remaining = quiz.questionEndsAt
    ? Math.max(0, Math.ceil((Date.parse(quiz.questionEndsAt) - (now + timerOffset)) / 1000))
    : 0;
  const fill = quiz.phase === 'show' && quiz.questionEndsAt
    ? Math.max(0, Math.min(100, (remaining / 30) * 100))
    : 0;
  // Rebuild on question/reveal changes — not every answer count or countdown tick.
  const key = JSON.stringify([
    quiz.id, quiz.phase, quiz.index, quiz.correct, quiz.payoff, quiz.shoutWinner,
    quiz.counts, quiz.leaderboard, quiz.practice, quiz.round, qr.hidden,
  ]);
  if (key !== quizKey) {
    const opening = quiz.phase === 'show';
    quizKey = key;
    quizPanel.innerHTML = displayQuizMarkup(quiz, !qr.hidden, remaining, fill);
    quizPanel.classList.remove('quiz-beat-in', 'quiz-ready-flash');
    void quizPanel.offsetWidth;
    quizPanel.classList.add('quiz-beat-in');
    if (opening) {
      quizPanel.classList.add('quiz-ready-flash');
      window.setTimeout(() => quizPanel.classList.remove('quiz-ready-flash'), 1100);
    }
    return;
  }
  const clock = quizPanel.querySelector('[data-quiz-remaining]');
  if (clock) clock.textContent = remaining > 0 ? timerText(remaining) : 'Pens down';
  const bar = quizPanel.querySelector<HTMLElement>('[data-quiz-timer-fill]');
  if (bar) bar.style.width = `${fill}%`;
  const answered = quizPanel.querySelector('[data-quiz-answered]');
  if (answered) {
    const next = quiz.phase === 'show'
      ? (quiz.expected && quiz.expected > 0
        ? `${quiz.answered} of ${quiz.expected} in`
        : `${quiz.answered} in`)
      : quiz.phase === 'locked' ? `${quiz.answered} locked` : answered.textContent;
    if (next && next !== answered.textContent) {
      answered.textContent = next;
      answered.classList.remove('quiz-count-pulse');
      void (answered as HTMLElement).offsetWidth;
      answered.classList.add('quiz-count-pulse');
    } else if (next) {
      answered.textContent = next;
    }
  }
}

function renderToast(show: boolean) {
  const toast = show ? screen.toast : null;
  toastPanel.hidden = !toast;
  if (!toast) return;
  toastPanel.innerHTML = `<p class="kicker">Toast</p>
    <h2 id="tv-toast-title">${escape(toast.name)}</h2>
    ${toast.line ? `<p class="toast-line">${escape(toast.line)}</p>` : ''}`;
}

function renderPresentation(now = new Date()) {
  const quiz = partyQuiz;
  const showToast = Boolean(screen.toast && !quiz);
  const showPoll = !quiz && !showToast && gamePoll?.onScreen
    && (!gamePoll.showUntil || Date.parse(gamePoll.showUntil) > now.getTime() + timerOffset);
  const poll = showPoll ? gamePoll : null;
  const showRules = Boolean(screen.rules && !poll && !quiz && !showToast);
  const next = Boolean(quiz || showToast || poll || showRules);
  if (next !== presenting) {
    presenting = next;
    stage.classList.toggle('presenting', next);
    tickMenu(now);
    updateFeatureLayout();
  }
  stage.classList.toggle('quiz-on', Boolean(quiz));
  stage.classList.toggle('quiz-centre', Boolean(quiz) && settings.quizLayout === 'centre');
  const qrCaption = element(qr, 'p');
  const caption = quiz?.phase === 'show' ? 'Scan to play'
    : poll?.status === 'open' ? 'Scan to vote' : 'Scan for the party menu';
  if (qrCaption.textContent !== caption) qrCaption.textContent = caption;
  // Centre mode still needs the QR while answers are open, even if the host hid it for ambience.
  if (quiz?.phase === 'show' && settings.quizLayout === 'centre' && orderService?.state !== 'closed') {
    qr.hidden = false;
  }
  renderQuiz(quiz, now.getTime());
  renderToast(showToast);
  renderGamePoll(poll);
  renderRules(showRules, now.getTime());
}

function renderTimer(now = Date.now()) {
  const timer = screen.timer;
  reveal(timerPanel, Boolean(timer));
  if (!timer) return;
  const remaining = secondsLeft(timer, now + timerOffset);
  const status = remaining === 0 ? 'Time’s up' : timer.endsAt ? '' : 'Paused';
  if (timerStatus.textContent !== status) timerStatus.textContent = status;
  timerLabel.textContent = timer.label;
  timerCount.textContent = timerText(remaining);
  timerPanel.classList.toggle('finished', remaining === 0);
}

function renderLastOrders(now = Date.now()) {
  const service = orderService;
  if (!service?.lastOrdersUntil) { reveal(lastOrdersPanel, false); return; }
  const serverTime = now + timerOffset;
  const clock = lastOrdersClock(service, serverTime);
  const justEnded = clock.ended && serverTime - Date.parse(service.lastOrdersUntil) < 20_000;
  reveal(lastOrdersPanel, Boolean(clock.remaining) || justEnded);
  element(lastOrdersPanel, 'span').textContent = clock.remaining ? 'Last orders' : 'Drink orders paused';
  const count = element<HTMLElement>(lastOrdersPanel, '[role=timer]');
  count.hidden = !clock.remaining;
  count.textContent = timerText(clock.remaining);
}

function createOrderCard(notice: DisplayNotice) {
  const card = document.createElement('article');
  card.className = 'announcement';
  const title = notice.kind === 'ready' ? 'On its way' : notice.kind === 'changed' ? 'Order updated' : 'New drinks order';
  card.innerHTML = `<header class="alert-head">
      <div><p class="kicker">${title} · Order ${notice.number}</p>
      <strong>${escape(notice.label)}</strong></div>
      <button class="btn alert-dismiss" type="button" aria-label="Dismiss order ${notice.number}" title="Dismiss order">
        <span aria-hidden="true">×</span>
      </button>
    </header>
    <ul class="alert-items">${notice.items.map(item => `<li>
      <span>${item.quantity} × ${escape(item.name)}</span>
      ${item.selected.length ? `<small>${escape(item.selected.join(' · '))}</small>` : ''}
    </li>`).join('')}</ul>
    <p class="alert-error" role="status" hidden></p>`;

  const button = element<HTMLButtonElement>(card, '.alert-dismiss');
  setBusy(button, dismissing.has(notice.id));
  button.addEventListener('click', async () => {
    if (dismissing.has(notice.id)) return;
    const restoreFocus = document.activeElement === button;
    dismissing.add(notice.id);
    setBusy(button, true);
    try {
      await api(`${endpoint}/notices/${notice.id}/dismiss`, 'POST');
      showAlerts(latestNotices.filter(item => item.number !== notice.number || item.id > notice.id));
      if (restoreFocus && document.activeElement === document.body) {
        (orderCards.querySelector<HTMLButtonElement>('.alert-dismiss:not(:disabled)') ?? stage).focus();
      }
      await refresh();
    } catch (error) {
      const feedback = element<HTMLElement>(card, '.alert-error');
      feedback.textContent = message(error);
      feedback.hidden = false;
    } finally {
      dismissing.delete(notice.id);
      const current = visibleCards.get(notice.id);
      if (current) setBusy(element<HTMLButtonElement>(current.card, '.alert-dismiss'), false);
    }
  });
  return card;
}

function showAlerts(notices: DisplayNotice[]) {
  latestNotices = notices;
  const byOrder = new Map<number, DisplayNotice>();
  if (settings.widgets.orders) {
    for (const notice of notices) byOrder.set(notice.number, notice);
  }
  const visible = [...byOrder.values()].slice(0, settings.tvOrderLimit);
  const visibleIds = new Set(visible.map(notice => notice.id));
  for (const [id, { card }] of visibleCards) {
    if (visibleIds.has(id)) continue;
    removeGently(card);
    visibleCards.delete(id);
  }
  visible.forEach((notice, index) => {
    const key = JSON.stringify([notice.label, notice.items]);
    let entry = visibleCards.get(notice.id);
    if (!entry || entry.key !== key) {
      const card = createOrderCard(notice);
      entry?.card.replaceWith(card);
      entry = { card, key };
      visibleCards.set(notice.id, entry);
    }
    const staying = [...orderCards.children].filter(card => !card.classList.contains('leaving'));
    if (staying[index] !== entry.card) {
      orderCards.insertBefore(entry.card, staying[index] ?? null);
    }
    if (!notice.delivered) needsDelivery.add(notice.id);
  });
  const waiting = byOrder.size - visible.length;
  reveal(ordersPanel, visible.length > 0);
  orderCards.classList.toggle('multiple', visible.length > 1);
  reveal(pending, waiting > 0);
  if (waiting) pending.textContent = `${waiting} more ${waiting === 1 ? 'order' : 'orders'} waiting`;
}

// A guest pressed "Make it snow". Play each burst once, and only while it is still meant to be falling.
function showSnowBurst(burst: ScreenState['snow']) {
  if (!burst || burst.id === snowSeen) return;
  const firstLook = snowSeen === null;
  snowSeen = burst.id;
  const left = Date.parse(burst.until) - (Date.now() + timerOffset);
  if (left <= 1500 || (firstLook && left > 25_000)) return;
  snowBurst.start(left);
  stage.classList.add('snow-burst');
  const note = element<HTMLElement>(stage, '#snow-note');
  element(note, 'strong').textContent = burst.label ? `${burst.label} made it snow` : 'Somebody made it snow';
  reveal(note, true);
  window.clearTimeout(snowNoteTimer);
  snowNoteTimer = window.setTimeout(() => reveal(note, false), Math.min(left, 9000));
  window.clearTimeout(snowFrostTimer);
  snowFrostTimer = window.setTimeout(() => stage.classList.remove('snow-burst'), left);
}

async function refresh() {
  const generation = ++refreshGeneration;
  try {
    const data = await api<DisplayData>(endpoint);
    if (generation !== refreshGeneration) return;
    const justConnected = !live;
    live = true;
    pair.hidden = true;
    connection.hidden = true;
    const newUntil = data.openUntil ? Date.parse(data.openUntil) : 0;
    if (newUntil > Date.now() && newUntil !== openUntil) manual = undefined;
    openUntil = newUntil;
    apply(withQuery(validateSettings(data.settings), query));
    if (menuVersion !== data.menuVersion) {
      menuVersion = data.menuVersion;
      drinks = data.menu;
      renderMenu();
    }
    const guestUrl = data.guestUrl;
    if (qrUrl !== guestUrl) {
      qrUrl = guestUrl;
      const generation = ++qrGeneration;
      void QRCode.toDataURL(qrUrl, { width: 300, margin: 4 }).then(name => {
        if (generation === qrGeneration) element<HTMLImageElement>(qr, 'img').src = name;
      }).catch(() => { qr.hidden = true; qrUrl = ''; });
    }
    qr.hidden = !settings.showQr || data.state === 'closed';
    timerOffset = data.serverNow ? Date.parse(data.serverNow) - Date.now() : 0;
    orderService = data;
    renderLastOrders();
    screen = data.screen ?? { rules: null, timer: null };
    showSnowBurst(screen.snow);
    gamePoll = data.poll ?? null;
    partyQuiz = data.quiz ?? null;
    // Quiz and Naughty or Nice both want the whole room — quiz wins while it is up.
    const blockGames = partyQuiz;
    const coup = blockGames ? null : data.coup;
    const mafia = blockGames ? null : data.mafia;
    const coupLive = coup && !['lobby', 'over', 'closed'].includes(coup.phase);
    const mafiaLive = mafia && !['lobby', 'over', 'closed'].includes(mafia.phase);
    if (mafiaLive) {
      mafiaBoard.update(mafia);
      coupTable.update(null);
    } else if (coupLive) {
      coupTable.update(coup);
      mafiaBoard.update(null);
    } else {
      coupTable.update(coup);
      mafiaBoard.update(mafia);
    }
    moments.update(data.moments);
    renderPresentation();
    renderTimer();
    useStorage('localStorage', storageKey, { settings: data.settings, menu: drinks });
    showAlerts(data.notices);
    if (justConnected) void refreshMusic();
    if (Date.now() > nextHeartbeat || needsDelivery.size) {
      const ids = Array.from(needsDelivery);
      nextHeartbeat = Date.now() + 15_000;
      void api(endpoint + '/heartbeat', 'POST', { ids }).then(() => {
        for (const id of ids) needsDelivery.delete(id);
      }).catch(() => {});
    }
  } catch (error) {
    if (generation !== refreshGeneration) return;
    live = false;
    setMusicVisible(false);
    connection.hidden = error instanceof ApiError && error.status === 401;
    qr.hidden = true;
    if (error instanceof ApiError && error.status === 401) {
      orderService = undefined;
      renderLastOrders();
      screen = { rules: null, timer: null };
      gamePoll = null;
      partyQuiz = null;
      stage.classList.remove('quiz-on', 'quiz-centre');
      coupTable.update(null);
      mafiaBoard.update(null);
      renderPresentation();
      renderTimer();
      pair.hidden = false;
      showAlerts([]);
      needsDelivery.clear();
    }
  }
}

const closeMenu = () => { manual = false; setMenu(false); };
element(menu, '#closeMenu').addEventListener('click', closeMenu);
backdrop.addEventListener('click', closeMenu);
function selectTab(index: number) {
  category = ['', ...new Set(drinks.map(drink => drink.category))][index] || '';
  renderMenu();
  element<HTMLElement>(tabs, '[aria-selected=true]').focus();
}
tabs.addEventListener('click', event => {
  const item = (event.target as Element).closest<HTMLButtonElement>('[data-category]');
  if (item) selectTab(Number(item.dataset.category));
});
tabs.addEventListener('keydown', event => {
  const target = event.target as HTMLButtonElement;
  const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!direction || !target.dataset.category) return;
  event.preventDefault();
  selectTab((Number(target.dataset.category) + direction + tabs.children.length) % tabs.children.length);
});
for (const gesture of ['wheel', 'touchstart', 'pointerdown']) {
  list.addEventListener(gesture, () => { scrollPaused = true; }, { passive: true });
}
window.addEventListener('resize', () => {
  clearTimeout(resize);
  resize = window.setTimeout(() => { snow.start(settings.snow); fitRules(); clockFace.resize(); }, 200);
});

const form = element<HTMLFormElement>(pair, 'form');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = element<HTMLButtonElement>(form, '[type=submit]');
  setBusy(button, true);
  try {
    await api(endpoint + '/pair', 'POST', { code: new FormData(form).get('code') });
    form.reset();
    await refresh();
    stage.focus();
  } catch (error) { element(pair, '#pair-feedback').textContent = message(error); }
  finally { setBusy(button, false); }
});

async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await stage.requestFullscreen();
}
element(pair, '.screen-fullscreen').addEventListener('click', () => void fullscreen().catch(() => {}));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuOpen) closeMenu();
  if (event.key.toLowerCase() === 'f' && !(event.target instanceof HTMLInputElement) && !event.metaKey && !event.ctrlKey) {
    void fullscreen().catch(() => {});
  }
});

async function keepAwake() {
  if (!('wakeLock' in navigator) || document.hidden || (wake && !wake.released)) return;
  try { wake = await navigator.wakeLock.request('screen'); } catch { /* Some TV browsers disable wake locks. */ }
}
document.addEventListener('visibilitychange', () => void keepAwake());
void keepAwake();
let cursorTimer = 0;
function cursorActivity() {
  stage.classList.remove('kiosk-idle');
  clearTimeout(cursorTimer);
  cursorTimer = window.setTimeout(() => stage.classList.add('kiosk-idle'), 3000);
}
window.addEventListener('pointermove', cursorActivity);
window.addEventListener('keydown', cursorActivity);
cursorActivity();

void document.fonts?.ready.then(fitRules);
renderPhotos();
apply(settings);
startPhotos();
playIntro(stage, settings.look.intro, crystals);
renderMenu();
snow.start(settings.snow);
showClock(new Date());
if (!previewMode) {
  void refresh();
  poll(refresh, () => (partyQuiz && partyQuiz.phase !== 'ended') ? 1000 : 3000);
  poll(refreshMusic, 12_000);
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.register('/christmas/sw.js', { scope: '/christmas/' }).catch(() => {});
  }
}
window.setInterval(stepScroll, 30);
window.setInterval(() => {
  const now = new Date();
  showClock(now);
  renderTimer(now.getTime());
  renderLastOrders(now.getTime());
  renderMusicProgress();
  renderPresentation(now);
  tickMenu(now);
  const day = now.toDateString();
  const reloadKey = 'wheesht-party-reload:' + id;
  if (live && now.getHours() === 4 && now.getMinutes() === 0 &&
      useStorage<string>('sessionStorage', reloadKey) !== day &&
      useStorage('sessionStorage', reloadKey, day) === day) location.reload();
}, 1000);
