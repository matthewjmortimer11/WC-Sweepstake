import { hostCoup } from './coup-host';
import { hostMafia } from './mafia-host';
import QRCode from 'qrcode';
import { api, ApiError, element, escape, labels, message, poll, setBusy, setFeedback, useStorage } from './common';
import { Composer, isActive, receiptItems, statePill } from './composer';
import { icon, type IconName } from './icons';
import { MenuEditor } from './menu-editor';
import { LibraryPanel } from './library-panel';
import { longestWaiting, waitText } from './party-ui';
import { HostStats } from './host-stats';
import { hostMusic } from './music';
import { createSettingsForm, defaults, scenePresets, validateSettings } from './settings';
import { hostGamePoll } from './game-poll';
import { hostQuiz } from './quiz';
import { hostScreen } from './screen';
import { lastOrdersClock, timerText } from './timer';
import type { HostData, Order, State } from './types';

const next: Partial<Record<State, [State, string]>> = {
  new: ['accepted', 'Accept order'], accepted: ['making', 'Start making'],
  making: ['ready', 'Send to guest'], ready: ['served', 'Mark served'],
};
const tabs = [['orders', 'Orders'], ['menu', 'Drinks'], ['screen', 'TV'], ['music', 'Music'], ['stats', 'Stats'], ['event', 'Party']] as const;
const tabIcons: Record<typeof tabs[number][0], IconName> = {
  orders: 'receipt', menu: 'glass', screen: 'tv', music: 'music', stats: 'stats', event: 'sliders',
};
type Tab = typeof tabs[number][0];
type TvPane = 'room' | 'quiz' | 'games' | 'moments' | 'setup';
const tvPanes: { id: TvPane; label: string; hint: string }[] = [
  { id: 'room', label: 'Room', hint: 'Scenes and drinks menu' },
  { id: 'quiz', label: 'Quiz', hint: 'Christmas quiz' },
  { id: 'games', label: 'Games', hint: 'Coup, Werewolf and game vote' },
  { id: 'moments', label: 'Moments', hint: 'Toast, rules, timer' },
  { id: 'setup', label: 'Setup', hint: 'Pairing and settings' },
];
const sceneCopy: Record<keyof typeof scenePresets, string> = {
  arrive: 'Guests walking in — QR up, menu on a schedule',
  drinks: 'Bar’s open — drinks menu always on',
  table: 'Settle in — quieter titles, games ahead',
  late: 'Soft landing — QR down, late-night look',
};

export async function host(app: HTMLElement, id: string) {
  const endpoint = '/host/' + id;
  let data: HostData;
  try { data = await api<HostData>(endpoint); }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) return login(app, id, endpoint);
    app.innerHTML = `<div class="initial"><h1>Host controls unavailable</h1><p>${escape(message(error))}</p><a href="" class="btn">Try again</a></div>`;
    return;
  }

  const asked = location.hash.slice(1) as Tab;
  let tab: Tab = tabs.some(([key]) => key === asked) && (asked !== 'music' || data.music) ? asked : 'orders';
  let desynced = false;
  let renderedKey = '';
  let noticeKey = '';
  let qrUrl = '';
  let qrRevision = 0;
  let menuEditor: MenuEditor | undefined;
  const menuPanel = document.createElement('div');
  const libraryPanel = document.createElement('section');
  let library: LibraryPanel | undefined;
  let stats: HostStats | undefined;
  let refreshMusic: (() => Promise<void>) | undefined;
  let syncScreen: ReturnType<typeof hostScreen> | undefined;
  let syncGamePoll: ReturnType<typeof hostGamePoll> | undefined;
  let syncQuiz: ReturnType<typeof hostQuiz> | undefined;
  let refreshCount = 0;
  let serverOffset = data.serverNow ? Date.parse(data.serverNow) - Date.now() : 0;
  let changingOrders = false;
  const rememberedPane = useStorage<TvPane>('sessionStorage', 'wheesht-tv-pane');
  let tvPane: TvPane = rememberedPane && tvPanes.some(pane => pane.id === rememberedPane) ? rememberedPane : 'room';
  let autoQuizPane = false;
  let lastPairCode = '';
  let settingsForm: ReturnType<typeof createSettingsForm> | undefined;
  app.classList.add('host-page');
  app.innerHTML = `
    <header class="host-header"><div class="shell stack">
      <div class="split"><p class="eyebrow">Christmas in Edinburgh</p><span id="host-state" class="pill service-state"></span></div>
      <h1>Behind the bar</h1>
      <nav class="host-tabs" id="host-tabs" aria-label="Host controls">${tabs.filter(([key]) => key !== 'music' || data.music).map(([key, text]) =>
        `<button class="btn" data-tab="${key}" aria-pressed="${tab === key}">${icon(tabIcons[key], 'tab-icon')}<span class="tab-label">${text}</span>${key === 'orders' ? '<span class="host-order-count" hidden></span>' : ''}${key === 'screen' ? '<span class="host-quiz-dot" hidden aria-label="Quiz live"></span>' : ''}${key === 'music' ? '<span class="host-music-count" hidden></span>' : ''}</button>`).join('')}</nav>
    </div></header>
    <section class="shell section host-panel">
      <p id="host-feedback" role="status" class="feedback"></p>
      <div id="host-content" class="stack"></div>
    </section>
    <aside id="quiz-dock" class="quiz-dock shell" hidden></aside>
    <dialog class="mobile-sheet" id="host-dialog" aria-labelledby="host-dialog-title"></dialog>
    <dialog class="mobile-sheet" id="manual-dialog" aria-labelledby="dialog-title"></dialog>`;

  const body = element<HTMLElement>(app, '#host-content');
  const feedback = element<HTMLElement>(app, '#host-feedback');
  const quizDock = element<HTMLElement>(app, '#quiz-dock');
  const quizHome = document.createElement('div');
  quizHome.hidden = true;
  app.append(quizHome);
  const quizHold = document.createElement('section');
  quizHold.className = 'panel stack';
  quizHome.append(quizHold);
  const dialog = element<HTMLDialogElement>(app, '#host-dialog');
  const manual = new Composer(
    element(app, '#manual-dialog'), endpoint + '/orders',
    (_draft, pending) => api<Order>(pending.path, 'POST', { ...pending.draft, key: pending.key }),
    updateManual,
    order => { setFeedback(feedback, `Order ${order.number} received.`); void refresh(); },
  );
  syncQuiz = hostQuiz(quizHold, endpoint, refresh, quizDock, {
    get: () => data.settings.quizLayout ?? 'centre',
    set: async layout => {
      const settings = validateSettings({ ...data.settings, quizLayout: layout });
      const result = await api<{ settingsVersion: number }>(endpoint + '/settings', 'PUT', {
        settings, revision: data.settingsVersion,
      });
      data.settings = settings;
      data.settingsVersion = result.settingsVersion;
      await refresh();
    },
  });

  function parkQuizPanel() {
    if (quizHold.parentElement !== quizHome) quizHome.append(quizHold);
  }

  function announce() {
    const clock = lastOrdersClock(data, Date.now() + serverOffset);
    const header = clock.remaining ? 'Last orders' : { open: 'Taking orders', paused: 'Orders paused', closed: 'Party ended' }[clock.state];
    const state = element(app, '#host-state');
    state.className = 'pill service-state ' + (clock.remaining ? 'last-call' : clock.state);
    state.textContent = header;
    const incoming = data.orders.filter(order => order.state === 'new').length;
    const count = element<HTMLElement>(app, '.host-order-count');
    count.hidden = !incoming;
    count.textContent = String(incoming);
    count.setAttribute('aria-label', incoming === 1 ? '1 new order' : incoming + ' new orders');
    const songs = app.querySelector<HTMLElement>('.host-music-count');
    if (songs) {
      const waiting = data.musicWaiting ?? 0;
      songs.hidden = !waiting;
      songs.textContent = String(waiting);
      songs.setAttribute('aria-label', waiting === 1 ? '1 song request waiting' : waiting + ' song requests waiting');
    }
  }

  async function refresh() {
    const version = ++refreshCount;
    try {
      const update = await api<HostData>(endpoint);
      if (version !== refreshCount) return;
      if (desynced) { desynced = false; setFeedback(feedback, ''); }
      data = update;
      serverOffset = data.serverNow ? Date.parse(data.serverNow) - Date.now() : 0;
      manual.sync(data.menu, data.menuVersion, data.settings.maxPerOrder);
      announce();
      updateQuizChrome();
      if (tab === 'orders') renderQueue();
      else if (tab === 'menu') { menuEditor?.sync(data); library?.sync(data); }
      else if (tab === 'screen') updateDisplayStatus();
      else if (tab === 'event') refreshEvent();
      else if (tab === 'stats') void stats?.refresh();
      else if (tab === 'music') void refreshMusic?.();
    } catch (error) {
      if (version !== refreshCount) return;
      if (error instanceof ApiError && error.status === 401) { location.reload(); return; }
      desynced = true;
      setFeedback(feedback, 'Connection lost. Orders will refresh when you’re back online.', true);
    }
  }

  function updateManual() {
    const review = body.querySelector<HTMLButtonElement>('[data-review-manual]');
    if (!review) return;
    review.hidden = manual.total === 0 && !manual.checking;
    review.textContent = manual.checking ? 'Check manual order' : `Review order · ${manual.total}`;
  }

  function activeSceneKey(): keyof typeof scenePresets | null {
    const { menu, showQr } = data.settings;
    if (menu.mode === 'always') return 'drinks';
    if (menu.mode === 'schedule') return 'arrive';
    if (menu.mode === 'off') return showQr ? 'table' : 'late';
    return null;
  }

  function paintScenes() {
    const live = activeSceneKey();
    for (const button of body.querySelectorAll<HTMLButtonElement>('[data-scene]')) {
      button.setAttribute('aria-pressed', String(button.dataset.scene === live));
    }
  }

  function renderQueue() {
    const activeOrders = data.orders.filter(isActive);
    const unacknowledged = data.notices.filter(n => n.kind !== 'ready');
    const noticeText = element(body, '#alert-count');
    noticeText.textContent = unacknowledged.length
      ? `${unacknowledged.length} TV ${unacknowledged.length === 1 ? 'alert' : 'alerts'} to dismiss` : '';
    const nudge = body.querySelector<HTMLElement>('#orders-tv-nudge');
    if (nudge) nudge.hidden = data.displayOnline;
    element(body, '#current-count').textContent = `${activeOrders.length} / ${data.settings.maxActiveOrders} active`;
    drawOrderControls();

    const current = element(body, '#active-orders');
    const pending = new Map(activeOrders.map(order => [order.id, order]));
    for (const card of current.querySelectorAll<HTMLElement>('[data-order]')) {
      const order = pending.get(card.dataset.order ?? '');
      if (!order) { card.remove(); continue; }
      if (card.dataset.version !== cardRevision(order)) card.replaceWith(makeCard(order));
      pending.delete(order.id);
    }
    for (const order of pending.values()) current.append(makeCard(order));
    const longest = longestWaiting(activeOrders);
    for (const card of current.querySelectorAll<HTMLElement>('[data-order]')) {
      card.classList.toggle('longest-wait', card.dataset.order === longest);
    }
    drawWaits();
    element<HTMLElement>(body, '#no-orders').hidden = activeOrders.length > 0;

    const history = data.orders.filter(order => !isActive(order));
    const key = JSON.stringify(history);
    if (key !== renderedKey) {
      renderedKey = key;
      element(body, '#history').replaceChildren(...history.map(makeCard));
      element<HTMLElement>(body, '#history-area').hidden = history.length === 0;
    }
    const notes = data.notices.slice(0, 14);
    const key2 = JSON.stringify(notes);
    if (key2 !== noticeKey) {
      noticeKey = key2;
      element(body, '#host-alerts').innerHTML = notes.map(notice => {
        const guest = data.orders.find(order => order.number === notice.number)?.label;
        const kind = notice.kind === 'ready' ? 'On its way' : notice.kind === 'changed' ? 'Order updated' : 'New order';
        return `
          <div class="tv-notice stack">
            <div class="split"><p>${kind} #${notice.number}${guest ? ' · ' + escape(guest) : ''}</p>
            <span class="small">${notice.delivered ? 'Shown on TV' : 'Waiting for TV'}</span></div>
            <div class="flow"><button class="btn" data-notice="${notice.id}" data-action="acknowledge">Dismiss TV alert</button>
            <button class="btn quiet" data-notice="${notice.id}" data-action="repeat">Repeat on TV</button></div>
          </div>`;
      }).join('');
      element<HTMLElement>(body, '#alert-area').hidden = notes.length === 0;
    }
    const menu = element<HTMLSelectElement>(body, '#manual-drink');
    const menuRevision = `${data.menuVersion}:${data.state}`;
    if (menu.dataset.version !== menuRevision) {
      const previous = menu.value;
      menu.innerHTML = '<option value="">Choose a drink</option>' + data.menu.filter(d => d.available).map(drink =>
        `<option value="${escape(drink.id)}">${escape(drink.name)}</option>`).join('');
      if ([...menu.options].some(option => option.value === previous)) menu.value = previous;
      menu.dataset.version = menuRevision;
    }
    menu.disabled = data.state === 'closed';
    updateManual();
  }

  function drawWaits() {
    const now = Date.now() + serverOffset;
    for (const wait of body.querySelectorAll<HTMLElement>('#active-orders [data-created]')) {
      const longest = wait.closest('.longest-wait');
      element(wait, 'span').textContent = waitText(wait.dataset.created ?? '', now) + (longest ? ' · longest wait' : '');
    }
  }

  function showTvPane(pane: TvPane) {
    if (tab !== 'screen') return;
    for (const button of body.querySelectorAll<HTMLButtonElement>('[data-tv-pane]')) {
      button.setAttribute('aria-pressed', String(button.dataset.tvPane === pane));
    }
    for (const section of body.querySelectorAll<HTMLElement>('.tv-pane')) {
      section.hidden = section.dataset.pane !== pane;
    }
  }

  function renderTab() {
    stats = undefined;
    refreshMusic = undefined;
    syncScreen = undefined;
    syncGamePoll = undefined;
    parkQuizPanel();
    body.className = 'stack';
    if (tab === 'orders') {
      renderedKey = '';
      noticeKey = '';
      body.innerHTML = `
        <div class="split"><h2>Order queue</h2><span class="pill" id="current-count"></span></div>
        <div class="host-service-strip flow" id="orders-service">
          <button class="btn" data-state="open" type="button">Open</button>
          <button class="btn" data-state="paused" type="button">Pause</button>
          <button class="btn" data-last-orders="start" type="button">Last orders</button>
        </div>
        <section id="host-last-orders" class="last-orders-controls stack" hidden>
          <div class="split"><h4>Last orders</h4><strong role="timer" aria-label="Time left for drink orders"></strong></div>
          <div class="flow">
            <button class="btn" data-last-orders="extend" type="button">Add 5 minutes</button>
            <button class="btn quiet" data-last-orders="cancel" type="button">Cancel</button>
            <button class="btn danger" data-last-orders="close" type="button">Close now</button>
          </div>
        </section>
        <p class="small tv-pair-nudge" id="orders-tv-nudge" hidden>
          TV isn’t connected — alerts won’t show on the living-room screen.
          <button class="btn quiet" type="button" data-host="pair-code">Get pairing code</button>
        </p>
        <p class="small" id="alert-count" aria-live="polite"></p>
        <details class="panel tv-alerts" id="alert-area" open hidden>
          <summary>${icon('tv')}TV alerts</summary>
          <div class="flow tv-alerts-actions">
            <button class="btn quiet" type="button" data-host="dismiss-alerts">Dismiss all</button>
          </div>
          <div id="host-alerts" class="stack section"></div>
        </details>
        <div id="active-orders" class="host-grid"></div><p id="no-orders" class="subtle">Waiting for the first order.</p>
        <details class="panel" open><summary>Add a manual order</summary>
          <div class="stack section"><label>Drink <select id="manual-drink"></select></label>
          <div class="flow"><button class="btn" data-add-manual>Add drink</button>
          <button class="btn primary" data-review-manual hidden>Review order</button></div></div>
        </details>
        <details class="panel" id="history-area" hidden><summary>Order history</summary><div id="history" class="host-grid section"></div></details>`;
      renderQueue();
      drawOrderControls();
    } else if (tab === 'menu') {
      body.replaceChildren(libraryPanel, menuPanel);
      library ??= new LibraryPanel(libraryPanel, endpoint, refresh);
      library.sync(data);
      if (menuEditor) menuEditor.sync(data);
      else menuEditor = new MenuEditor(menuPanel, endpoint, data, refresh);
    } else if (tab === 'screen') {
      if (data.quiz && data.state !== 'closed' && !autoQuizPane) {
        tvPane = 'quiz';
        autoQuizPane = true;
        useStorage('sessionStorage', 'wheesht-tv-pane', tvPane);
      }
      if (!data.quiz) autoQuizPane = false;
      body.className = 'stack tv-console';
      body.innerHTML = `
        <div class="tv-console-head">
          <div class="split">
            <div>
              <p class="eyebrow">Director’s desk</p>
              <h2>Edinburgh TV</h2>
            </div>
            <span id="display-status" class="pill"></span>
          </div>
          <div class="tv-quick flow">
            <a class="btn" href="/christmas/display/${id}" target="_blank" rel="noopener">Open TV</a>
            <button class="btn primary" data-host="open-menu" type="button">Open drinks menu</button>
            <button class="btn quiet" data-host="pair-code" type="button" data-pair-quick>Pair TV</button>
          </div>
          <p class="small" id="menu-override" role="status"></p>
          <p class="small tv-pair-nudge" id="tv-pair-nudge" hidden>
            TV isn’t connected.
            <button class="btn quiet" type="button" data-host="pair-code">Get pairing code</button>
          </p>
        </div>
        <nav class="tv-panes" aria-label="TV controls">${tvPanes.map(pane =>
          `<button class="btn" type="button" data-tv-pane="${pane.id}" aria-pressed="${pane.id === tvPane}" title="${escape(pane.hint)}">
            <span>${pane.label}</span>
            ${pane.id === 'quiz' ? '<span class="host-quiz-dot tv-pane-dot" hidden aria-hidden="true"></span>' : ''}
          </button>`).join('')}</nav>
        <div class="tv-pane" data-pane="room" ${tvPane === 'room' ? '' : 'hidden'}>
          <section class="panel stack">
            <div class="split"><h3>Set the room</h3><span class="pill">Scenes</span></div>
            <p class="small">One tap changes the TV mood for the night.</p>
            <div class="tv-scene-grid" id="tv-scenes">${Object.entries(scenePresets).map(([key, scene]) =>
              `<button class="tv-scene-card" type="button" data-scene="${key}" aria-pressed="false">
                <strong>${escape(scene.label)}</strong>
                <span>${escape(sceneCopy[key as keyof typeof scenePresets])}</span>
              </button>`).join('')}</div>
            <p class="feedback" id="scene-feedback" role="status"></p>
          </section>
        </div>
        <div class="tv-pane" data-pane="quiz" ${tvPane === 'quiz' ? '' : 'hidden'}>
          <section id="host-quiz" class="panel stack"></section>
        </div>
        <div class="tv-pane tv-pane-split" data-pane="games" ${tvPane === 'games' ? '' : 'hidden'}>
          <section id="host-coup" class="panel stack coup-host"></section>
          <section id="host-mafia" class="panel stack"></section>
          <section id="host-game-poll" class="panel stack"></section>
        </div>
        <div class="tv-pane" data-pane="moments" ${tvPane === 'moments' ? '' : 'hidden'}>
          <div id="tv-live" class="tv-moments stack"></div>
        </div>
        <div class="tv-pane" data-pane="setup" ${tvPane === 'setup' ? '' : 'hidden'}>
          <section class="panel stack">
            <div class="split"><h3>Pair the TV</h3><span class="pill">Setup</span></div>
            <p class="small">Open the TV on the living-room screen, then enter the code there.</p>
            <div class="flow">
              <button class="btn primary" data-host="pair-code" type="button">Get pairing code</button>
              <button class="btn quiet" data-host="copy-pair" type="button"${lastPairCode ? '' : ' hidden'}>Copy code</button>
              <button class="btn quiet" data-host="unpair" type="button">Unpair displays</button>
            </div>
            <p id="pair-code" class="pair-code" role="status">${lastPairCode ? escape(lastPairCode) : ''}</p>
          </section>
          <details class="panel" open><summary>Settings · look, snow, songs</summary>
            <div id="tv-settings" class="section"></div>
          </details>
        </div>`;
      const quizSlot = element<HTMLElement>(body, '#host-quiz');
      quizSlot.replaceWith(quizHold);
      hostCoup(element(body, '#host-coup'), endpoint);
      hostMafia(element(body, '#host-mafia'), endpoint);
      syncGamePoll = hostGamePoll(element(body, '#host-game-poll'), endpoint, refresh);
      syncScreen = hostScreen(element(body, '#tv-live'), endpoint, refresh);
      showTvPane(tvPane);
      updateDisplayStatus();
      paintScenes();
      element(body, '.tv-panes').addEventListener('click', event => {
        const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tv-pane]');
        const next = button?.dataset.tvPane as TvPane | undefined;
        if (!next || next === tvPane) return;
        tvPane = next;
        useStorage('sessionStorage', 'wheesht-tv-pane', tvPane);
        showTvPane(tvPane);
      });
      const sceneFeedback = element<HTMLElement>(body, '#scene-feedback');
      element(body, '#tv-scenes').addEventListener('click', async event => {
        const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-scene]');
        const scene = button && scenePresets[button.dataset.scene as keyof typeof scenePresets];
        if (!button || !scene) return;
        setBusy(button, true);
        try {
          const settings = scene.apply(data.settings);
          const result = await api<{ settingsVersion: number }>(endpoint + '/settings', 'PUT', {
            settings, revision: data.settingsVersion,
          });
          data.settings = settings;
          data.settingsVersion = result.settingsVersion;
          paintScenes();
          setFeedback(sceneFeedback, scene.label + ' scene on the TV.');
          await refresh();
        } catch (error) { setFeedback(sceneFeedback, message(error), true); }
        finally { setBusy(button, false); }
      });
      settingsForm = createSettingsForm(element(body, '#tv-settings'), data.settings, data.settingsVersion,
        async (settings, revision) => {
          const result = await api<{ settingsVersion: number }>(endpoint + '/settings', 'PUT', { settings, revision });
          await refresh();
          return result.settingsVersion;
        },
        defaults);
    } else if (tab === 'music') {
      body.innerHTML = '<div class="stack" id="host-music"></div>';
      refreshMusic = hostMusic(element(body, '#host-music'), endpoint + '/music');
    } else if (tab === 'stats') {
      body.innerHTML = '<div class="stack" id="host-stats"></div>';
      stats = new HostStats(element(body, '#host-stats'), endpoint);
      void stats.refresh();
    } else {
      body.innerHTML = `
        <h2>Party controls</h2>
        <section class="panel stack"><div class="split"><h3>Drink orders</h3><span class="pill" id="order-state"></span></div>
          <div class="flow"><button class="btn primary" data-state="open">Open orders</button>
          <button class="btn" data-state="paused">Pause orders</button>
          <button class="btn" data-last-orders="start">Last orders</button>
          <button class="btn danger" data-state="closed">End party</button></div>
          <section id="host-last-orders" class="last-orders-controls stack" hidden>
            <div class="split"><h4>Last orders</h4><strong role="timer" aria-label="Time left for drink orders"></strong></div>
            <div class="flow">
              <button class="btn" data-last-orders="extend">Add 5 minutes</button>
              <button class="btn quiet" data-last-orders="cancel">Cancel countdown</button>
              <button class="btn danger" data-last-orders="close">Close orders now</button>
            </div>
          </section>
        </section>
        <section class="panel stack"><div class="split"><h3>Guest messages</h3><span class="pill" id="messages-state"></span></div>
          <p class="small">Signed-in guests choose whether to appear in the party’s messages directory.</p>
          <button class="btn" data-message-toggle type="button"></button></section>
        <section class="panel stack qr"><h3>Guest QR</h3><div id="guest-qr"></div></section>
        <button class="btn quiet" data-host="logout">Sign out</button>`;
      qrUrl = '';
      const toggle = element<HTMLButtonElement>(body, '[data-message-toggle]');
      toggle.addEventListener('click', async () => {
        const enabled = !data.messagesEnabled;
        setBusy(toggle, true);
        try {
          await api(endpoint + '/messages', 'PUT', { enabled });
          await refresh();
          setFeedback(feedback, enabled ? 'Guest messages enabled.' : 'Guest messages paused.');
        } catch (error) { setFeedback(feedback, message(error), true); }
        finally {
          setBusy(toggle, false);
          if (tab === 'event') refreshEvent();
        }
      });
      refreshEvent();
    }
  }

  function updateQuizChrome() {
    const live = Boolean(data.quiz) && data.state !== 'closed';
    app.classList.toggle('quiz-running', live);
    for (const dot of app.querySelectorAll<HTMLElement>('.host-quiz-dot')) dot.hidden = !live;
    if (live && tab === 'screen' && !autoQuizPane) {
      autoQuizPane = true;
      tvPane = 'quiz';
      useStorage('sessionStorage', 'wheesht-tv-pane', tvPane);
      showTvPane(tvPane);
    }
    if (!live) autoQuizPane = false;
    syncQuiz?.(data.quiz ?? null, data.state === 'closed', data.serverNow, data.quizBank);
  }

  function updateDisplayStatus() {
    updateQuizChrome();
    syncGamePoll?.(data.poll ?? null, data.state === 'closed');
    syncScreen?.(data.screen, data.state === 'closed', data.serverNow);
    if (tab !== 'screen') return;
    const status = element<HTMLElement>(body, '#display-status');
    status.textContent = data.displayOnline ? 'TV connected' : 'Waiting for TV';
    status.classList.toggle('is-waiting', !data.displayOnline);
    const nudge = body.querySelector<HTMLElement>('#tv-pair-nudge');
    if (nudge) nudge.hidden = data.displayOnline;
    const pairQuick = body.querySelector<HTMLButtonElement>('[data-pair-quick]');
    if (pairQuick) {
      pairQuick.classList.toggle('primary', !data.displayOnline);
      pairQuick.classList.toggle('quiet', data.displayOnline);
      pairQuick.textContent = data.displayOnline ? 'New pairing code' : 'Pair TV';
    }
    element(body, '#menu-override').textContent = data.openUntil && Date.parse(data.openUntil) > Date.now()
      ? 'Drinks menu open until ' + new Date(data.openUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      : 'Drinks menu follows the schedule — or open it now.';
    paintScenes();
    settingsForm?.sync(data.settings, data.settingsVersion);
  }

  function drawOrderControls() {
    const clock = lastOrdersClock(data, Date.now() + serverOffset);
    const orderState = body.querySelector('#order-state');
    if (orderState) {
      orderState.textContent = clock.remaining ? 'Last orders'
        : { open: 'Open', paused: clock.ended ? 'Last orders ended' : 'Paused', closed: 'Ended' }[clock.state];
    }
    for (const control of body.querySelectorAll<HTMLButtonElement>('button[data-state]')) {
      control.disabled = changingOrders || clock.state === 'closed' || clock.state === control.dataset.state;
      control.classList.toggle('primary', control.dataset.state === clock.state && !clock.remaining);
    }
    const start = body.querySelector<HTMLButtonElement>('[data-last-orders=start]');
    if (start) {
      start.hidden = clock.remaining > 0;
      start.disabled = changingOrders || clock.state !== 'open';
    }
    const panel = body.querySelector<HTMLElement>('#host-last-orders');
    if (!panel) return;
    panel.hidden = !clock.remaining;
    const timer = panel.querySelector('[role=timer]');
    if (timer) timer.textContent = timerText(clock.remaining);
    for (const control of panel.querySelectorAll<HTMLButtonElement>('button')) control.disabled = changingOrders;
  }

  function refreshEvent() {
    element(body, '#messages-state').textContent = data.messagesEnabled && data.state !== 'closed' ? 'Available' : 'Paused';
    const messagesToggle = element<HTMLButtonElement>(body, '[data-message-toggle]');
    messagesToggle.textContent = data.messagesEnabled ? 'Pause messages' : 'Enable messages';
    if (messagesToggle.getAttribute('aria-busy') !== 'true') messagesToggle.disabled = data.state === 'closed';
    drawOrderControls();
    if (qrUrl === data.guestUrl) return;
    qrUrl = data.guestUrl;
    const revision = ++qrRevision;
    void Promise.all([QRCode.toDataURL(qrUrl, { width: 360, margin: 4 }), QRCode.toString(qrUrl, { type: 'svg', margin: 4 })])
      .then(([png, svg]) => {
        if (tab !== 'event' || revision !== qrRevision) return;
        element(body, '#guest-qr').innerHTML = `
          <div class="stack">
            <img src="${png}" alt="QR code for the guest drinks menu" width="360" height="360">
            <a href="${escape(qrUrl)}" target="_blank" rel="noopener">${escape(qrUrl)}</a>
            <div class="flow"><a class="btn" download="christmas-drinks-qr.png" href="${png}">Download PNG</a>
            <a class="btn" download="christmas-drinks-qr.svg" href="data:image/svg+xml,${encodeURIComponent(svg)}">Download SVG</a></div>
          </div>`;
      }).catch(error => {
        if (tab === 'event') setFeedback(feedback, message(error), true);
      });
  }

  function confirmAction(title: string, description: string, run: () => Promise<void>) {
    dialog.innerHTML = `<form class="stack"><div class="split"><p class="eyebrow">Host controls</p>
      <button type="button" class="btn icon" data-dismiss aria-label="Close">×</button></div><h2 id="host-dialog-title">${title}</h2>
      <p class="muted">${description}</p><p class="feedback" role="status"></p><button class="btn primary">Confirm</button></form>`;
    element(dialog, '[data-dismiss]').addEventListener('click', () => dialog.close());
    element(dialog, 'form').addEventListener('submit', async event => {
      event.preventDefault();
      const button = element<HTMLButtonElement>(dialog, 'button[type=submit], .primary');
      setBusy(button, true);
      try { await run(); dialog.close(); }
      catch (error) { setFeedback(element(dialog, '.feedback'), message(error), true); }
      finally { setBusy(button, false); }
    });
    dialog.showModal();
  }

  function orderAction(order: Order, action: State, control: HTMLButtonElement, funny = false) {
    if (['needs_change', 'rejected', 'cancelled'].includes(action)) {
      const verb = { needs_change: 'Request a change', rejected: 'Decline order', cancelled: 'Cancel order' }[action as 'needs_change' | 'rejected' | 'cancelled'];
      const reasons = [
        'The bar elves have called a tactical timeout.',
        'This round has been vetoed by the Festive Drinks Committee.',
        'The cocktail has gone into witness protection. Try another?',
      ];
      dialog.innerHTML = `<form class="stack"><div class="split"><p class="eyebrow">Order ${order.number}</p>
        <button type="button" data-dismiss class="btn icon" aria-label="Close">×</button></div>
        <h2 id="host-dialog-title">${verb}</h2>
        ${funny ? `<label>Pick a line <select name="funny-line">
          ${reasons.map((reason, index) => `<option value="${index}">${escape(reason)}</option>`).join('')}
        </select></label>` : ''}
        <label>Reason for the guest <textarea name="reason" required maxlength="200">${funny ? escape(reasons[0]) : ''}</textarea></label>
        <p class="feedback" role="status"></p><button class="btn primary" type="submit">${verb}</button></form>`;
      element(dialog, '[data-dismiss]').addEventListener('click', () => dialog.close());
      dialog.querySelector<HTMLSelectElement>('[name=funny-line]')?.addEventListener('change', event => {
        const select = event.target as HTMLSelectElement;
        element<HTMLTextAreaElement>(dialog, '[name=reason]').value = reasons[Number(select.value)];
      });
      element<HTMLFormElement>(dialog, 'form').addEventListener('submit', async event => {
        event.preventDefault();
        const form = event.currentTarget as HTMLFormElement;
        const button = element<HTMLButtonElement>(form, 'button[type=submit]');
        setBusy(button, true);
        try {
          const latest = data.orders.find(entry => entry.id === order.id) ?? order;
          await applyAction(latest, action, String(new FormData(form).get('reason') || ''));
          dialog.close();
        } catch (error) {
          setFeedback(element(dialog, '.feedback'), message(error), true);
          if (error instanceof ApiError && error.status === 409) void refresh();
        }
        finally { setBusy(button, false); }
      });
      dialog.showModal();
      return;
    }
    setBusy(control, true);
    void applyAction(order, action).catch(error => {
      setFeedback(feedback, message(error), true);
      if (error instanceof ApiError && error.status === 409) void refresh();
    }).finally(() => setBusy(control, false));
  }

  async function applyAction(order: Order, action: State, reason = '') {
    const returned = await api<Order>(endpoint + '/orders/' + order.id + '/actions', 'POST', {
      revision: order.revision, action, reason,
    });
    data.orders = data.orders.map(entry => entry.id === order.id ? { ...entry, ...returned } : entry);
    if (tab === 'orders') renderQueue();
    setFeedback(feedback, `Order ${order.number} · ${labels[returned.state]}`);
    await refresh();
  }

  async function setState(state: HostData['state']) {
    await api(endpoint + '/state', 'PUT', { state });
    await refresh();
  }

  app.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (button.dataset.tab) {
      if (tab === button.dataset.tab) return;
      tab = button.dataset.tab as Tab;
      for (const control of app.querySelectorAll<HTMLElement>('[data-tab]')) {
        control.setAttribute('aria-pressed', String(control.dataset.tab === tab));
      }
      setFeedback(feedback, '');
      renderTab();
      if (location.hash && location.hash !== '#' + tab) history.replaceState(null, '', location.pathname);
      window.scrollTo(0, 0);
      return;
    }
    if ('addManual' in button.dataset) {
      const drink = data.menu.find(d => d.id === element<HTMLSelectElement>(body, '#manual-drink').value);
      if (drink) manual.choose(drink);
      return;
    }
    if ('reviewManual' in button.dataset) { manual.cart(); return; }
    const card = button.closest<HTMLElement>('[data-order]');
    if (card && button.dataset.action) {
      const order = data.orders.find(entry => entry.id === card.dataset.order);
      if (order) orderAction(order, button.dataset.action as State, button, 'funny' in button.dataset);
      return;
    }
    if (button.dataset.lastOrders) {
      const action = button.dataset.lastOrders;
      changingOrders = true;
      drawOrderControls();
      try {
        await api(endpoint + '/last-orders', 'PUT', { action, expectedUntil: data.lastOrdersUntil ?? null });
        await refresh();
      } catch (error) {
        await refresh();
        setFeedback(feedback, message(error), true);
      } finally {
        changingOrders = false;
        if (tab === 'event' || tab === 'orders') drawOrderControls();
      }
      return;
    }
    const action = button.dataset.host;
    const state = button.dataset.state as HostData['state'] | undefined;
    if (!action && !state && !button.dataset.notice) return;
    try {
      setBusy(button, true);
      if (state === 'closed') {
        confirmAction('End the party for good?',
          'This can’t be undone — guests can’t order, join or play again tonight. Use Pause for a break. You can still finish orders in the queue.',
          () => setState(state));
      } else if (state) {
        changingOrders = true;
        drawOrderControls();
        try { await setState(state); }
        finally {
          changingOrders = false;
          if (tab === 'event' || tab === 'orders') drawOrderControls();
        }
        return;
      }
      else if (button.dataset.notice) {
        await api(endpoint + '/notices/' + button.dataset.notice + '/' + button.dataset.action, 'POST');
        await refresh();
      } else if (action === 'pair-code') {
        const { code } = await api<{ code: string }>(endpoint + '/pair-code', 'POST');
        lastPairCode = code;
        autoQuizPane = true;
        if (tab !== 'screen') {
          tab = 'screen';
          tvPane = 'setup';
          useStorage('sessionStorage', 'wheesht-tv-pane', tvPane);
          for (const control of app.querySelectorAll<HTMLElement>('[data-tab]')) {
            control.setAttribute('aria-pressed', String(control.dataset.tab === tab));
          }
          renderTab();
          window.scrollTo(0, 0);
        } else {
          tvPane = 'setup';
          useStorage('sessionStorage', 'wheesht-tv-pane', tvPane);
          showTvPane(tvPane);
        }
        const codeNode = body.querySelector<HTMLElement>('#pair-code');
        if (codeNode) codeNode.textContent = code;
        const copy = body.querySelector<HTMLButtonElement>('[data-host=copy-pair]');
        if (copy) copy.hidden = false;
        setFeedback(feedback, 'Pairing code · ' + code);
      } else if (action === 'copy-pair') {
        if (!lastPairCode) {
          setFeedback(feedback, 'Get a pairing code first.', true);
        } else {
          try {
            await navigator.clipboard.writeText(lastPairCode.replace(/\s+/g, ''));
            setFeedback(feedback, 'Code copied.');
          } catch {
            setFeedback(feedback, 'Couldn’t copy — type ' + lastPairCode + ' on the TV.', true);
          }
        }
      } else if (action === 'dismiss-alerts') {
        await api(endpoint + '/notices/acknowledge-all', 'POST');
        await refresh();
        setFeedback(feedback, 'TV alerts cleared.');
      } else if (action === 'unpair') {
        confirmAction('Unpair the TV?', 'Paired screens will need a new code to reconnect.', async () => {
          await api(endpoint + '/unpair', 'POST');
          lastPairCode = '';
          await refresh();
        });
      } else if (action === 'open-menu') {
        const result = await api<{ openUntil: string }>(endpoint + '/open-menu', 'POST');
        data.openUntil = result.openUntil;
        const until = new Date(result.openUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        setFeedback(feedback, 'Drinks menu open until ' + until + '.');
        updateDisplayStatus();
        await refresh();
      } else if (action === 'logout') {
        await api(endpoint + '/logout', 'POST');
        location.reload();
      }
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      setBusy(button, false);
      if (state && (tab === 'event' || tab === 'orders')) drawOrderControls();
    }
  });

  manual.sync(data.menu, data.menuVersion, data.settings.maxPerOrder);
  announce();
  renderTab();
  poll(refresh, () => (data.quiz && data.quiz.phase !== 'ended') ? 1000 : 3000);
  window.setInterval(() => { if (tab === 'orders') drawWaits(); }, 20000);
  window.setInterval(() => {
    if (!data.lastOrdersUntil) return;
    announce();
    if (tab === 'event' || tab === 'orders') drawOrderControls();
  }, 1000);
}

function cardRevision(order: Order) {
  return order.revision + ':' + JSON.stringify(order.affected ?? []);
}

function makeCard(order: Order): HTMLElement {
  const card = document.createElement('article');
  card.className = 'host-card panel receipt';
  card.dataset.order = order.id;
  card.dataset.state = order.state;
  card.dataset.version = cardRevision(order);
  const nextAction = next[order.state];
  card.innerHTML = `
    <div class="host-card-heading"><div><p class="eyebrow">Order #${order.number}</p>
    <h3>${escape(order.label)}</h3></div>${statePill(order)}</div>
    ${isActive(order) && order.state !== 'needs_change' ? `<p class="host-wait" data-created="${escape(order.created)}">${icon('clock')}<span></span></p>` : ''}
    ${receiptItems(order)}
    ${order.note ? `<p class="small">Note · ${escape(order.note)}</p>` : ''}
    ${order.reason ? `<p class="reason">${escape(order.reason)}</p>` : ''}
    ${order.affected?.length ? `<p class="feedback error">Stock changed · ${escape(order.affected.join(', '))}</p>` : ''}
    ${isActive(order) ? `<div class="flow">
      ${nextAction ? `<button class="btn primary" data-action="${nextAction[0]}">${nextAction[1]}</button>` : ''}
      ${order.state === 'new' || order.state === 'accepted' ? '<button class="btn" data-action="needs_change">Request a change</button>' : ''}
      <button class="btn quiet danger" data-action="${order.state === 'new' ? 'rejected' : 'cancelled'}">${order.state === 'new' ? 'Decline' : 'Cancel'}</button>
      ${order.state === 'new' ? '<button class="btn quiet" data-action="rejected" data-funny>Funny decline</button>' : ''}
    </div>` : ''}`;
  return card;
}

function login(app: HTMLElement, id: string, endpoint: string) {
  app.innerHTML = `<div class="host-login panel stack">
    <p class="eyebrow">Christmas in Edinburgh</p><h1>Host sign in</h1>
    <form class="stack"><label>Host passphrase <input name="secret" type="password" autocomplete="current-password" required maxlength="256"></label>
    <p class="feedback" role="status"></p><button class="btn primary" type="submit">Open host controls</button></form>
  </div>`;
  const form = element<HTMLFormElement>(app, 'form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = element<HTMLButtonElement>(form, 'button');
    setBusy(button, true);
    try {
      await api(endpoint + '/login', 'POST', { secret: new FormData(form).get('secret') });
      form.reset();
      await host(app, id);
    } catch (error) { setFeedback(element(form, '.feedback'), message(error), true); }
    finally { setBusy(button, false); }
  });
}
