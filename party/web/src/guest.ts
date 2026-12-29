import { api, ApiError, element, escape, message, poll, setFeedback, useStorage } from './common';
import { Composer, isActive, orderProgress, receiptItems, statePill } from './composer';
import { icon } from './icons';
import { clockTime } from './party-ui';
import { guestGamePoll } from './game-poll';
import { coupPhone, hubStatus } from './coup-phone';
import { mafiaHubStatus, mafiaPhone } from './mafia-phone';
import { bringStatus, guestBring, thanksBlock, wireThanks } from './bring';
import { guestQuiz } from './quiz';
import { guestMusic } from './music';
import { guestMessages, guestProfile } from './social';
import { lastOrdersClock, secondsLeft, timerText } from './timer';
import type { Drink, GuestData, Order, SnowBurst } from './types';

type GuestView = 'home' | 'drinks' | 'menu' | 'songs' | 'receipts' | 'profile' | 'messages' | 'table' | 'quiz' | 'coup' | 'mafia' | 'bring';

function guestView(hasMusic: boolean, data: GuestData): GuestView {
  switch (location.hash) {
    case '#drinks': return 'drinks';
    case '#menu': return 'menu';
    case '#receipts': return 'receipts';
    case '#profile': return data.signIn || data.profile ? 'profile' : 'home';
    case '#table': return 'table';
    case '#quiz': return data.quiz ? 'quiz' : 'home';
    case '#coup': return data.coup ? 'coup' : 'home';
    case '#mafia': return data.mafia ? 'mafia' : 'home';
    case '#bring': return data.bring ? 'bring' : 'home';
    case '#messages': return data.profile ? 'messages' : 'home';
    case '#songs': return hasMusic ? 'songs' : 'home';
    default: return 'home';
  }
}

export async function guest(app: HTMLElement, publicId: string) {
  const endpoint = '/guest/' + publicId;
  let data: GuestData;
  let existingSession = false;
  try {
    data = await api<GuestData>(endpoint);
    existingSession = data.joined;
    if (!data.joined && data.state !== 'closed') {
      await api(endpoint + '/join', 'POST');
      data = await api<GuestData>(endpoint);
    }
  } catch (error) {
    app.innerHTML = `<div class="initial"><p class="eyebrow">Christmas in Edinburgh</p>
      <h1>${error instanceof ApiError && error.status === 404 ? 'Party unavailable' : 'The bar is out of reach'}</h1>
      <p>${escape(message(error))}</p><button class="btn" id="guest-retry">Try again</button></div>`;
    element(app, '#guest-retry').addEventListener('click', () => location.reload());
    return;
  }
  app.classList.add('guest-page');
  app.innerHTML = `
    <section class="guest-welcome" id="guest-home" aria-labelledby="welcome-title">
      <header class="guest-welcome-cover">
        <div class="guest-welcome-title">
          <h1 id="welcome-title" tabindex="-1">Christmas <em>in Edinburgh</em></h1>
        </div>
      </header>
      <div class="guest-welcome-actions">
        <nav class="welcome-menu" aria-label="Party menu">
          <a class="welcome-action welcome-quiz" id="welcome-quiz" href="#quiz" hidden>
            <span class="welcome-quiz-copy">
              <strong id="welcome-quiz-name">Christmas quiz</strong>
              <small id="welcome-quiz-status">Answer now</small>
            </span>
            <span aria-hidden="true">→</span>
          </a>
          <a class="welcome-action welcome-coup" id="welcome-coup" href="#coup" hidden>${icon('cards', 'welcome-icon')}<span><strong>Naughty or Nice</strong><small id="coup-status"></small></span><span aria-hidden="true">→</span></a>
          <a class="welcome-action welcome-mafia" id="welcome-mafia" href="#mafia" hidden>${icon('vote', 'welcome-icon')}<span><strong>Mafia / Werewolf</strong><small id="mafia-status"></small></span><span aria-hidden="true">→</span></a>
          <a class="welcome-action welcome-order" id="welcome-order" href="#drinks">
            ${icon('glass', 'welcome-icon')}<span><strong>Order a drink</strong><small id="welcome-drinks"></small></span><span aria-hidden="true">→</span>
          </a>
          <a class="welcome-action welcome-bring" id="welcome-bring" href="#bring" hidden>${icon('bottle', 'welcome-icon')}<span><strong>Bring a bottle</strong><small id="bring-status"></small></span><span aria-hidden="true">→</span></a>
          <a class="welcome-action" id="welcome-browse" href="#menu">${icon('menu', 'welcome-icon')}<strong>Drinks menu</strong><span aria-hidden="true">→</span></a>
          <a class="welcome-action welcome-vote" id="welcome-vote" href="#table" hidden>${icon('vote', 'welcome-icon')}<strong>Vote for the next game</strong><span aria-hidden="true">→</span></a>
          ${data.music ? `<a class="welcome-action" href="#songs">${icon('music', 'welcome-icon')}<strong>Add a song</strong><span aria-hidden="true">→</span></a>` : ''}
          <button type="button" class="welcome-action welcome-snow" id="welcome-snow" hidden>${icon('snow', 'welcome-icon')}<span><strong>Make it snow</strong><small id="snow-status"></small></span></button>
        </nav>
        <section class="welcome-other" aria-labelledby="guest-other-title">
          <h2 class="eyebrow" id="guest-other-title">Other</h2>
          <a href="#table" id="welcome-table" hidden>${icon('cards')}At the table<span aria-hidden="true">→</span></a>
          <a href="#receipts">${icon('receipt')}Your orders<span id="order-indicator" hidden aria-hidden="true"></span><span aria-hidden="true">→</span></a>
          ${data.profile ? '' : `<button type="button" id="change-guest-name" hidden>${icon('pencil')}Change name<span aria-hidden="true">→</span></button>`}
          ${data.profile ? `<a href="#messages">${icon('chat')}Messages<span aria-hidden="true">→</span></a>` : ''}
          ${data.signIn || data.profile ? `<a href="#profile" id="welcome-profile">${icon('user')}<span></span><span aria-hidden="true">→</span></a>` : ''}
        </section>
      </div>
    </section>
    <div class="shell"><p class="feedback" id="guest-feedback" role="status"></p></div>
    <a class="quiz-live-nudge" id="quiz-nudge" href="#quiz" hidden><span id="quiz-nudge-name">Christmas quiz</span> is live · Answer now <span aria-hidden="true">→</span></a>
    <div class="guest-connection" id="guest-connection" role="status" hidden>Connection lost. Reconnecting…</div>
    <div class="shell guest-content" id="guest-detail" hidden>
      <a class="btn guest-back" href="#home"><span aria-hidden="true">←</span> Party menu</a>
      <section id="drinks" class="section" aria-labelledby="drinks-title" hidden>
        <div class="split"><h2 id="drinks-title" tabindex="-1">Drinks menu</h2><span class="pill" id="guest-state"></span></div>
        <div class="guest-last-orders" id="guest-last-orders" hidden>
          <span>Last orders</span><strong role="timer" aria-label="Time left for drink orders"></strong>
        </div>
        <p class="subtle" id="guest-availability" hidden></p>
        <a class="btn primary guest-browse-order" href="#drinks" hidden>Order a drink</a>
        <input id="drink-search" type="search" maxlength="80" aria-label="Find a drink" placeholder="Find a drink">
        <div class="tabs guest-tabs" id="drink-tabs" role="group" aria-label="Drink categories"></div>
        <div class="drink-grid" id="guest-menu"></div>
      </section>
      <section id="quiz" class="section stack" aria-labelledby="quiz-title" hidden>
        <h2 id="quiz-title" class="visually-hidden" tabindex="-1">Christmas quiz</h2>
        <section class="panel stack quiz-panel" id="guest-quiz" aria-label="Christmas quiz" hidden></section>
      </section>
      <section id="table" class="section stack" aria-labelledby="table-title" hidden>
        <h2 id="table-title" tabindex="-1">At the table</h2>
        <section class="panel stack" id="guest-game-poll" aria-label="Game vote" hidden></section>
        <div id="guest-timer" class="guest-table-timer" hidden><span></span><strong></strong></div>
        <div id="guest-rules"></div>
        <p id="table-empty" class="muted">Check back when a game starts.</p>
      </section>
      <section id="coup" class="section" aria-labelledby="coup-title" hidden></section>
      <section id="mafia" class="section" aria-labelledby="mafia-title" hidden></section>
      <section id="bring" class="section stack" aria-labelledby="bring-title" hidden></section>
      <section id="receipts" class="section" aria-labelledby="receipts-title" hidden>
        <h2 id="receipts-title" tabindex="-1">Your orders</h2>
        <p class="muted" id="receipt-empty">Once you place an order, you can follow it here.</p>
        <button class="btn" type="button" id="pending-receipt" hidden>Check last submission</button>
        <div id="receipt-list"></div>
      </section>
      ${data.signIn || data.profile ? `
      <section id="profile" class="section stack" aria-labelledby="profile-title" hidden>
        <h2 id="profile-title" tabindex="-1">Your party profile</h2>
        ${data.profile ? '' : '<p class="muted">Sign in to keep your party stats, choose an avatar, and message friends. Drinks and songs are open to guests.</p>'}
        <p class="feedback" role="status"></p><div class="stack" data-account-content></div>
      </section>` : ''}
      ${data.profile ? `
      <section id="messages" class="section stack" aria-labelledby="messages-title" hidden>
        <h2 id="messages-title" tabindex="-1">Messages</h2>
        <div class="dm-directory" data-message-directory aria-label="Guests"></div>
        <section class="panel stack dm-thread" data-message-thread hidden>
          <h3></h3>
          <div data-message-list class="dm-list" aria-label="Conversation"></div>
          <form class="stack"><label>Message <textarea rows="2" maxlength="500" required></textarea></label>
            <button class="btn primary" type="submit">Send message</button>
          </form>
        </section>
        <p class="feedback" role="status"></p>
      </section>` : ''}
      ${data.music ? '<section id="songs" class="section" aria-labelledby="songs-title" hidden></section>' : ''}
    </div>
    <aside class="cart-bar" id="cart-bar" hidden>
      <div class="shell"><button class="btn primary" id="view-cart"><span id="cart-label">Review order</span><span id="cart-size"></span></button></div>
    </aside>
    <dialog class="mobile-sheet" id="order-dialog" aria-labelledby="dialog-title"></dialog>
    <dialog class="mobile-sheet" id="guest-name-dialog" aria-labelledby="guest-name-title">
      <form class="stack" method="dialog">
        <h2 id="guest-name-title">What should we call you?</h2>
        <p class="small">We’ll show this name with your orders, songs and anything you bring.</p>
        <label>Your name <input name="label" autocomplete="nickname" maxlength="30" required autofocus></label>
        <div class="flow"><button class="btn primary" value="save">Continue</button>
        <button class="btn quiet" value="cancel" formnovalidate>Cancel</button></div>
      </form>
    </dialog>`;

  const menu = element(app, '#guest-menu');
  const tabs = element(app, '#drink-tabs');
  const receipts = element(app, '#receipt-list');
  const feedback = element<HTMLElement>(app, '#guest-feedback');
  const connection = element<HTMLElement>(app, '#guest-connection');
  const cartButton = element<HTMLButtonElement>(app, '#view-cart');
  const availability = element<HTMLElement>(app, '#guest-availability');
  const nameKey = 'wheesht-party-name:' + publicId;
  let rememberedName = useStorage<string>('localStorage', nameKey)
    || (!data.profile && (data.orders[0]?.label || useStorage<string>('sessionStorage', 'wheesht-party-song:' + endpoint + '/music:name'))) || '';
  const nameDialog = element<HTMLDialogElement>(app, '#guest-name-dialog');
  const nameInput = element<HTMLInputElement>(nameDialog, 'input');
  const changeName = app.querySelector<HTMLButtonElement>('#change-guest-name');

  function saveName(value: string) {
    if (data.profile) return;
    rememberedName = value.trim().slice(0, 30);
    useStorage('localStorage', nameKey, rememberedName);
    composer.defaultName = rememberedName;
    if (changeName) changeName.hidden = !rememberedName;
  }

  function askName() {
    return new Promise<string>(resolve => {
      nameInput.setCustomValidity('');
      nameInput.value = rememberedName;
      nameDialog.returnValue = '';
      nameDialog.addEventListener('close', () => {
        const name = nameDialog.returnValue === 'save' ? nameInput.value.trim() : '';
        if (name) saveName(name);
        resolve(name);
      }, { once: true });
      nameDialog.showModal();
    });
  }

  element(nameDialog, 'form').addEventListener('submit', event => {
    if ((event as SubmitEvent).submitter?.getAttribute('value') !== 'cancel' && !nameInput.value.trim()) {
      event.preventDefault();
      nameInput.setCustomValidity('Enter your name.');
      nameInput.reportValidity();
    }
  });
  nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
  changeName?.addEventListener('click', () => { void askName(); });
  const music = data.music ? guestMusic(element(app, '#songs'), endpoint + '/music', async () =>
    data.profile?.name || rememberedName || await askName()) : undefined;
  const accountPanel = app.querySelector<HTMLElement>('#profile');
  const messagesPanel = app.querySelector<HTMLElement>('#messages');
  const profile = accountPanel ? guestProfile(accountPanel, endpoint, Boolean(data.profile), data.signIn, refresh) : undefined;
  const messages = messagesPanel && data.profile ? guestMessages(messagesPanel, endpoint, data.profile.id) : undefined;
  let view = guestView(Boolean(music), data);
  const composer = new Composer(
    element(app, '#order-dialog'), endpoint + '/orders',
    (draft, pending, edit) => edit
      ? api<Order>(edit.path, 'PATCH', { ...draft, revision: edit.revision })
      : api<Order>(pending.path, 'POST', { ...pending.draft, key: pending.key }),
    updateCart,
    order => {
      data.orders = [order, ...data.orders.filter(current => current.id !== order.id)];
      renderReceipts();
      setFeedback(feedback, `Order ${order.number} received.`);
      if (view !== 'receipts') location.hash = 'receipts';
      else element<HTMLElement>(app, '#receipts-title').focus();
      void refresh();
    },
    data.orderScope ?? null, existingSession,
  );
  if (composer.needsReceiptCheck) setFeedback(feedback, 'If your last order missed a receipt, check with the host before placing it again.', true);
  composer.browse = () => {
    if (view !== 'drinks') location.hash = 'drinks';
  };
  composer.hideKnownName = true;
  composer.rememberName = saveName;
  if (rememberedName && !data.profile) saveName(rememberedName);
  let category = '';
  let drinkQuery = '';
  let receiptState = '';
  let menuState = '';
  let refreshCount = 0;
  let timerOffset = 0;
  let tableKey = '';
  let tableTick = 0;
  let openedQuizId = '';
  const lastCall = () => lastOrdersClock(data, Date.now() + timerOffset);
  const tableTimer = element<HTMLElement>(app, '#guest-timer');
  const showPoll = guestGamePoll(element(app, '#guest-game-poll'), endpoint, refresh);
  const showQuiz = guestQuiz(
    element(app, '#guest-quiz'), endpoint, refresh,
    () => data.profile?.name || rememberedName,
    askName,
  );
  const coup = coupPhone(element(app, '#coup'), endpoint, () => data.profile?.name || rememberedName, () => { void refresh(); });
  const mafia = mafiaPhone(element(app, '#mafia'), endpoint, () => data.profile?.name || rememberedName, () => { void refresh(); });
  const getName = async () => data.profile?.name || rememberedName || await askName();
  const bring = guestBring(element(app, '#bring'), endpoint, getName, refresh);
  wireThanks(receipts, endpoint, getName, feedback, () => { void refresh(); });
  function drawBring() {
    const link = element<HTMLElement>(app, '#welcome-bring');
    link.hidden = !data.bring;
    link.classList.toggle('needs-you', Boolean(data.thanks?.unseen));
    element(app, '#bring-status').textContent = bringStatus(data.bring, data.thanks);
    bring.draw(data.bring, data.thanks);
    if (view === 'bring' && data.thanks?.unseen) void bring.seen(data.thanks);
  }
  function drawCoup() {
    const link = element<HTMLElement>(app, '#welcome-coup');
    link.hidden = !data.coup;
    link.classList.toggle('needs-you', Boolean(data.coup?.needsYou));
    element(app, '#coup-status').textContent = hubStatus(data.coup);
    if (!data.coup && view === 'coup') location.hash = '#home';
  }
  function drawMafia() {
    const link = element<HTMLElement>(app, '#welcome-mafia');
    link.hidden = !data.mafia;
    link.classList.toggle('needs-you', Boolean(data.mafia?.needsYou));
    element(app, '#mafia-status').textContent = mafiaHubStatus(data.mafia);
    if (!data.mafia && view === 'mafia') location.hash = '#home';
  }
  function drawTimer() {
    const timer = data.screen?.timer;
    tableTimer.hidden = !timer;
    if (!timer) return;
    const remaining = secondsLeft(timer, Date.now() + timerOffset);
    element(tableTimer, 'span').textContent = timer.label;
    element(tableTimer, 'strong').textContent = !remaining ? 'Time’s up'
      : timerText(remaining) + (timer.endsAt ? '' : ' · paused');
  }
  function quizStatusLine() {
    const quiz = data.quiz;
    if (!quiz) return 'Answer now';
    if (quiz.phase === 'show') return quiz.practice ? 'Practice · answer now' : `Q${quiz.index + 1} of ${quiz.total} · answer now`;
    if (quiz.phase === 'locked') return 'Pens down';
    if (quiz.phase === 'reveal') return 'The answer';
    return quiz.practice ? 'Practice board' : quiz.stoppedEarly ? 'Round stopped' : 'The board';
  }

  function drawQuizNudge() {
    const nudge = element<HTMLElement>(app, '#quiz-nudge');
    const quiz = data.quiz;
    const needsAnswer = Boolean(quiz && quiz.phase === 'show' && !quiz.choice);
    const away = view === 'drinks' || view === 'menu' || view === 'songs' || view === 'receipts' || view === 'bring';
    nudge.hidden = !(needsAnswer && away);
    nudge.classList.toggle('is-urgent', needsAnswer && away);
  }

  function drawTable() {
    const rules = data.screen?.rules;
    const voting = data.poll?.status === 'open';
    const quizLive = Boolean(data.quiz);
    const hasContent = Boolean(rules || data.screen?.timer || data.poll);
    element<HTMLElement>(app, '#welcome-vote').hidden = !voting;
    const quizLink = element<HTMLElement>(app, '#welcome-quiz');
    quizLink.hidden = !quizLive;
    quizLink.classList.toggle('needs-you', quizLive && data.quiz?.phase === 'show' && !data.quiz.choice);
    element(app, '#welcome-quiz-status').textContent = quizStatusLine();
    const quizName = data.quiz?.family ? 'Family quiz' : (data.quiz?.packKicker || 'Christmas quiz');
    element(app, '#welcome-quiz-name').textContent = quizName;
    element(app, '#quiz-nudge-name').textContent = quizName;
    element<HTMLElement>(app, '#welcome-table').hidden = !hasContent || voting;
    element<HTMLElement>(app, '#table-empty').hidden = hasContent;
    showQuiz(data.quiz ?? null, data.serverNow);
    drawQuizNudge();
    if (!data.quiz) {
      openedQuizId = '';
      if (view === 'quiz') location.hash = '#home';
    } else if (data.quiz.id !== openedQuizId) {
      openedQuizId = data.quiz.id;
      // Pull people into the show when a round starts — leave drinkers alone.
      if ((view === 'home' || view === 'table') && data.quiz.phase !== 'ended') {
        location.hash = '#quiz';
        return;
      }
    }
    if (view !== 'table') return;
    showPoll(data.poll ?? null);
    const key = JSON.stringify(rules);
    if (tableKey !== key) {
      tableKey = key;
      element(app, '#guest-rules').innerHTML = rules
        ? `<h3>${escape(rules.title)}</h3><ul>${rules.lines.map(line => `<li>${escape(line)}</li>`).join('')}</ul>` : '';
    }
    drawTimer();
  }

  function showGuestView(focus = false) {
    view = guestView(Boolean(music), data);
    const drinks = view === 'drinks' || view === 'menu';
    element<HTMLElement>(app, '#guest-home').hidden = view !== 'home';
    element<HTMLElement>(app, '#guest-detail').hidden = view === 'home';
    element<HTMLElement>(app, '#drinks').hidden = !drinks;
    element<HTMLElement>(app, '#quiz').hidden = view !== 'quiz';
    element<HTMLElement>(app, '#table').hidden = view !== 'table';
    element<HTMLElement>(app, '#coup').hidden = view !== 'coup';
    element<HTMLElement>(app, '#mafia').hidden = view !== 'mafia';
    element<HTMLElement>(app, '#bring').hidden = view !== 'bring';
    if (view === 'bring') drawBring();
    coup.show(view === 'coup');
    mafia.show(view === 'mafia');
    window.clearInterval(tableTick);
    drawTable();
    if (view === 'table') tableTick = window.setInterval(drawTimer, 1000);
    element<HTMLElement>(app, '#receipts').hidden = view !== 'receipts';
    if (music) element<HTMLElement>(app, '#songs').hidden = view !== 'songs';
    if (accountPanel) accountPanel.hidden = view !== 'profile';
    if (messagesPanel) messagesPanel.hidden = view !== 'messages';
    app.classList.toggle('music-view', view === 'songs');
    if (drinks) renderMenu();
    if (view === 'songs') void music?.();
    if (view === 'messages') void messages?.();
    if (view === 'profile') void profile?.();
    updateCart();
    if (focus) {
      const heading = drinks ? '#drinks-title'
        : view === 'home' ? '#welcome-title'
          : view === 'quiz' ? '#quiz-title'
            : '#' + view + '-title';
      element<HTMLElement>(app, heading).focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function updateCart() {
    const canReview = composer.checking || (composer.total > 0 && (lastCall().state === 'open' || composer.editing));
    element<HTMLElement>(app, '#cart-bar').hidden = view !== 'drinks' || !canReview;
    element<HTMLElement>(app, '#pending-receipt').hidden = !composer.checking;
    element(app, '#cart-size').textContent = composer.checking ? 'Waiting for a receipt'
      : `${composer.total} ${composer.total === 1 ? 'drink' : 'drinks'}`;
    element(app, '#cart-label').textContent = composer.checking ? 'Check order'
      : composer.editing ? 'Review changes' : 'Review order';
  }

  function renderReceipts() {
    const key = JSON.stringify(data.orders) + ':' + data.state;
    if (key === receiptState) return;
    receiptState = key;
    element<HTMLElement>(app, '#receipt-empty').hidden = data.orders.length > 0;
    element<HTMLElement>(app, '#order-indicator').hidden = !data.orders.some(isActive);
    receipts.innerHTML = data.orders.slice(0, 10).map(order => {
      const editable = order.state === 'new' || order.state === 'needs_change';
      const change = order.state === 'needs_change';
      const placed = clockTime(order.created);
      return `
        <article class="panel receipt${change ? ' needs-change' : ''}" aria-label="Order ${order.number}">
          <div class="split"><h3>Order #${order.number}</h3>${statePill(order)}</div>
          ${placed ? `<p class="small receipt-time">Placed ${placed}</p>` : ''}
          ${orderProgress(order)}
          ${change ? `<div class="change-callout">${icon('note')}<div><strong>The host asked for a change</strong>
            ${order.reason ? `<p>${escape(order.reason)}</p>` : ''}</div></div>` : ''}
          ${receiptItems(order)}
          ${thanksBlock(order)}
          ${order.state === 'ready' ? '<p class="small">We’ll bring your drinks to you.</p>' : ''}
          ${order.reason && !change ? `<p class="reason">${escape(order.reason)}</p>` : ''}
          ${editable ? `<div class="flow">
            ${data.state !== 'closed' ? `<button class="btn${change ? ' primary' : ''}" data-edit="${order.id}">${icon('pencil')}Edit order</button>` : ''}
            <button class="btn quiet" data-cancel="${order.id}">Cancel order</button>
          </div>` : ''}
        </article>`;
    }).join('');
  }

  function renderMenu(force = false) {
    const browsing = view === 'menu';
    const ordering = lastCall();
    const canOrder = !browsing && (ordering.state === 'open' || (composer.editing && ordering.state !== 'closed'));
    const key = `${data.menuVersion}:${ordering.state}:${ordering.ended}:${category}:${browsing}:${drinkQuery}:${canOrder}`;
    if (!force && key === menuState) return;
    menuState = key;
    const categories = [...new Set(data.menu.map(drink => drink.category))];
    if (!categories.includes(category)) category = '';
    const matches = data.menu.filter(drink => !drinkQuery ||
      [drink.name, drink.category, drink.description].some(value => value.toLowerCase().includes(drinkQuery)));
    const groups = (category ? [category] : categories).filter(group => matches.some(drink => drink.category === group));
    tabs.replaceChildren(...['', ...categories].map(value => {
      const button = document.createElement('button');
      button.className = 'btn';
      button.textContent = value || 'All drinks';
      button.setAttribute('aria-pressed', String(category === value));
      button.onclick = () => {
        category = value;
        renderMenu(true);
        Array.from(tabs.querySelectorAll('button')).find(b => b.textContent === (value || 'All drinks'))?.focus();
      };
      return button;
    }));
    const state = element(app, '#guest-state');
    state.className = 'pill service-state ' + ordering.state;
    state.textContent =
      { open: 'Taking orders', paused: 'Orders paused', closed: 'Bar closed' }[ordering.state];
    element(app, '#drinks-title').textContent = browsing ? 'Drinks menu' : 'Order a drink';
    element<HTMLElement>(app, '.guest-browse-order').hidden = !browsing || ordering.state !== 'open';
    availability.hidden = ordering.state === 'open' || browsing || composer.editing;
    availability.textContent = ordering.state === 'closed' ? 'That’s all for tonight.'
      : ordering.ended ? 'Last orders have ended. You can still browse the menu.'
      : 'You can browse the menu while orders are paused.';
    menu.innerHTML = groups.map(group => `<section class="drink-section" aria-label="${escape(group)}">
      ${category ? '' : `<h3>${escape(group)}</h3>`}
      ${matches.filter(drink => drink.category === group).map(drink => card(drink, canOrder)).join('')}
    </section>`).join('') || (drinkQuery ? '<p>No drinks match that search.</p>' : '<p>The menu is being prepared.</p>');
  }

  function apply() {
    composer.sync(data.menu, data.menuVersion, data.maxPerOrder);
    composer.defaultName = data.profile?.name ?? rememberedName;
    timerOffset = data.serverNow ? Date.parse(data.serverNow) - Date.now() : 0;
    drawTable();
    drawCoup();
    drawMafia();
    drawBring();
    const profileLink = app.querySelector<HTMLElement>('#welcome-profile');
    if (profileLink) {
      element(profileLink, 'span').textContent = data.profile ? 'Your profile' : 'Sign in';
      profileLink.hidden = !data.signIn && !data.profile;
    }
    renderReceipts();
    drawOrdering();
    drawSnow();
  }

  const snowButton = element<HTMLButtonElement>(app, '#welcome-snow');
  let snowBusy = false;
  function drawSnow() {
    const rules = data.snowRequests;
    snowButton.hidden = !rules?.enabled;
    if (snowButton.hidden || !rules) return;
    const now = Date.now() + timerOffset;
    const last = data.screen?.snow;
    const wait = last ? Math.max(0, Math.ceil((Date.parse(last.at) + rules.cooldown * 1000 - now) / 1000)) : 0;
    const falling = Boolean(last && Date.parse(last.until) > now);
    snowButton.disabled = snowBusy || wait > 0;
    element(snowButton, '#snow-status').textContent = snowBusy ? 'Sending snow to the TV…'
      : falling ? 'It’s snowing on the TV' : wait ? `Ready again in ${wait}s` : 'Snow falls on the TV for everyone';
  }

  function phoneFlurry() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'phone-snow';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    void import('./snow').then(({ createSnow }) => {
      const fall = createSnow(canvas);
      fall.start({ enabled: true, style: 'gentle', density: 70 });
      window.setTimeout(() => canvas.classList.add('melting'), 3200);
      window.setTimeout(() => { fall.stop(); canvas.remove(); }, 4700);
    }).catch(() => canvas.remove());
  }

  snowButton.addEventListener('click', async () => {
    if (snowButton.disabled) return;
    snowBusy = true;
    drawSnow();
    try {
      const label = (data.profile?.name || rememberedName || '').slice(0, 30);
      const result = await api<{ snow: SnowBurst }>(endpoint + '/snow', 'POST', { label });
      data.screen = { ...data.screen, snow: result.snow };
      phoneFlurry();
      setFeedback(feedback, 'It’s snowing on the TV.');
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      snowBusy = false;
      drawSnow();
    }
  });

  function drawOrdering() {
    const clock = lastCall();
    if (view === 'drinks' || view === 'menu') renderMenu();
    const banner = element<HTMLElement>(app, '#guest-last-orders');
    banner.hidden = !clock.remaining;
    element(banner, '[role=timer]').textContent = timerText(clock.remaining);
    const welcome = element<HTMLAnchorElement>(app, '#welcome-order');
    const open = clock.state === 'open';
    welcome.setAttribute('href', open ? '#drinks' : '#menu');
    element(welcome, 'strong').textContent = open ? 'Order a drink' : 'Drinks menu';
    element<HTMLElement>(app, '#welcome-browse').hidden = !open;
    element(app, '#welcome-drinks').textContent = clock.remaining
      ? 'Last orders · ' + timerText(clock.remaining) + ' left'
      : clock.ended ? 'Last orders have ended. Browse the menu.' : {
        open: 'We’ll bring it to you.', paused: 'Ordering is paused. Browse what’s on.', closed: 'The bar is closed.',
      }[clock.state];
    updateCart();
  }

  async function refresh() {
    const version = ++refreshCount;
    try {
      const update = await api<GuestData>(endpoint);
      if (version !== refreshCount) return;
      if (data.orderScope !== update.orderScope) {
        location.reload();
        return;
      }
      data = update;
      connection.hidden = true;
      apply();
      if (view === 'songs') void music?.();
      if (view === 'messages') void messages?.();
    } catch {
      if (version === refreshCount) connection.hidden = false;
    }
  }

  menu.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-drink]');
    const drink = data.menu.find(item => item.id === button?.dataset.drink);
    if (drink) composer.choose(drink);
  });
  receipts.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    const order = data.orders.find(entry => entry.id === (button?.dataset.edit || button?.dataset.cancel));
    if (!button || !order || !isActive(order)) return;
    if (button.dataset.edit) composer.startEdit(order);
    else if (button.textContent === 'Cancel order') button.textContent = 'Confirm cancellation';
    else {
      button.disabled = true;
      try {
        await api(endpoint + '/orders/' + order.id + '/cancel', 'POST', {
          action: 'cancelled', revision: order.revision,
        });
        await refresh();
      } catch (error) { setFeedback(feedback, message(error), true); button.disabled = false; }
    }
  });
  const drinkSearch = element<HTMLInputElement>(app, '#drink-search');
  drinkSearch.addEventListener('input', () => {
    drinkQuery = drinkSearch.value.trim().toLowerCase();
    renderMenu();
  });
  window.addEventListener('storage', event => {
    if (event.key !== nameKey || data.profile) return;
    rememberedName = useStorage<string>('localStorage', nameKey) ?? '';
    composer.defaultName = rememberedName;
    if (changeName) changeName.hidden = !rememberedName;
  });
  cartButton.addEventListener('click', () => composer.cart());
  element(app, '#pending-receipt').addEventListener('click', () => composer.cart());
  window.addEventListener('hashchange', () => showGuestView(true));
  apply();
  showGuestView();
  poll(refresh, () => (data.quiz && data.quiz.phase !== 'ended') ? 1000 : 3000);
  window.setInterval(() => {
    if (data.lastOrdersUntil) drawOrdering();
    if (view === 'home') drawSnow();
  }, 1000);
}

function card(drink: Drink, canOrder: boolean): string {
  const soldOut = !drink.available || drink.groups.some(group =>
    group.required && group.choices.every(choice => !choice.available));
  const details = `<span class="drink-copy">
    <span class="drink-name">${escape(drink.name)}</span>
    ${drink.description ? `<span class="muted">${escape(drink.description)}</span>` : ''}
    ${drink.serve ? `<span class="drink-serve">${escape(drink.serve)}</span>` : ''}
    ${drink.credit ? `<span class="drink-credit">${escape(drink.credit)}</span>` : ''}
  </span>`;
  return soldOut || !canOrder
    ? `<article class="drink-card">${details}${soldOut ? '<span class="pill sold-out">Sold out</span>' : ''}</article>`
    : `<button type="button" class="drink-card" data-drink="${escape(drink.id)}" aria-label="Choose ${escape(drink.name)}">
        ${details}<span class="drink-add" aria-hidden="true">+</span></button>`;
}
