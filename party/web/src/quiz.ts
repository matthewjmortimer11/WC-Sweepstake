import { api, element, escape, message, setFeedback } from './common';
import { timerText } from './timer';
import type { PartyQuiz, QuizBank, Settings } from './types';

export type QuizLayout = Settings['quizLayout'];

const phaseLabel = {
  show: 'Question open',
  locked: 'Pens down',
  reveal: 'Answer revealed',
  ended: 'Final scores',
} as const;

const optionMark = (id: string) => id.toUpperCase();

function ordinal(n: number) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

export function quizHeading(quiz: PartyQuiz) {
  if (quiz.phase === 'ended') return quiz.practice ? 'Practice complete' : 'Quiz complete';
  const round = quiz.practice ? 'Practice' : quiz.round != null ? `Round ${quiz.round}` : 'Quiz';
  return `${round} · Q${quiz.index + 1} of ${quiz.total}`;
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
  return `<p class="kicker">${quiz.practice ? 'Practice quiz' : 'Christmas quiz'}</p>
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
      ? `<span data-quiz-answered>${answeredLabel(quiz)}</span> · <span data-quiz-remaining>${remaining > 0 ? timerText(remaining) : 'Time’s up'}</span>${quiz.auto ? ' · Auto' : ''}${canScan ? ' · Scan to play' : ' · Answer on your phone'}`
      : quiz.phase === 'locked' ? `<span data-quiz-answered>${quiz.answered} answers locked</span>`
        : [
          quiz.shoutWinner ? `Shout winner · ${escape(quiz.shoutWinner)}` : '',
          quiz.payoff ? escape(quiz.payoff) : (!quiz.shoutWinner ? 'And the answer is…' : ''),
        ].filter(Boolean).join(' · ')}</p>`;
}

function answeredLabel(quiz: PartyQuiz) {
  if (quiz.expected && quiz.expected > 0) return `${quiz.answered} of ${quiz.expected} answered`;
  return `${quiz.answered} answered`;
}

function primaryAction(quiz: PartyQuiz): { action: string; label: string } {
  if (quiz.phase === 'show') return { action: 'lock', label: 'Lock answers' };
  if (quiz.phase === 'locked') return { action: 'reveal', label: 'Reveal answer' };
  if (quiz.phase === 'reveal') {
    return {
      action: 'next',
      label: quiz.index + 1 >= quiz.total ? 'Show scores' : 'Next question',
    };
  }
  return { action: 'dismiss', label: 'Clear from TV' };
}

function hostOptionsMarkup(quiz: PartyQuiz) {
  const question = quiz.question;
  if (!question) return '';
  return `<ul class="quiz-host-options">${question.options.map(option => {
    const won = quiz.correct === option.id;
    const miss = quiz.phase === 'reveal' && quiz.correct && !won;
    const count = quiz.counts?.[option.id];
    return `<li class="quiz-${option.id}${won ? ' quiz-correct' : ''}${miss ? ' quiz-miss' : ''}">
      <span class="quiz-mark">${optionMark(option.id)}</span>
      <span>${escape(option.text)}</span>
      ${count != null ? `<strong>${count}</strong>` : ''}
    </li>`;
  }).join('')}</ul>`;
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
    <p class="small quiz-guest-timer" data-quiz-timer hidden></p>
    <p class="quiz-guest-question" data-quiz-question></p>
    <div data-quiz-choices class="guest-quiz-options"></div>
    <p class="small" data-quiz-selection></p>
    <p class="small quiz-guest-payoff" data-quiz-payoff hidden></p>
    <p class="feedback" data-quiz-status role="status"></p>`;
  const choices = element<HTMLElement>(root, '[data-quiz-choices]');
  const status = element<HTMLElement>(root, '[data-quiz-status]');
  const timerLine = element<HTMLElement>(root, '[data-quiz-timer]');
  const payoffLine = element<HTMLElement>(root, '[data-quiz-payoff]');
  let current: PartyQuiz | null = null;
  let renderKey = '';
  let busy = false;
  let timerOffset = 0;
  let clockTimer = 0;

  function remainingSeconds(quiz: PartyQuiz) {
    if (!quiz.questionEndsAt) return 0;
    return Math.max(0, Math.ceil((Date.parse(quiz.questionEndsAt) - (Date.now() + timerOffset)) / 1000));
  }

  function paintTimer(quiz: PartyQuiz) {
    if (quiz.phase !== 'show' || !quiz.questionEndsAt) {
      timerLine.hidden = true;
      timerLine.textContent = '';
      return;
    }
    const left = remainingSeconds(quiz);
    timerLine.hidden = false;
    timerLine.textContent = left > 0 ? `${timerText(left)} left` : 'Pens down — waiting for host';
  }

  function tickClock() {
    window.clearInterval(clockTimer);
    if (!current || current.phase !== 'show' || !current.questionEndsAt) return;
    clockTimer = window.setInterval(() => {
      if (!current || current.phase !== 'show') {
        window.clearInterval(clockTimer);
        return;
      }
      paintTimer(current);
      if (remainingSeconds(current) <= 0) {
        for (const button of choices.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
          button.disabled = true;
        }
        const selection = element(root, '[data-quiz-selection]');
        if (!current.choice) selection.textContent = 'Pens down — waiting for host';
      }
    }, 1000);
  }

  function show(quiz: PartyQuiz | null, serverNow?: string) {
    if (serverNow) timerOffset = Date.parse(serverNow) - Date.now();
    if (quiz?.id !== current?.id || quiz?.index !== current?.index) setFeedback(status, '');
    current = quiz;
    root.hidden = !quiz;
    if (!quiz) {
      window.clearInterval(clockTimer);
      return;
    }
    const key = JSON.stringify([quiz.id, quiz.phase, quiz.index, quiz.choice, quiz.result, quiz.correct, quiz.payoff, quiz.leaderboard, quiz.you]);
    element(root, '[data-quiz-heading]').textContent = quizHeading(quiz);
    element(root, '[data-quiz-state]').textContent = phaseLabel[quiz.phase];
    root.classList.toggle('quiz-panel', true);
    paintTimer(quiz);
    tickClock();
    if (renderKey !== key) {
      renderKey = key;
      if (quiz.phase === 'ended') {
        element(root, '[data-quiz-question]').textContent = '';
        payoffLine.hidden = true;
        const board = quiz.leaderboard ?? [];
        const you = quiz.you;
        choices.className = '';
        choices.innerHTML = [
          you ? `<p class="quiz-guest-you">You · ${you.points} pt${you.points === 1 ? '' : 's'} · ${ordinal(you.rank)}</p>` : '',
          board.length
            ? `<ol class="quiz-leaderboard">${board.map(entry =>
              `<li><span>${escape(entry.name)}</span><strong>${entry.points}</strong></li>`).join('')}</ol>`
            : '<p class="muted">No phone scores this round.</p>',
        ].join('');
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
        if (quiz.phase === 'reveal' && quiz.payoff) {
          payoffLine.hidden = false;
          payoffLine.textContent = quiz.payoff;
        } else {
          payoffLine.hidden = true;
          payoffLine.textContent = '';
        }
      }
    }
    const own = quiz.question?.options.find(option => option.id === quiz.choice);
    const timedOut = quiz.phase === 'show' && quiz.questionEndsAt && remainingSeconds(quiz) <= 0;
    element(root, '[data-quiz-selection]').textContent = quiz.phase === 'ended' ? ''
      : quiz.result === 'correct' ? 'You got it.'
        : quiz.result === 'wrong' ? (own ? `You picked ${optionMark(own.id)}. Nice try.` : 'Nice try.')
          : own ? `Your answer · ${optionMark(own.id)}`
            : quiz.phase === 'show'
              ? (timedOut ? 'Pens down — waiting for host' : 'Tap a colour. You can change until answers close.')
              : 'No answer from this phone.';
    for (const button of choices.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
      button.disabled = busy || quiz.phase !== 'show' || Boolean(timedOut);
      button.setAttribute('aria-pressed', String(button.dataset.choice === quiz.choice));
      button.classList.toggle('is-picked', button.dataset.choice === quiz.choice);
    }
  }

  choices.addEventListener('click', async event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-choice]');
    const quiz = current;
    const choice = button?.dataset.choice;
    if (!quiz || quiz.phase !== 'show' || !choice || busy || choice === quiz.choice) return;
    if (quiz.questionEndsAt && remainingSeconds(quiz) <= 0) return;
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

export function hostQuiz(
  root: HTMLElement,
  endpoint: string,
  refresh: () => Promise<void>,
  dock?: HTMLElement,
  layoutControls?: {
    get: () => QuizLayout;
    set: (layout: QuizLayout) => Promise<void>;
  },
) {
  root.classList.add('quiz-host');
  root.innerHTML = `
    <div class="split"><h3>Christmas quiz</h3><span class="pill" data-host-quiz-state>Hidden</span></div>
    <p class="small" data-quiz-idle-copy>Each start pulls the next unused round of 10. Practice is three throwaway questions that never mark the bank.</p>
    <p class="small" data-quiz-bank-copy></p>
    <div class="flow quiz-layout-picks" role="group" aria-label="Quiz layout on TV" data-quiz-layout-picks>
      <button class="btn" type="button" data-quiz-layout="centre" aria-pressed="false">Centre · big</button>
      <button class="btn" type="button" data-quiz-layout="feature" aria-pressed="false">Side</button>
    </div>
    <div class="flow" data-quiz-start>
      <button class="btn primary" type="button" data-quiz-action="start">Start round</button>
      <button class="btn" type="button" data-quiz-action="start-auto">Start auto round</button>
      <button class="btn quiet" type="button" data-quiz-action="start-practice">Practice · 3 Qs</button>
      <button class="btn quiet" type="button" data-quiz-action="reset-used">Reset used rounds</button>
    </div>
    <div class="stack" data-quiz-management hidden></div>
    <p class="feedback" data-host-quiz-feedback role="status"></p>`;
  const layoutPicks = element<HTMLElement>(root, '[data-quiz-layout-picks]');
  if (dock) {
    dock.classList.add('quiz-dock');
    dock.hidden = true;
    dock.innerHTML = `
      <div class="quiz-dock-copy">
        <strong data-dock-heading>Christmas quiz</strong>
        <span data-dock-meta></span>
      </div>
      <button class="btn primary" type="button" data-quiz-action="lock" disabled>Lock answers</button>`;
  }
  const start = element<HTMLElement>(root, '[data-quiz-start]');
  const idleCopy = element<HTMLElement>(root, '[data-quiz-idle-copy]');
  const bankCopy = element<HTMLElement>(root, '[data-quiz-bank-copy]');
  const management = element<HTMLElement>(root, '[data-quiz-management]');
  const feedback = element<HTMLElement>(root, '[data-host-quiz-feedback]');
  const dockAction = dock?.querySelector<HTMLButtonElement>('[data-quiz-action]');
  const dockHeading = dock?.querySelector<HTMLElement>('[data-dock-heading]');
  const dockMeta = dock?.querySelector<HTMLElement>('[data-dock-meta]');
  let current: PartyQuiz | null = null;
  let bank: QuizBank | null = null;
  let closed = false;
  let busy = false;
  let renderKey = '';
  let timerOffset = 0;
  let clockTimer = 0;

  function paintBank(next: QuizBank | null | undefined) {
    if (next) bank = next;
    if (!bank) {
      bankCopy.textContent = '';
      return;
    }
    bankCopy.textContent = bank.roundsLeft
      ? `${bank.roundsLeft} of ${bank.roundsTotal} rounds left · next is round ${bank.nextRound}`
      : `All ${bank.roundsTotal} rounds played · next start reshuffles from round 1`;
  }

  function remainingSeconds(quiz: PartyQuiz) {
    if (!quiz.questionEndsAt) return 0;
    return Math.max(0, Math.ceil((Date.parse(quiz.questionEndsAt) - (Date.now() + timerOffset)) / 1000));
  }

  function statusLine(quiz: PartyQuiz) {
    if (quiz.phase === 'ended') return quiz.practice ? 'Practice scores' : 'Final scores';
    const bits = [quizHeading(quiz), answeredLabel(quiz)];
    if (quiz.practice) bits.push('practice');
    if (quiz.auto) bits.push('auto');
    if (quiz.phase === 'show') {
      const left = remainingSeconds(quiz);
      bits.push(left > 0 ? timerText(left) : 'Time’s up');
    } else if (quiz.phase === 'locked') bits.push('pens down');
    else if (quiz.phase === 'reveal' && quiz.auto) bits.push('next shortly');
    else if (quiz.shoutWinner) bits.push(`shout · ${quiz.shoutWinner}`);
    return bits.join(' · ');
  }

  function paintDock(quiz: PartyQuiz | null) {
    if (!dock || !dockAction || !dockHeading || !dockMeta) return;
    dock.hidden = !quiz || closed;
    if (!quiz || closed) return;
    const primary = primaryAction(quiz);
    dockHeading.textContent = quiz.phase === 'ended' ? 'Quiz complete' : quizHeading(quiz);
    dockMeta.textContent = quiz.phase === 'ended'
      ? ((quiz.leaderboard?.[0] && `${quiz.leaderboard[0].name} leads`) || 'No phone scores')
      : `${answeredLabel(quiz)}${quiz.auto ? ' · Auto' : ''}${quiz.phase === 'show' ? ` · ${remainingSeconds(quiz) > 0 ? timerText(remainingSeconds(quiz)) : 'Time’s up'}` : quiz.phase === 'reveal' && quiz.auto ? ' · Next shortly' : ''}`;
    dockAction.dataset.quizAction = primary.action;
    dockAction.textContent = primary.label;
    dockAction.disabled = busy || closed;
  }

  function tickClock() {
    window.clearInterval(clockTimer);
    const liveClock = current && (
      (current.phase === 'show' && current.questionEndsAt)
      || (current.auto && current.phase === 'reveal')
    );
    if (!liveClock) return;
    clockTimer = window.setInterval(() => {
      if (!current || (current.phase !== 'show' && !(current.auto && current.phase === 'reveal'))) {
        window.clearInterval(clockTimer);
        return;
      }
      paintDock(current);
      const live = management.querySelector('[data-quiz-live]');
      if (live) live.textContent = statusLine(current);
    }, 1000);
  }

  function paintLayoutPicks() {
    const layout = layoutControls?.get() ?? 'centre';
    layoutPicks.hidden = !layoutControls || closed;
    for (const button of layoutPicks.querySelectorAll<HTMLButtonElement>('[data-quiz-layout]')) {
      button.setAttribute('aria-pressed', String(button.dataset.quizLayout === layout));
      button.disabled = busy || closed || !layoutControls;
    }
  }

  function show(quiz: PartyQuiz | null, ended: boolean, serverNow?: string, nextBank?: QuizBank | null) {
    if (serverNow) timerOffset = Date.parse(serverNow) - Date.now();
    current = quiz;
    closed = ended;
    if (quiz?.bank) paintBank(quiz.bank);
    else if (nextBank) paintBank(nextBank);
    else paintBank(bank);
    start.hidden = !!quiz || ended;
    idleCopy.hidden = !!quiz || ended;
    bankCopy.hidden = !!quiz || ended;
    management.hidden = !quiz || ended;
    start.inert = busy;
    management.inert = busy;
    root.classList.toggle('quiz-host-live', Boolean(quiz) && !ended);
    root.classList.toggle('quiz-host', true);
    element(root, '[data-host-quiz-state]').textContent = ended ? 'Party ended'
      : quiz ? (quiz.practice ? `Practice · ${phaseLabel[quiz.phase]}` : phaseLabel[quiz.phase]) : 'Hidden';
    paintLayoutPicks();
    paintDock(quiz);
    tickClock();
    if (!quiz || ended) return;
    const key = JSON.stringify([quiz.id, quiz.phase, quiz.index, quiz.auto, quiz.practice, quiz.round, quiz.correct, quiz.counts, quiz.leaderboard, quiz.shoutWinner, quiz.payoff]);
    if (renderKey !== key) {
      const shoutValue = management.querySelector<HTMLInputElement>('[name=shout]')?.value ?? quiz.shoutWinner ?? '';
      renderKey = key;
      const primary = primaryAction(quiz);
      const question = quiz.question;
      management.innerHTML = quiz.phase === 'ended'
        ? `<h4>${quiz.practice ? 'Practice scores' : 'Final scores'}</h4>
           ${(quiz.leaderboard ?? []).length
             ? `<ol class="quiz-leaderboard">${(quiz.leaderboard ?? []).map(entry =>
               `<li><span>${escape(entry.name)}</span><strong>${entry.points}</strong></li>`).join('')}</ol>`
             : '<p class="small">No phone scores.</p>'}
           ${quiz.practice ? '<p class="small">Practice does not mark questions as used.</p>' : ''}
           <button class="btn primary quiz-host-primary" data-quiz-action="dismiss">Clear from TV</button>`
        : `<p class="quiz-host-live-line" data-quiz-live>${escape(statusLine(quiz))}</p>
           ${question ? `<p class="quiz-host-question">${escape(question.text)}</p>${hostOptionsMarkup(quiz)}` : ''}
           ${quiz.phase === 'reveal' && quiz.payoff ? `<p class="small">${escape(quiz.payoff)}</p>` : ''}
           ${quiz.phase === 'reveal' && !quiz.auto ? `
             <label class="quiz-host-shout">Shout winner
               <input name="shout" maxlength="30" placeholder="Optional name" value="${escape(shoutValue)}">
             </label>` : ''}
           <button class="btn primary quiz-host-primary" data-quiz-action="${primary.action}">${escape(primary.label)}</button>
           <div class="flow quiz-host-secondary">
             ${quiz.auto
               ? '<button class="btn quiet" data-quiz-action="stop-auto">Stop auto</button>'
               : '<button class="btn quiet" data-quiz-action="start-auto-live">Turn on auto</button>'}
             ${quiz.phase === 'show' ? '<button class="btn quiet" data-quiz-action="reveal">Reveal now</button>' : ''}
             ${quiz.phase === 'show' || quiz.phase === 'locked'
               ? '<button class="btn quiet" data-quiz-action="next">Skip · no points</button>' : ''}
             <button class="btn quiet" data-quiz-action="end">End quiz</button>
           </div>`;
    } else {
      const live = management.querySelector('[data-quiz-live]');
      if (live) live.textContent = statusLine(quiz);
    }
  }

  async function run(path: string, method: string, body: unknown, success: string, dismiss = false) {
    if (busy || closed) return;
    busy = true;
    show(current, closed);
    setFeedback(feedback, '');
    try {
      const quiz = await api<PartyQuiz | { dismissed: true; bank?: QuizBank }>(endpoint + '/quiz' + path, method, body);
      if ('dismissed' in quiz && quiz.dismissed) {
        if (quiz.bank) paintBank(quiz.bank);
        show(null, closed);
      } else if (!dismiss) {
        show(quiz as PartyQuiz, closed);
      } else {
        show(null, closed);
      }
      setFeedback(feedback, success);
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      busy = false;
      show(current, closed);
      await refresh();
    }
  }

  async function advance() {
    if (!current || busy || closed) return;
    if (current.phase === 'reveal') {
      const shout = management.querySelector<HTMLInputElement>('[name=shout]')?.value.trim()
        ?? '';
      if (shout && shout !== (current.shoutWinner ?? '')) {
        busy = true;
        show(current, closed);
        try {
          await api(endpoint + '/quiz/' + current.id + '/reveal', 'POST', { shoutWinner: shout });
        } catch (error) {
          busy = false;
          setFeedback(feedback, message(error), true);
          show(current, closed);
          return;
        }
        busy = false;
      }
    }
    void run('/' + current.id + '/next', 'POST', undefined,
      current.index + 1 >= current.total ? 'Final scores.' : 'Next question.');
  }

  function handleAction(action: string | undefined) {
    if (!action) return;
    switch (action) {
      case 'start':
        void run('', 'POST', undefined, 'Round started on TV.');
        break;
      case 'start-auto':
        void run('?auto=true', 'POST', undefined, 'Auto round started — it’ll move on when everyone’s answered.');
        break;
      case 'start-practice':
        void run('?practice=true', 'POST', undefined, 'Practice quiz on TV — won’t mark the bank.');
        break;
      case 'reset-used':
        void (async () => {
          if (busy || closed || current) return;
          if (!confirm('Reset all used rounds? Every round will be available again.')) return;
          busy = true;
          show(current, closed);
          try {
            const result = await api<{ bank: QuizBank }>(endpoint + '/quiz/reset-used', 'POST');
            paintBank(result.bank);
            setFeedback(feedback, 'Question bank reset — all rounds available again.');
          } catch (error) { setFeedback(feedback, message(error), true); }
          finally {
            busy = false;
            show(current, closed);
            await refresh();
          }
        })();
        break;
      case 'start-auto-live':
        if (current) void run('/' + current.id + '/auto', 'POST', { auto: true }, 'Auto mode on.');
        break;
      case 'stop-auto':
        if (current) void run('/' + current.id + '/auto', 'POST', { auto: false }, 'Auto mode off — you drive from here.');
        break;
      case 'lock':
        if (current) void run('/' + current.id + '/lock', 'POST', undefined, 'Answers locked.');
        break;
      case 'reveal': {
        if (!current) break;
        const shout = management.querySelector<HTMLInputElement>('[name=shout]')?.value.trim();
        void run(
          '/' + current.id + '/reveal', 'POST',
          shout ? { shoutWinner: shout } : {},
          'Answer revealed.',
        );
        break;
      }
      case 'next':
        if (current?.phase === 'reveal') void advance();
        else if (current) void run('/' + current.id + '/next', 'POST', undefined, 'Skipped.');
        break;
      case 'end':
        if (!current) break;
        if (!confirm('End this round now? Scores stay. Only questions already revealed are marked used.')) break;
        void run('/' + current.id + '/end', 'POST', undefined, 'Quiz ended.');
        break;
      case 'dismiss':
        if (current) void run('/' + current.id + '/dismiss', 'POST', undefined, 'Quiz cleared.', true);
        break;
    }
  }

  root.addEventListener('click', event => {
    const layoutButton = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-quiz-layout]');
    if (layoutButton && root.contains(layoutButton) && layoutControls) {
      const next = layoutButton.dataset.quizLayout as QuizLayout | undefined;
      if (!next || next === layoutControls.get() || busy || closed) return;
      busy = true;
      paintLayoutPicks();
      void layoutControls.set(next)
        .then(() => setFeedback(feedback, next === 'centre' ? 'Quiz centred on the TV.' : 'Quiz on the side of the TV.'))
        .catch(error => setFeedback(feedback, message(error), true))
        .finally(() => { busy = false; paintLayoutPicks(); });
      return;
    }
    const action = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-quiz-action]');
    if (!action || !root.contains(action)) return;
    handleAction(action.dataset.quizAction);
  });
  dock?.addEventListener('click', event => {
    const action = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-quiz-action]');
    if (!action) return;
    handleAction(action.dataset.quizAction);
  });

  return show;
}
