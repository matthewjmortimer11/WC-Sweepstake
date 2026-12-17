import { api, element, escape, message, setBusy, setFeedback } from './common';
import { ruleCards, ruleSources } from './rules-cards';
import type { ScreenState } from './types';

import { secondsLeft, timerText } from './timer';

export function hostScreen(root: HTMLElement, endpoint: string, refresh: () => Promise<void>) {
  root.innerHTML = `
    <p class="small tv-moments-lead">Drop a toast, put up rules, or run a party timer — without leaving the TV desk.</p>
    <section class="panel stack">
      <div class="split"><h3>Toast</h3><span class="pill" data-toast-state>Hidden</span></div>
      <form class="stack" id="toast-form">
        <label>Name <input name="name" maxlength="80" required placeholder="Matt is pouring"></label>
        <label>Line <input name="line" maxlength="120" placeholder="Don’t order yet"></label>
        <div class="flow"><button class="btn primary" type="submit">Show toast</button>
          <button class="btn quiet" type="button" data-clear-toast>Hide toast</button></div>
      </form>
    </section>
    <section class="panel stack">
      <div class="split"><h3>Rules</h3><span class="pill" data-rules-state>Hidden</span></div>
      <form class="stack" id="rule-form">
        <label>Rules card <select name="preset"><option value="">Custom card</option>
          ${Object.entries(ruleCards).map(([key, card]) => `<option value="${key}">${escape(card.title)}</option>`).join('')}
        </select></label>
        <a data-rules-source target="_blank" rel="noopener" hidden>Read the full rules ↗</a>
        <label>Title <input name="title" maxlength="80" required placeholder="Game rules"></label>
        <label>Rules <textarea name="lines" rows="5" maxlength="2209" required placeholder="One rule per line"></textarea></label>
        <div class="flow"><button class="btn primary" type="submit">Show on TV</button><button class="btn quiet" type="button" data-clear-rules>Hide rules</button></div>
      </form>
    </section>
    <section class="panel stack">
      <div class="split"><h3>Party timer</h3><span class="pill" data-timer-state>Hidden</span></div>
      <form class="stack" id="timer-form">
        <label>Label <input name="label" maxlength="80" required value="Game timer"></label>
        <div class="flow" aria-label="Quick durations" role="group">
          <button class="btn" type="button" data-duration="30">30 sec</button>
          <button class="btn" type="button" data-duration="60">1 min</button>
          <button class="btn" type="button" data-duration="180">3 min</button>
          <button class="btn" type="button" data-duration="300">5 min</button>
        </div>
        <div class="form-grid">
          <label>Minutes <input name="minutes" type="number" min="0" max="180" value="5" required></label>
          <label>Seconds <input name="seconds" type="number" min="0" max="59" value="0" required></label>
        </div>
        <div class="flow"><button class="btn primary" type="submit">Start timer</button>
          <button class="btn" type="button" data-timer="pause">Pause</button>
          <button class="btn" type="button" data-timer="resume">Resume</button>
          <button class="btn" type="button" data-timer="restart">Restart</button>
          <button class="btn quiet" type="button" data-timer="clear">Hide timer</button></div>
      </form>
    </section>
    <p class="feedback" role="status"></p>`;

  const toastForm = element<HTMLFormElement>(root, '#toast-form');
  const rulesForm = element<HTMLFormElement>(root, '#rule-form');
  const timerForm = element<HTMLFormElement>(root, '#timer-form');
  const clearToast = element<HTMLButtonElement>(root, '[data-clear-toast]');
  const clearRules = element<HTMLButtonElement>(root, '[data-clear-rules]');
  const feedback = element<HTMLElement>(root, '.feedback');
  const toastName = element<HTMLInputElement>(toastForm, '[name=name]');
  const toastLine = element<HTMLInputElement>(toastForm, '[name=line]');
  const title = element<HTMLInputElement>(rulesForm, '[name=title]');
  const lines = element<HTMLTextAreaElement>(rulesForm, '[name=lines]');
  const preset = element<HTMLSelectElement>(rulesForm, 'select');
  const rulesSource = element<HTMLAnchorElement>(rulesForm, '[data-rules-source]');
  function showRulesSource() {
    const illustration = ruleCards[preset.value]?.illustration;
    const url = illustration && ruleSources[illustration];
    rulesSource.hidden = !url;
    if (url) rulesSource.href = url;
  }
  let busy = false;
  let initial = true;
  let current: ScreenState = { rules: null, timer: null };
  let closed = false;
  let timerOffset = 0;

  function sync(state: ScreenState, ended: boolean, serverNow?: string) {
    if (serverNow) timerOffset = Date.parse(serverNow) - Date.now();
    current = state;
    closed = ended;
    if (initial && state.rules) {
      title.value = state.rules.title;
      lines.value = state.rules.lines.join('\n');
      preset.value = Object.keys(ruleCards).find(key => ruleCards[key].title === state.rules?.title
        && ruleCards[key].illustration === state.rules?.illustration) ?? '';
      showRulesSource();
    }
    if (initial && state.toast) {
      toastName.value = state.toast.name;
      toastLine.value = state.toast.line;
    }
    initial = false;
    const remaining = state.timer ? secondsLeft(state.timer, Date.now() + timerOffset) : 0;
    element(root, '[data-toast-state]').textContent = state.toast ? 'On TV' : 'Hidden';
    element(root, '[data-rules-state]').textContent = state.rules ? 'On TV' : 'Hidden';
    element(root, '[data-timer-state]').textContent = state.timer
      ? `${state.timer.label} · ${timerText(remaining)}${remaining && !state.timer.endsAt ? ' · paused' : ''}` : 'Hidden';
    clearToast.disabled = busy || closed || !state.toast;
    clearRules.disabled = busy || closed || !state.rules;
    for (const button of root.querySelectorAll<HTMLButtonElement>('button[type=submit]')) button.disabled = busy || closed;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-timer]')) {
      button.disabled = busy || closed || !state.timer || (button.dataset.timer === 'pause' && (!state.timer.endsAt || !remaining))
        || (button.dataset.timer === 'resume' && (!!state.timer.endsAt || !remaining));
    }
  }

  preset.addEventListener('change', () => {
    const card = ruleCards[preset.value];
    if (card) { title.value = card.title; lines.value = card.lines.join('\n'); }
    showRulesSource();
  });

  async function send(path: string, method: string, button: HTMLButtonElement, body?: unknown) {
    if (busy) return;
    busy = true;
    setBusy(button, true);
    sync(current, closed);
    try {
      current = await api<ScreenState>(endpoint + '/screen' + path, method, body);
      setFeedback(feedback, 'TV updated.');
      await refresh();
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally { busy = false; setBusy(button, false); sync(current, closed); }
  }

  toastForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = toastName.value.trim();
    if (!name) {
      setFeedback(feedback, 'Enter a name for the toast.', true);
      return;
    }
    void send('/toast', 'PUT', element(toastForm, 'button[type=submit]'), {
      toast: { name, line: toastLine.value.trim() },
    });
  });
  clearToast.addEventListener('click', () => void send('/toast', 'PUT', clearToast, { toast: null }));
  rulesForm.addEventListener('submit', event => {
    event.preventDefault();
    const rows = lines.value.split('\n').map(line => line.trim()).filter(Boolean);
    if (!rows.length || rows.length > 10 || rows.some(line => line.length > 220)) {
      setFeedback(feedback, 'Use 1–10 lines with up to 220 characters each.', true);
      return;
    }
    void send('/rules', 'PUT', element(rulesForm, 'button[type=submit]'), { card: { title: title.value, lines: rows, illustration: ruleCards[preset.value]?.illustration } });
  });
  clearRules.addEventListener('click', () => void send('/rules', 'PUT', clearRules, { card: null }));
  timerForm.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-duration]');
    if (!button) return;
    const seconds = Number(button.dataset.duration);
    element<HTMLInputElement>(timerForm, '[name=minutes]').value = String(Math.floor(seconds / 60));
    element<HTMLInputElement>(timerForm, '[name=seconds]').value = String(seconds % 60);
  });
  timerForm.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(timerForm);
    const seconds = Number(data.get('minutes')) * 60 + Number(data.get('seconds'));
    if (seconds < 5 || seconds > 10800) {
      setFeedback(feedback, 'Set a duration from five seconds to three hours.', true);
      return;
    }
    void send('/timer', 'PUT', element(timerForm, 'button[type=submit]'), { label: data.get('label'), seconds });
  });
  for (const button of timerForm.querySelectorAll<HTMLButtonElement>('[data-timer]')) {
    button.addEventListener('click', () => void send('/timer/' + button.dataset.timer, 'POST', button));
  }
  return sync;
}
