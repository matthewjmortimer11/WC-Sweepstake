import { api, element, escape, message, setFeedback } from './common';
import { timerText } from './timer';
import type { PartyQuiz } from './types';

const phaseLabel = {
  show: 'Question open',
  locked: 'Pens down',
  reveal: 'Answer revealed',
  ended: 'Final scores',
} as const;

const optionMark = (id: string) => id.toUpperCase();

export function quizHeading(quiz: PartyQuiz) {
  if (quiz.phase === 'ended') return 'Quiz complete';
  return `Question ${quiz.index + 1} of ${quiz.total}`;
}

export function displayQuizMarkup(quiz: PartyQuiz, canScan: boolean, remaining: number) {
  if (quiz.phase === 'ended') {
    const board = quiz.leaderboard ?? [];
    return `<p class="kicker">Christmas quiz</p>
      <h2 id="tv-quiz-title">Top of the tree</h2>
      ${board.length
        ? `<ol class="quiz-leaderboard">${board.map(entry =>
          `<li><span>${escape(entry.name)}</span><strong>${entry.points}</strong></li>`).join('')}</ol>`
        : '<p class="tv-poll-count">No phone scores this round — well shouted, everyone.</p>'}`;
  }
  const question = quiz.question;
  if (!question) return '';
  const counts = quiz.counts;
  const correct = quiz.correct;
  return `<p class="kicker">Christmas quiz</p>
    <h2 id="tv-quiz-title">${escape(quizHeading(quiz))}</h2>
    <p class="quiz-question">${escape(question.text)}</p>
    <ul class="quiz-options">${question.options.map(option => {
      const selected = correct === option.id;
      const count = counts?.[option.id];
      const tone = `quiz-${option.id}`;
      return `<li class="${tone}${selected ? ' quiz-correct' : ''}${quiz.phase === 'reveal' && !selected ? ' quiz-miss' : ''}">
        <span class="quiz-mark">${optionMark(option.id)}</span>
        <span class="quiz-option-text">${escape(option.text)}</span>
        ${count != null ? `<strong>${count}</strong>` : ''}
      </li>`;
    }).join('')}</ul>
    <p class="tv-poll-count">${quiz.phase === 'show'
      ? `${quiz.answered} answered · <span data-quiz-remaining>${remaining > 0 ? timerText(remaining) : 'Time’s up'}</span>${canScan ? ' · Scan to play' : ' · Answer on your phone'}`
      : quiz.phase === 'locked' ? `${quiz.answered} answers locked`
        : quiz.shoutWinner ? `Shout winner · ${escape(quiz.shoutWinner)}`
          : (quiz.payoff ? escape(quiz.payoff) : 'And the answer is…')}</p>`;
}

export function guestQuiz(
  root: HTMLElement,
  endpoint: string,
  refresh: () => Promise<void>,
  guestName: () => string,
  askName: () => Promise<string>,
) {
  root.innerHTML = `
    <div class="split"><h3 data-quiz-heading></h3><span class="pill" data-quiz-state></span></div>
    <p class="quiz-guest-question" data-quiz-question></p>
    <div data-quiz-choices class="guest-quiz-options"></div>
    <p class="small" data-quiz-selection></p>
    <p class="feedback" data-quiz-status role="status"></p>`;
  const choices = element<HTMLElement>(root, '[data-quiz-choices]');
  const status = element<HTMLElement>(root, '[data-quiz-status]');
  let current: PartyQuiz | null = null;
  let renderKey = '';
  let busy = false;

  function show(quiz: PartyQuiz | null) {
    if (quiz?.id !== current?.id || quiz?.index !== current?.index) setFeedback(status, '');
    current = quiz;
    root.hidden = !quiz;
    if (!quiz) return;
    const key = JSON.stringify([quiz.id, quiz.phase, quiz.index, quiz.choice, quiz.result, quiz.correct, quiz.leaderboard]);
    element(root, '[data-quiz-heading]').textContent = quizHeading(quiz);
    element(root, '[data-quiz-state]').textContent = phaseLabel[quiz.phase];
    root.classList.toggle('quiz-panel', true);
    if (renderKey !== key) {
      renderKey = key;
      if (quiz.phase === 'ended') {
        element(root, '[data-quiz-question]').textContent = '';
        const board = quiz.leaderboard ?? [];
        choices.className = '';
        choices.innerHTML = board.length
          ? `<ol class="quiz-leaderboard">${board.map(entry =>
            `<li><span>${escape(entry.name)}</span><strong>${entry.points}</strong></li>`).join('')}</ol>`
          : '<p class="muted">No phone scores this round.</p>';
      } else if (quiz.question) {
        element(root, '[data-quiz-question]').textContent = quiz.question.text;
        choices.className = 'guest-quiz-options';
        choices.innerHTML = quiz.question.options.map(option => {
          const won = quiz.correct === option.id;
          const miss = quiz.phase === 'reveal' && quiz.correct && !won;
          const tone = `quiz-${option.id}`;
          if (quiz.phase === 'show') {
            return `<button class="quiz-choice ${tone}" type="button" data-choice="${escape(option.id)}" aria-pressed="false">
              <span class="quiz-mark">${optionMark(option.id)}</span>
              <span class="quiz-option-text">${escape(option.text)}</span>
              <span class="vote-mark" aria-hidden="true">✓</span></button>`;
          }
          return `<div class="quiz-choice ${tone}${won ? ' quiz-correct' : ''}${miss ? ' quiz-miss' : ''}">
            <span class="quiz-mark">${optionMark(option.id)}</span>
            <span class="quiz-option-text">${escape(option.text)}</span>
            ${quiz.counts?.[option.id] != null ? `<strong>${quiz.counts[option.id]}</strong>` : '<span></span>'}
          </div>`;
        }).join('');
      }
    }
    const own = quiz.question?.options.find(option => option.id === quiz.choice);
    element(root, '[data-quiz-selection]').textContent = quiz.phase === 'ended' ? ''
      : quiz.result === 'correct' ? 'You got it.'
        : quiz.result === 'wrong' ? (own ? `You picked ${optionMark(own.id)}. Nice try.` : 'Nice try.')
          : own ? `Your answer · ${optionMark(own.id)}`
            : quiz.phase === 'show' ? 'Tap a colour. You can change until the host locks.'
              : 'No answer from this phone.';
    for (const button of choices.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
      button.disabled = busy || quiz.phase !== 'show';
      button.setAttribute('aria-pressed', String(button.dataset.choice === quiz.choice));
      button.classList.toggle('is-picked', button.dataset.choice === quiz.choice);
    }
  }

  choices.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-choice]');
    const quiz = current;
    const choice = button?.dataset.choice;
    if (!quiz || quiz.phase !== 'show' || !choice || busy || choice === quiz.choice) return;
    busy = true;
    show(quiz);
    setFeedback(status, 'Saving answer…');
    try {
      let name = guestName().trim();
      if (!name) name = (await askName()).trim();
      if (!name) {
        setFeedback(status, 'Add a name so you can appear on the scoreboard.', true);
        return;
      }
      const result = await api<PartyQuiz>(endpoint + '/quiz/' + quiz.id + '/answer', 'PUT', { choice, name });
      if (current?.id === quiz.id && current.index === quiz.index && current.phase === 'show') {
        show(result);
        setFeedback(status, 'Answer saved.');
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

export function hostQuiz(root: HTMLElement, endpoint: string, refresh: () => Promise<void>) {
  root.innerHTML = `
    <div class="split"><h3>Christmas quiz</h3><span class="pill" data-host-quiz-state>Hidden</span></div>
    <p class="small">Show a question on the TV. Guests who scanned the QR can tap answers; everyone else can shout.</p>
    <div class="flow" data-quiz-start>
      <button class="btn primary" type="button" data-quiz-action="start">Start quiz</button>
    </div>
    <div class="stack" data-quiz-management hidden></div>
    <p class="feedback" data-host-quiz-feedback role="status"></p>`;
  const start = element<HTMLElement>(root, '[data-quiz-start]');
  const management = element<HTMLElement>(root, '[data-quiz-management]');
  const feedback = element<HTMLElement>(root, '[data-host-quiz-feedback]');
  let current: PartyQuiz | null = null;
  let closed = false;
  let busy = false;
  let renderKey = '';

  function show(quiz: PartyQuiz | null, ended: boolean) {
    current = quiz;
    closed = ended;
    start.hidden = !!quiz || ended;
    management.hidden = !quiz || ended;
    start.inert = busy;
    management.inert = busy;
    element(root, '[data-host-quiz-state]').textContent = ended ? 'Party ended'
      : quiz ? phaseLabel[quiz.phase] : 'Hidden';
    if (!quiz || ended) return;
    const key = JSON.stringify([quiz.id, quiz.phase, quiz.index, quiz.answered, quiz.correct, quiz.leaderboard, quiz.shoutWinner]);
    if (renderKey !== key) {
      renderKey = key;
      const question = quiz.question;
      management.innerHTML = quiz.phase === 'ended'
        ? `<h4>Final scores</h4>
           ${(quiz.leaderboard ?? []).length
             ? `<ol class="quiz-leaderboard">${(quiz.leaderboard ?? []).map(entry =>
               `<li><span>${escape(entry.name)}</span><strong>${entry.points}</strong></li>`).join('')}</ol>`
             : '<p class="small">No phone scores.</p>'}
           <div class="flow"><button class="btn quiet" data-quiz-action="dismiss">Clear from TV</button></div>`
        : `<p class="small">${escape(quizHeading(quiz))} · ${quiz.answered} answered</p>
           ${question ? `<p><strong>${escape(question.text)}</strong></p>
             <ul class="quiz-host-options">${question.options.map(option =>
               `<li${quiz.correct === option.id ? ' class="quiz-correct"' : ''}>${optionMark(option.id)}. ${escape(option.text)}</li>`).join('')}</ul>` : ''}
           ${quiz.phase === 'show' ? `<div class="flow">
               <button class="btn primary" data-quiz-action="lock">Lock answers</button>
               <button class="btn" data-quiz-action="reveal">Reveal now</button>
               <button class="btn quiet" data-quiz-action="next">Skip · no points</button>
               <button class="btn quiet" data-quiz-action="end">End quiz</button>
             </div>` : ''}
           ${quiz.phase === 'locked' ? `<div class="flow">
               <button class="btn primary" data-quiz-action="reveal">Reveal answer</button>
               <button class="btn quiet" data-quiz-action="next">Skip · no points</button>
               <button class="btn quiet" data-quiz-action="end">End quiz</button>
             </div>` : ''}
           ${quiz.phase === 'reveal' ? `
             <label>Shout winner <input name="shout" maxlength="30" placeholder="Optional name" value="${escape(quiz.shoutWinner ?? '')}"></label>
             <div class="flow">
               <button class="btn" data-quiz-action="shout">Update shout winner</button>
               <button class="btn primary" data-quiz-action="next">${quiz.index + 1 >= quiz.total ? 'Show scores' : 'Next question'}</button>
               <button class="btn quiet" data-quiz-action="end">End quiz</button>
             </div>` : ''}`;
    }
  }

  async function run(path: string, method: string, body: unknown, success: string, dismiss = false) {
    if (busy || closed) return;
    busy = true;
    show(current, closed);
    setFeedback(feedback, '');
    try {
      const quiz = await api<PartyQuiz | { dismissed: true }>(endpoint + '/quiz' + path, method, body);
      show(dismiss || ('dismissed' in quiz && quiz.dismissed) ? null : quiz as PartyQuiz, closed);
      setFeedback(feedback, success);
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      busy = false;
      show(current, closed);
      await refresh();
    }
  }

  root.addEventListener('click', event => {
    const action = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-quiz-action]');
    if (!action) return;
    switch (action.dataset.quizAction) {
      case 'start':
        void run('', 'POST', undefined, 'Quiz started on TV.');
        break;
      case 'lock':
        if (current) void run('/' + current.id + '/lock', 'POST', undefined, 'Answers locked.');
        break;
      case 'reveal':
      case 'shout': {
        if (!current) break;
        const shout = management.querySelector<HTMLInputElement>('[name=shout]')?.value.trim();
        void run(
          '/' + current.id + '/reveal', 'POST',
          shout ? { shoutWinner: shout } : {},
          action.dataset.quizAction === 'shout' ? 'Shout winner updated.' : 'Answer revealed.',
        );
        break;
      }
      case 'next':
        if (current) void run('/' + current.id + '/next', 'POST', undefined, 'Next question.');
        break;
      case 'end':
        if (current) void run('/' + current.id + '/end', 'POST', undefined, 'Quiz ended.');
        break;
      case 'dismiss':
        if (current) void run('/' + current.id + '/dismiss', 'POST', undefined, 'Quiz cleared.', true);
        break;
    }
  });
  return show;
}
