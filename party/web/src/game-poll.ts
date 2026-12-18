import { api, element, escape, message, setFeedback } from './common';
import { ruleCards } from './rules-cards';
import type { GamePoll } from './types';

const gameNames = {
  poker: 'Poker',
  coup: 'Coup',
  mafia: 'Mafia / Werewolf',
  deduction: 'Secret Hitler',
  shithead: 'Shithead',
  switch: 'Switch',
  rummy: 'Rummy',
};
const voteCount = (count: number) => count === 1 ? '1 vote' : count + ' votes';
const winnerFor = (poll: GamePoll) => poll.options.find(game => game.id === poll.winner);

export function pollHeading(poll: GamePoll) {
  return poll.status === 'confirmed' ? 'Next up' : poll.status === 'closed' ? 'The votes are in' : 'Pick the next game';
}

export function pollList(poll: GamePoll) {
  return `<ul class="poll-results">${poll.options.map(game => `<li${game.id === poll.winner ? ' class="poll-winner"' : ''}>
      <span>${escape(game.name)}</span>${game.votes !== null ? `<strong>${voteCount(game.votes)}</strong>` : ''}
    </li>`).join('')}</ul>`;
}

export function displayPollMarkup(poll: GamePoll, canScan: boolean) {
  const winner = winnerFor(poll);
  return `<p class="kicker">At the table</p>
    <h2 id="tv-poll-title">${pollHeading(poll)}</h2>
    ${winner ? `<strong class="tv-winning-game">${escape(winner.name)}</strong>` : pollList(poll)}
    <p class="tv-poll-count">${voteCount(poll.total)}${poll.status === 'open' ? (canScan ? ' · Scan to vote' : ' · Vote on your phone') : ''}</p>`;
}

export function guestGamePoll(root: HTMLElement, endpoint: string, refresh: () => Promise<void>) {
  root.innerHTML = `
    <div class="split"><h3 data-poll-heading></h3><span class="pill" data-poll-total></span></div>
    <div data-poll-choices></div>
    <p class="small" data-vote-selection></p>
    <p class="feedback" data-vote-status role="status"></p>`;
  const choices = element<HTMLElement>(root, '[data-poll-choices]');
  const status = element<HTMLElement>(root, '[data-vote-status]');
  let current: GamePoll | null = null;
  let renderKey = '';
  let busy = false;

  function show(poll: GamePoll | null) {
    if (poll?.id !== current?.id) setFeedback(status, '');
    current = poll;
    root.hidden = !poll;
    if (!poll) return;
    const key = JSON.stringify([poll.id, poll.status, poll.winner, poll.options]);
    if (renderKey !== key) {
      renderKey = key;
      element(root, '[data-poll-heading]').textContent = pollHeading(poll);
      const winner = winnerFor(poll);
      choices.innerHTML = poll.status === 'open'
        ? `<div class="stack guest-game-choices">${poll.options.map(game =>
          `<button class="btn" type="button" data-vote="${escape(game.id)}" aria-pressed="false">
            <span>${escape(game.name)}</span><span class="vote-mark" aria-hidden="true">✓</span></button>`).join('')}</div>`
        : `${winner ? `<p class="winner-name">${escape(winner.name)}</p>` : ''}${pollList(poll)}`;
      if (poll.status !== 'open') setFeedback(status, '');
    }
    element(root, '[data-poll-total]').textContent = voteCount(poll.total);
    const own = poll.options.find(game => game.id === poll.choice);
    element(root, '[data-vote-selection]').textContent = own ? 'Your vote · ' + own.name
      : poll.status === 'open' ? 'Tap a game to vote. You can change your choice until voting closes.' : '';
    for (const button of choices.querySelectorAll<HTMLButtonElement>('[data-vote]')) {
      button.disabled = busy;
      button.setAttribute('aria-pressed', String(button.dataset.vote === poll.choice));
    }
  }

  choices.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-vote]');
    const poll = current;
    const game = button?.dataset.vote;
    if (!poll || poll.status !== 'open' || !game || busy || game === poll.choice) return;
    busy = true;
    show(poll);
    setFeedback(status, 'Saving vote…');
    try {
      const result = await api<GamePoll>(endpoint + '/game-poll/' + poll.id + '/vote', 'PUT', { game });
      if (current?.id === poll.id && current.status === 'open') {
        show(result);
        setFeedback(status, 'Vote saved.');
      }
    } catch (error) { setFeedback(status, message(error), true); }
    finally {
      busy = false;
      show(current);
      await refresh();
    }
  });
  return show;
}

export function hostGamePoll(root: HTMLElement, endpoint: string, refresh: () => Promise<void>) {
  root.innerHTML = `
    <div class="split"><h3>Pick the next game</h3><span class="pill" data-host-poll-state>Hidden</span></div>
    <form class="stack" data-poll-form>
      <fieldset class="stack">
        <legend>Choose two or three games</legend>
        <div class="form-grid poll-game-checks">${Object.entries(gameNames).map(([id, name]) =>
          `<label class="check"><input name="game" value="${id}" type="checkbox">${escape(name)}</label>`).join('')}</div>
        <label>Another game <input name="custom" maxlength="80" placeholder="Optional"></label>
      </fieldset>
      <div class="flow"><button class="btn primary" type="submit">Open vote</button></div>
    </form>
    <div class="stack" data-poll-management hidden></div>
    <p class="feedback" data-host-poll-feedback role="status"></p>`;
  const form = element<HTMLFormElement>(root, '[data-poll-form]');
  const management = element<HTMLElement>(root, '[data-poll-management]');
  const feedback = element<HTMLElement>(root, '[data-host-poll-feedback]');
  let current: GamePoll | null = null;
  let closed = false;
  let busy = false;
  let renderKey = '';

  function show(poll: GamePoll | null, ended: boolean) {
    current = poll;
    closed = ended;
    form.hidden = !!poll || ended;
    management.hidden = !poll || ended;
    form.inert = busy;
    management.inert = busy;
    element(root, '[data-host-poll-state]').textContent = ended ? 'Party ended' : poll?.status === 'open' ? 'Voting open'
      : poll?.status === 'closed' ? 'Voting closed' : poll ? 'Game chosen' : 'Hidden';
    if (!poll || ended) return;
    const key = JSON.stringify([poll.id, poll.status, poll.winner, poll.options]);
    if (renderKey !== key) {
      renderKey = key;
      const winner = winnerFor(poll);
      const high = Math.max(...poll.options.map(game => game.votes ?? 0));
      const leaders = poll.options.filter(game => game.votes === high);
      management.innerHTML = `
        <p class="small" data-host-poll-total></p>
        ${pollList(poll)}
        ${poll.status === 'open' ? '<div class="flow"><button class="btn primary" data-poll-action="close">Close vote</button></div>'
          : poll.status === 'closed' ? `
            <p>${!poll.total ? 'No votes came in. Pick a game.' : leaders.length > 1 ? 'It’s a tie. Pick the winner.' : 'Confirm the winner.'}</p>
            <div class="flow">${leaders.map(game => `<button class="btn primary" data-poll-action="winner" data-game="${escape(game.id)}">Confirm ${escape(game.name)}</button>`).join('')}</div>`
          : `<h4>Next up · ${escape(winner?.name)}</h4>
             ${winner?.hasRules ? '<div class="flow"><button class="btn primary" data-poll-action="rules">Show winning rules</button></div>'
               : '<p class="small">Use the Rules on TV form below for this game.</p>'}
             <div class="form-grid">
               <label>Round length <select data-round-length>
                 <option value="30">30 seconds</option><option value="60" selected>1 minute</option>
                 <option value="180">3 minutes</option><option value="300">5 minutes</option>
               </select></label>
               <div class="flow"><button class="btn" data-poll-action="round">Start game timer</button></div>
             </div>`}
        ${poll.status !== 'open' ? '<div class="flow"><button class="btn quiet" data-poll-action="dismiss">Dismiss vote</button></div>' : ''}`;
    }
    element(management, '[data-host-poll-total]').textContent = voteCount(poll.total);
  }

  async function run(path: string, method: string, body: unknown, success: string, dismiss = false) {
    if (busy || closed) return;
    busy = true;
    show(current, closed);
    setFeedback(feedback, '');
    try {
      const poll = await api<GamePoll>(endpoint + '/game-poll' + path, method, body);
      show(dismiss ? null : poll, closed);
      if (dismiss) form.reset();
      setFeedback(feedback, success);
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      busy = false;
      show(current, closed);
      await refresh();
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const selected = data.getAll('game') as (keyof typeof gameNames)[];
    const options: { id: string; name: string; rules: typeof ruleCards[string] | null }[] =
      selected.map(id => ({ id, name: gameNames[id], rules: ruleCards[id] }));
    const custom = String(data.get('custom') ?? '').trim();
    if (custom) options.push({ id: 'custom', name: custom, rules: null });
    if (options.length < 2 || options.length > 3 || new Set(options.map(game => game.name.toLowerCase())).size !== options.length) {
      setFeedback(feedback, 'Choose two or three different games.', true);
      return;
    }
    void run('', 'POST', { options }, 'Vote open.');
  });

  management.addEventListener('click', event => {
    const action = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-poll-action]');
    if (!action || !current) return;
    const path = '/' + current.id;
    switch (action.dataset.pollAction) {
      case 'close': void run(path + '/close', 'POST', undefined, 'Voting closed.'); break;
      case 'winner': void run(path + '/winner', 'PUT', { game: action.dataset.game }, 'Winner confirmed.'); break;
      case 'rules': void run(path + '/rules', 'POST', undefined, 'Winning rules are on TV.'); break;
      case 'round': {
        const seconds = Number(element<HTMLSelectElement>(management, '[data-round-length]').value);
        void run(path + '/round', 'POST', { seconds }, 'Game timer started.');
        break;
      }
      case 'dismiss': void run(path + '/dismiss', 'POST', undefined, 'Vote dismissed.', true); break;
    }
  });
  return show;
}
