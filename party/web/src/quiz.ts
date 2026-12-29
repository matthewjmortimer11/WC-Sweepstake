import { familyExample, parseFamilyQuiz } from './family-quiz';
import { api, element, escape, message, setFeedback, useStorage } from './common';
import { timerText } from './timer';
import type { PartyQuiz, QuizBank, Settings } from './types';

export type QuizLayout = Settings['quizLayout'];

const QUESTION_SECONDS = 30;

const beatLabel = {
  show: 'Answer now',
  locked: 'Pens down',
  reveal: 'The answer',
  ended: 'The board',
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
  if (quiz.phase === 'ended') return quiz.practice ? 'Practice complete' : 'Top of the tree';
  const round = quiz.practice ? 'Practice' : quiz.round != null ? `Round ${quiz.round}` : 'Quiz';
  return `${round} · ${quiz.index + 1} of ${quiz.total}`;
}

function answeredLabel(quiz: PartyQuiz) {
  if (quiz.expected && quiz.expected > 0) return `${quiz.answered} of ${quiz.expected} in`;
  return `${quiz.answered} in`;
}

function remainingSeconds(quiz: PartyQuiz, timerOffset: number) {
  if (!quiz.questionEndsAt) return 0;
  return Math.max(0, Math.ceil((Date.parse(quiz.questionEndsAt) - (Date.now() + timerOffset)) / 1000));
}

function timerFill(quiz: PartyQuiz, timerOffset: number) {
  if (!quiz.questionEndsAt || quiz.phase !== 'show') return 0;
  const left = remainingSeconds(quiz, timerOffset);
  return Math.max(0, Math.min(100, (left / QUESTION_SECONDS) * 100));
}

function pulseBeat(node: HTMLElement) {
  node.classList.remove('quiz-beat-in');
  void node.offsetWidth;
  node.classList.add('quiz-beat-in');
}

function buzz(pattern: number | number[] = 12) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore unsupported haptics */
  }
}

function leaderboardMarkup(board: { name: string; points: number }[]) {
  return `<ol class="quiz-leaderboard">${board.map((entry, index) =>
    `<li class="${index === 0 ? 'is-champion' : ''}"><span>${escape(entry.name)}</span><strong>${entry.points}</strong></li>`
  ).join('')}</ol>`;
}

function progressMarkup(quiz: PartyQuiz) {
  if (quiz.phase === 'ended' || quiz.total <= 1) return '';
  return `<div class="quiz-progress" aria-hidden="true">${Array.from({ length: quiz.total }, (_, index) => {
    const state = index < quiz.index ? 'is-done' : index === quiz.index ? 'is-now' : '';
    return `<span class="${state}"></span>`;
  }).join('')}</div>`;
}

/** TV type scale — tuned for Christmas pack lengths, not only pasted family quizzes. */
export function quizTvSizeClass(question: { text: string; options: { text: string }[] }) {
  const questionLen = question.text.length;
  const optionLen = question.options.reduce((sum, option) => sum + option.text.length, 0);
  const total = questionLen + optionLen;
  const longestOption = Math.max(...question.options.map(option => option.text.length));
  if (total > 135 || questionLen > 92 || longestOption > 28) return ' quiz-xlong';
  if (total > 105 || questionLen > 72 || longestOption > 22) return ' quiz-long';
  return '';
}

function quizKicker(quiz: PartyQuiz): string {
  if (quiz.practice) return 'Practice';
  if (quiz.family) return 'Family quiz';
  return quiz.packKicker || 'Christmas quiz';
}

export function displayQuizMarkup(quiz: PartyQuiz, canScan: boolean, remaining: number, fill = 0) {
  if (quiz.phase === 'ended') {
    const board = quiz.leaderboard ?? [];
    const title = quiz.stoppedEarly ? 'Round stopped' : 'Top of the tree';
    return `<div class="quiz-tv-stage quiz-tv-finale" data-quiz-phase="ended">
      ${quiz.practice ? '<p class="quiz-ribbon">Practice</p>' : ''}
      <p class="kicker">${quizKicker(quiz)}</p>
      <h2 id="tv-quiz-title">${title}</h2>
      ${board.length
        ? leaderboardMarkup(board)
        : `<p class="tv-poll-count">${quiz.stoppedEarly ? 'Scores so far — unused questions stay in the bank.' : 'No phone scores. Well shouted.'}</p>`}
    </div>`;
  }
  const question = quiz.question;
  if (!question) return '';
  const counts = quiz.counts;
  const correct = quiz.correct;
  const showTimer = quiz.phase === 'show';
  const reveal = quiz.phase === 'reveal';
  const locked = quiz.phase === 'locked';
  const answerText = question.options.find(option => option.id === correct)?.text ?? '';
  const size = quizTvSizeClass(question);
  return `<div class="quiz-tv-stage${reveal ? ' is-reveal' : ''}${locked ? ' is-locked' : ''}${size}" data-quiz-phase="${quiz.phase}">
    ${quiz.practice ? '<p class="quiz-ribbon">Practice</p>' : ''}
    <p class="kicker">${quizKicker(quiz)}</p>
    ${progressMarkup(quiz)}
    <h2 id="tv-quiz-title">${escape(locked ? 'Pens down' : quizHeading(quiz))}</h2>
    <p class="quiz-question">${escape(question.text)}</p>
    <ul class="quiz-options${reveal ? ' quiz-reveal' : ''}${locked ? ' quiz-locked' : ''}">${question.options.map((option, index) => {
      const selected = correct === option.id;
      const count = counts?.[option.id];
      const tone = `quiz-${option.id}`;
      const miss = reveal && !selected;
      return `<li class="${tone}${selected ? ' quiz-correct' : ''}${miss ? ' quiz-miss' : ''}" style="${miss ? `--quiz-stagger:${index * 45}ms` : selected && reveal ? '--quiz-stagger:120ms' : ''}">
        <span class="quiz-mark">${optionMark(option.id)}</span>
        <span class="quiz-option-text">${escape(option.text)}</span>
        ${count != null ? `<strong class="quiz-count-in" style="--quiz-stagger:${220 + index * 70}ms">${count}</strong>` : ''}
      </li>`;
    }).join('')}</ul>
    ${showTimer ? `<div class="quiz-timer" aria-hidden="true"><span data-quiz-timer-fill style="width:${fill}%"></span></div>` : ''}
    <div class="quiz-tv-foot">
      ${showTimer
        ? `<p class="tv-poll-count"><span data-quiz-answered>${answeredLabel(quiz)}</span> · <span data-quiz-remaining>${remaining > 0 ? timerText(remaining) : 'Pens down'}</span></p>`
        : locked
          ? `<p class="quiz-tv-locked"><span data-quiz-answered>${quiz.answered} locked</span><strong>Pens down</strong></p>`
          : `<div class="quiz-tv-reveal">
              ${quiz.payoff || answerText ? `<p class="quiz-tv-payoff">${escape(quiz.payoff || answerText)}</p>` : ''}
              ${quiz.shoutWinner ? `<p class="quiz-tv-shout">Shout · ${escape(quiz.shoutWinner)}</p>` : ''}
            </div>`}
    </div>
  </div>`;
}

function primaryAction(quiz: PartyQuiz): { action: string; label: string } {
  if (quiz.auto && quiz.phase === 'show') return { action: 'reveal', label: 'Reveal now' };
  if (quiz.phase === 'show') return { action: 'lock', label: 'Lock' };
  if (quiz.phase === 'locked') return { action: 'reveal', label: 'Reveal' };
  if (quiz.phase === 'reveal') {
    return {
      action: 'next',
      label: quiz.index + 1 >= quiz.total ? 'Scores' : quiz.auto ? 'Next now' : 'Next',
    };
  }
  return { action: 'dismiss', label: 'Clear' };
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
    <p class="quiz-ribbon" data-quiz-ribbon hidden>Practice</p>
    <div class="quiz-get-ready" data-quiz-ready hidden><strong data-quiz-ready-copy>Answer now</strong></div>
    <div class="quiz-guest-top">
      <p class="quiz-guest-kicker" data-quiz-kicker></p>
      <span class="pill" data-quiz-state></span>
    </div>
    <div class="quiz-progress" data-quiz-progress hidden></div>
    <h2 class="quiz-guest-heading" data-quiz-heading></h2>
    <div class="quiz-timer quiz-guest-timer-bar" data-quiz-timer-wrap hidden>
      <span data-quiz-timer-fill></span>
      <strong data-quiz-timer></strong>
    </div>
    <p class="quiz-guest-question" data-quiz-question></p>
    <p class="quiz-guest-result" data-quiz-result hidden></p>
    <div data-quiz-choices class="guest-quiz-options"></div>
    <p class="quiz-guest-note" data-quiz-selection></p>
    <p class="quiz-guest-payoff" data-quiz-payoff hidden></p>
    <p class="feedback" data-quiz-status role="status"></p>
    <p class="visually-hidden" data-quiz-announce aria-live="polite"></p>`;
  const choices = element<HTMLElement>(root, '[data-quiz-choices]');
  const status = element<HTMLElement>(root, '[data-quiz-status]');
  const ribbon = element<HTMLElement>(root, '[data-quiz-ribbon]');
  const ready = element<HTMLElement>(root, '[data-quiz-ready]');
  const readyCopy = element<HTMLElement>(root, '[data-quiz-ready-copy]');
  const announce = element<HTMLElement>(root, '[data-quiz-announce]');
  const progress = element<HTMLElement>(root, '[data-quiz-progress]');
  const timerWrap = element<HTMLElement>(root, '[data-quiz-timer-wrap]');
  const timerFillEl = element<HTMLElement>(root, '[data-quiz-timer-fill]');
  const timerTextEl = element<HTMLElement>(root, '[data-quiz-timer]');
  const resultLine = element<HTMLElement>(root, '[data-quiz-result]');
  const payoffLine = element<HTMLElement>(root, '[data-quiz-payoff]');
  let current: PartyQuiz | null = null;
  let renderKey = '';
  let beatKey = '';
  let busy = false;
  let timerOffset = 0;
  let clockTimer = 0;
  let readyTimer = 0;
  let lastResultKey = '';

  function flashReady(quiz: PartyQuiz) {
    window.clearTimeout(readyTimer);
    readyCopy.textContent = quiz.index === 0 ? 'Here we go' : 'Next up';
    ready.hidden = false;
    ready.classList.remove('is-out');
    void ready.offsetWidth;
    ready.classList.add('is-in');
    readyTimer = window.setTimeout(() => {
      ready.classList.add('is-out');
      readyTimer = window.setTimeout(() => {
        ready.hidden = true;
        ready.classList.remove('is-in', 'is-out');
      }, 280);
    }, 900);
  }

  function paintTimer(quiz: PartyQuiz) {
    if (quiz.phase !== 'show' || !quiz.questionEndsAt) {
      timerWrap.hidden = true;
      return;
    }
    const left = remainingSeconds(quiz, timerOffset);
    timerWrap.hidden = false;
    timerFillEl.style.width = `${timerFill(quiz, timerOffset)}%`;
    timerTextEl.textContent = left > 0 ? timerText(left) : 'Pens down';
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
      if (remainingSeconds(current, timerOffset) <= 0) {
        for (const button of choices.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
          button.disabled = true;
        }
        const selection = element(root, '[data-quiz-selection]');
        if (!current.choice) selection.textContent = 'Pens down';
        element(root, '[data-quiz-state]').textContent = beatLabel.locked;
      }
    }, 250);
  }

  function show(quiz: PartyQuiz | null, serverNow?: string) {
    if (serverNow) timerOffset = Date.parse(serverNow) - Date.now();
    if (quiz?.id !== current?.id || quiz?.index !== current?.index) setFeedback(status, '');
    const nextBeat = quiz ? `${quiz.id}:${quiz.phase}:${quiz.index}` : '';
    current = quiz;
    root.hidden = !quiz;
    if (!quiz) {
      window.clearInterval(clockTimer);
      window.clearTimeout(readyTimer);
      ready.hidden = true;
      return;
    }
    const openingBeat = nextBeat !== beatKey;
    if (openingBeat) {
      const opening = quiz.phase === 'show';
      beatKey = nextBeat;
      pulseBeat(root);
      announce.textContent = `${beatLabel[quiz.phase]}. ${quizHeading(quiz)}`;
      if (opening) flashReady(quiz);
      if (quiz.phase === 'locked') buzz(25);
    }
    const resultKey = `${quiz.id}:${quiz.index}:${quiz.result ?? ''}`;
    if (quiz.phase === 'reveal' && quiz.result && resultKey !== lastResultKey) {
      lastResultKey = resultKey;
      buzz(quiz.result === 'correct' ? [18, 40, 22] : 35);
      announce.textContent = quiz.result === 'correct' ? 'You got it.'
        : quiz.result === 'wrong' ? 'Not this one.'
          : 'The answer.';
    }
    if (quiz.phase !== 'reveal') lastResultKey = '';
    const key = JSON.stringify([quiz.id, quiz.phase, quiz.index, quiz.choice, quiz.result, quiz.correct, quiz.payoff, quiz.leaderboard, quiz.you, quiz.practice, quiz.family, quiz.stoppedEarly]);
    ribbon.hidden = !quiz.practice;
    element(root, '[data-quiz-kicker]').textContent = quizKicker(quiz);
    element(root, '[data-quiz-heading]').textContent = quiz.phase === 'ended' && quiz.stoppedEarly
      ? 'Round stopped'
      : quizHeading(quiz);
    element(root, '[data-quiz-state]').textContent = quiz.phase === 'show' && quiz.questionEndsAt && remainingSeconds(quiz, timerOffset) <= 0
      ? beatLabel.locked
      : beatLabel[quiz.phase];
    root.classList.toggle('quiz-panel', true);
    root.dataset.quizPhase = quiz.phase;
    if (quiz.phase !== 'ended' && quiz.total > 1) {
      progress.hidden = false;
      progress.innerHTML = Array.from({ length: quiz.total }, (_, index) => {
        const state = index < quiz.index ? 'is-done' : index === quiz.index ? 'is-now' : '';
        return `<span class="${state}"></span>`;
      }).join('');
    } else {
      progress.hidden = true;
      progress.innerHTML = '';
    }
    paintTimer(quiz);
    tickClock();
    if (renderKey !== key) {
      renderKey = key;
      if (quiz.phase === 'ended') {
        element(root, '[data-quiz-question]').textContent = '';
        resultLine.hidden = true;
        payoffLine.hidden = true;
        timerWrap.hidden = true;
        const board = quiz.leaderboard ?? [];
        const you = quiz.you;
        choices.className = 'quiz-guest-board';
        choices.innerHTML = [
          you
            ? `<p class="quiz-guest-you${you.rank === 1 ? ' is-champion' : ''}">You · ${you.points} point${you.points === 1 ? '' : 's'} · ${ordinal(you.rank)}</p>`
            : '<p class="quiz-guest-you muted">No score from this phone</p>',
          quiz.practice ? '<p class="quiz-guest-note">Practice. This doesn’t count.</p>'
            : quiz.stoppedEarly ? '<p class="quiz-guest-note">Unused questions stay in the bank.</p>' : '',
          board.length ? leaderboardMarkup(board) : '<p class="muted">No phone scores this round.</p>',
        ].join('');
        element(root, '[data-quiz-selection]').textContent = '';
      } else if (quiz.question) {
        element(root, '[data-quiz-question]').textContent = quiz.question.text;
        const stacked = quiz.question.options.some(option => option.text.length > 28);
        const phaseClass = quiz.phase === 'reveal' ? ' quiz-reveal' : quiz.phase === 'locked' ? ' quiz-locked' : '';
        choices.className = `guest-quiz-options${stacked ? ' is-stacked' : ''}${phaseClass}`;
        choices.innerHTML = quiz.question.options.map((option, index) => {
          const won = quiz.correct === option.id;
          const miss = quiz.phase === 'reveal' && quiz.correct && !won;
          const tone = `quiz-${option.id}`;
          const stagger = miss ? ` style="--quiz-stagger:${index * 45}ms"` : won && quiz.phase === 'reveal' ? ' style="--quiz-stagger:120ms"' : '';
          if (quiz.phase === 'show') {
            return `<button class="quiz-choice ${tone}" type="button" data-choice="${escape(option.id)}" aria-pressed="false">
              <span class="quiz-mark">${optionMark(option.id)}</span>
              <span class="quiz-option-text">${escape(option.text)}</span>
              <span class="vote-mark" aria-hidden="true">✓</span></button>`;
          }
          const count = quiz.counts?.[option.id];
          return `<div class="quiz-choice ${tone}${won ? ' quiz-correct' : ''}${miss ? ' quiz-miss' : ''}"${stagger}>
            <span class="quiz-mark">${optionMark(option.id)}</span>
            <span class="quiz-option-text">${escape(option.text)}</span>
            ${count != null ? `<strong class="quiz-count-in" style="--quiz-stagger:${220 + index * 70}ms">${count}</strong>` : '<span></span>'}
          </div>`;
        }).join('');
        if (quiz.phase === 'show' && openingBeat) {
          window.requestAnimationFrame(() => {
            choices.querySelector<HTMLButtonElement>('[data-choice]')?.focus({ preventScroll: true });
          });
        }
        if (quiz.phase === 'reveal') {
          const own = quiz.question.options.find(option => option.id === quiz.choice);
          resultLine.hidden = false;
          resultLine.textContent = quiz.result === 'correct' ? 'You got it.'
            : quiz.result === 'wrong' ? 'Not this one.'
              : own ? `You picked ${optionMark(own.id)}.`
                : 'No answer from this phone.';
          resultLine.className = `quiz-guest-result quiz-result-in${quiz.result === 'correct' ? ' is-correct' : quiz.result === 'wrong' ? ' is-wrong' : ''}`;
          if (quiz.payoff) {
            payoffLine.hidden = false;
            payoffLine.className = 'quiz-guest-payoff quiz-fact-in';
            payoffLine.textContent = quiz.payoff;
          } else {
            payoffLine.hidden = true;
            payoffLine.textContent = '';
          }
        } else if (quiz.phase === 'locked') {
          resultLine.hidden = false;
          resultLine.className = 'quiz-guest-result';
          resultLine.textContent = 'Pens down';
          payoffLine.hidden = true;
        } else {
          resultLine.hidden = true;
          payoffLine.hidden = true;
        }
      }
    }
    const own = quiz.question?.options.find(option => option.id === quiz.choice);
    const timedOut = quiz.phase === 'show' && quiz.questionEndsAt && remainingSeconds(quiz, timerOffset) <= 0;
    if (quiz.phase === 'show') {
      element(root, '[data-quiz-selection]').textContent = own
        ? `Yours · ${optionMark(own.id)}. Tap another to change.`
        : timedOut ? 'Pens down' : 'Tap a colour.';
    } else if (quiz.phase === 'locked') {
      element(root, '[data-quiz-selection]').textContent = own
        ? `Yours · ${optionMark(own.id)}`
        : 'No answer from this phone.';
    } else if (quiz.phase !== 'ended' && quiz.phase !== 'reveal') {
      element(root, '[data-quiz-selection]').textContent = '';
    } else if (quiz.phase === 'reveal') {
      element(root, '[data-quiz-selection]').textContent = '';
    }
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
    const questionId = quiz?.question?.id;
    if (!quiz || quiz.phase !== 'show' || !choice || !questionId || busy || choice === quiz.choice) return;
    if (quiz.questionEndsAt && remainingSeconds(quiz, timerOffset) <= 0) return;
    busy = true;
    const previous = quiz.choice ?? null;
    // Optimistic pick — the room should feel the tap before the network answers.
    buzz(14);
    current = { ...quiz, choice };
    for (const tile of choices.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
      const picked = tile.dataset.choice === choice;
      tile.setAttribute('aria-pressed', String(picked));
      tile.classList.toggle('is-picked', picked);
      if (picked) {
        tile.classList.remove('quiz-pick-flash');
        void tile.offsetWidth;
        tile.classList.add('quiz-pick-flash');
      }
    }
    element(root, '[data-quiz-selection]').textContent = `Yours · ${optionMark(choice)}. Tap another to change.`;
    setFeedback(status, '');
    try {
      let name = guestName().trim();
      if (!name) name = (await askName()).trim();
      if (!name) {
        current = { ...quiz, choice: previous };
        setFeedback(status, 'Add a name so you can appear on the board.', true);
        return;
      }
      const result = await api<PartyQuiz>(endpoint + '/quiz/' + quiz.id + '/answer', 'PUT', {
        choice, name, questionId,
      });
      if (current?.id === quiz.id && current.index === quiz.index) {
        show(result);
      }
    } catch (error) {
      current = { ...quiz, choice: previous };
      setFeedback(status, message(error), true);
    }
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
    <div class="split"><h3>Quiz</h3><span class="pill" data-host-quiz-state>Ready</span></div>
    <p class="small" data-quiz-bank-copy></p>
    <div class="flow quiz-pack-picks" role="group" aria-label="Question bank" data-quiz-pack-picks>
      <button type="button" class="btn quiet" data-quiz-pack="unusual">Unusual Christmas</button>
      <button type="button" class="btn quiet" data-quiz-pack="mayhem">Mayhem · nice &amp; easy</button>
    </div>
    <div class="stack" data-quiz-start>
      <p class="small quiz-host-hint">Auto runs the room. Host it yourself if you want to call every beat.</p>
      <div class="flow">
        <button class="btn primary" type="button" data-quiz-action="start-auto">Start auto</button>
        <button class="btn" type="button" data-quiz-action="start">Host it yourself</button>
        <button class="btn quiet" type="button" data-quiz-action="start-practice">Practice</button>
      </div>
      <details class="panel family-quiz" data-family-quiz>
        <summary>Family quiz · your own questions</summary>
        <div class="stack section">
          <p class="small">One question per line. Separate with <code>|</code>, put <code>*</code> before the right answer, and add <code>= reveal line</code> at the end if you like. 2–4 answers.</p>
          <textarea rows="7" data-family-text spellcheck="true" aria-label="Family quiz questions" placeholder="${escape(familyExample)}"></textarea>
          <p class="small" data-family-status role="status"></p>
          <div class="flow">
            <button class="btn primary" type="button" data-quiz-action="start-family-auto" disabled>Start auto</button>
            <button class="btn" type="button" data-quiz-action="start-family" disabled>Host it yourself</button>
            <button class="btn quiet" type="button" data-quiz-action="family-example">Insert examples</button>
          </div>
        </div>
      </details>
    </div>
    <div class="flow quiz-layout-picks" role="group" aria-label="Quiz layout on TV" data-quiz-layout-picks>
      <button class="btn quiet" type="button" data-quiz-layout="centre" aria-pressed="false">Centre</button>
      <button class="btn quiet" type="button" data-quiz-layout="feature" aria-pressed="false">Side</button>
      <button class="btn quiet" type="button" data-quiz-action="reset-used">Reset used</button>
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
      <button class="btn primary" type="button" data-quiz-action="lock" disabled>Lock</button>`;
  }
  const start = element<HTMLElement>(root, '[data-quiz-start]');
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
    bankCopy.textContent = current?.family ? 'Family quiz — your questions, the bank is untouched.'
      : bank.roundsLeft
      ? `${bank.title} · ${bank.roundsLeft} of ${bank.roundsTotal} rounds left · next is round ${bank.nextRound}`
      : `${bank.title} · all ${bank.roundsTotal} rounds played · next start reshuffles from round 1`;
    paintPackPicks();
  }

  function paintPackPicks() {
    const picks = element<HTMLElement>(root, '[data-quiz-pack-picks]');
    const active = bank?.pack ?? 'unusual';
    for (const button of picks.querySelectorAll<HTMLButtonElement>('[data-quiz-pack]')) {
      const on = button.dataset.quizPack === active;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('primary', on);
      button.classList.toggle('quiet', !on);
      button.disabled = busy || closed || Boolean(current);
    }
  }

  function statusLine(quiz: PartyQuiz) {
    if (quiz.phase === 'ended') return quiz.practice ? 'Practice board' : 'The board';
    if (quiz.auto && quiz.phase === 'show') {
      const left = remainingSeconds(quiz, timerOffset);
      const wait = quiz.expected && quiz.expected > 0
        ? `${quiz.answered}/${quiz.expected} in`
        : answeredLabel(quiz);
      return `Auto · ${wait} · ${left > 0 ? timerText(left) : 'Pens down'}`;
    }
    const bits = [answeredLabel(quiz)];
    if (quiz.auto) bits.unshift('Auto');
    if (quiz.phase === 'show') {
      const left = remainingSeconds(quiz, timerOffset);
      bits.push(left > 0 ? timerText(left) : 'Pens down');
    } else if (quiz.phase === 'locked') bits.push('Pens down');
    else if (quiz.phase === 'reveal' && quiz.auto) bits.push('Next shortly');
    else if (quiz.phase === 'reveal') bits.push(beatLabel.reveal);
    else if (quiz.shoutWinner) bits.push(`Shout · ${quiz.shoutWinner}`);
    return bits.join(' · ');
  }

  function paintDock(quiz: PartyQuiz | null) {
    if (!dock || !dockAction || !dockHeading || !dockMeta) return;
    dock.hidden = !quiz || closed;
    if (!quiz || closed) {
      dock.removeAttribute('data-quiz-phase');
      return;
    }
    const primary = primaryAction(quiz);
    dock.dataset.quizPhase = quiz.phase;
    dockHeading.textContent = quiz.phase === 'ended' ? 'The board' : quizHeading(quiz);
    dockMeta.textContent = quiz.phase === 'ended'
      ? ((quiz.leaderboard?.[0] && `${quiz.leaderboard[0].name} leads`) || 'No phone scores')
      : statusLine(quiz);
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
    for (const button of layoutPicks.querySelectorAll<HTMLButtonElement>('[data-quiz-layout]')) {
      button.setAttribute('aria-pressed', String(button.dataset.quizLayout === layout));
      button.disabled = busy || closed || !layoutControls;
    }
    const reset = layoutPicks.querySelector<HTMLButtonElement>('[data-quiz-action="reset-used"]');
    if (reset) reset.disabled = busy || closed || Boolean(current);
  }

  function show(quiz: PartyQuiz | null, ended: boolean, serverNow?: string, nextBank?: QuizBank | null) {
    if (serverNow) timerOffset = Date.parse(serverNow) - Date.now();
    current = quiz;
    closed = ended;
    if (quiz?.bank) paintBank(quiz.bank);
    else if (nextBank) paintBank(nextBank);
    else paintBank(bank);
    start.hidden = !!quiz || ended;
    bankCopy.hidden = ended;
    management.hidden = !quiz || ended;
    start.inert = busy;
    management.inert = busy;
    root.classList.toggle('quiz-host-live', Boolean(quiz) && !ended);
    root.classList.toggle('quiz-host', true);
    element(root, '[data-host-quiz-state]').textContent = ended ? 'Party ended'
      : quiz ? beatLabel[quiz.phase] : 'Ready';
    paintLayoutPicks();
    paintPackPicks();
    paintDock(quiz);
    tickClock();
    if (!quiz || ended) return;
    const key = JSON.stringify([quiz.id, quiz.phase, quiz.index, quiz.auto, quiz.practice, quiz.round, quiz.correct, quiz.counts, quiz.leaderboard, quiz.shoutWinner, quiz.payoff, quiz.stoppedEarly]);
    if (renderKey !== key) {
      const shoutValue = management.querySelector<HTMLInputElement>('[name=shout]')?.value ?? quiz.shoutWinner ?? '';
      renderKey = key;
      pulseBeat(management);
      const primary = primaryAction(quiz);
      const question = quiz.question;
      management.innerHTML = quiz.phase === 'ended'
        ? `<h4>${quiz.practice ? 'Practice board' : quiz.stoppedEarly ? 'Round stopped' : 'The board'}</h4>
           ${(quiz.leaderboard ?? []).length
             ? leaderboardMarkup(quiz.leaderboard ?? [])
             : '<p class="small">No phone scores.</p>'}
           ${quiz.practice ? '<p class="small">Practice. This doesn’t count.</p>'
             : quiz.stoppedEarly ? '<p class="small">Unused questions stay in the bank.</p>' : ''}
           <button class="btn primary quiz-host-primary" data-quiz-action="dismiss">Clear</button>`
        : `<p class="quiz-host-live-line" data-quiz-live>${escape(statusLine(quiz))}</p>
           ${quiz.practice ? '<p class="quiz-ribbon">Practice</p>' : ''}
           ${progressMarkup(quiz)}
           ${question ? `<p class="quiz-host-question">${escape(question.text)}</p>${hostOptionsMarkup(quiz)}` : ''}
           ${quiz.phase === 'reveal' && quiz.payoff ? `<p class="quiz-host-payoff">${escape(quiz.payoff)}</p>` : ''}
           ${quiz.phase === 'reveal' && !quiz.auto ? `
             <label class="quiz-host-shout">Shout winner
               <input name="shout" maxlength="30" placeholder="Optional name" value="${escape(shoutValue)}">
             </label>` : ''}
           <button class="btn primary quiz-host-primary" data-quiz-action="${primary.action}">${escape(primary.label)}</button>
           <div class="flow quiz-host-secondary">
             ${quiz.auto
               ? '<button class="btn quiet" data-quiz-action="stop-auto">Stop auto</button>'
               : '<button class="btn quiet" data-quiz-action="start-auto-live">Turn on auto</button>'}
             ${quiz.phase === 'show' && !quiz.auto ? '<button class="btn quiet" data-quiz-action="reveal">Reveal now</button>' : ''}
             ${quiz.phase === 'show' || quiz.phase === 'locked'
               ? '<button class="btn quiet" data-quiz-action="next">Skip</button>' : ''}
             <button class="btn quiet" data-quiz-action="end">End round</button>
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
    const quizId = current.id;
    const fromIndex = current.index;
    const doneLabel = fromIndex + 1 >= current.total ? 'The board.' : 'Next.';
    if (current.phase === 'reveal') {
      const shout = management.querySelector<HTMLInputElement>('[name=shout]')?.value.trim()
        ?? '';
      if (shout && shout !== (current.shoutWinner ?? '')) {
        busy = true;
        show(current, closed);
        setFeedback(feedback, '');
        try {
          await api(endpoint + '/quiz/' + quizId + '/reveal', 'POST', { shoutWinner: shout });
          const quiz = await api<PartyQuiz>(endpoint + '/quiz/' + quizId + '/next', 'POST', { index: fromIndex });
          show(quiz, closed);
          setFeedback(feedback, doneLabel);
        } catch (error) {
          setFeedback(feedback, message(error), true);
        } finally {
          busy = false;
          show(current, closed);
          await refresh();
        }
        return;
      }
    }
    void run('/' + quizId + '/next', 'POST', { index: fromIndex }, doneLabel);
  }

  const familyText = element<HTMLTextAreaElement>(root, '[data-family-text]');
  const familyStatus = element<HTMLElement>(root, '[data-family-status]');
  const familyStarts = [...root.querySelectorAll<HTMLButtonElement>('[data-quiz-action^=start-family]')];
  familyText.value = useStorage<string>('localStorage', 'wheesht-family-quiz') ?? '';

  function paintFamily() {
    const { questions, errors } = parseFamilyQuiz(familyText.value);
    familyStatus.textContent = errors.length ? errors[0]
      : questions.length ? `${questions.length} ${questions.length === 1 ? 'question' : 'questions'} ready.`
        : 'Add at least one question.';
    familyStatus.classList.toggle('error', errors.length > 0);
    for (const button of familyStarts) button.disabled = errors.length > 0 || questions.length === 0;
    return questions;
  }
  familyText.addEventListener('input', () => {
    useStorage('localStorage', 'wheesht-family-quiz', familyText.value);
    paintFamily();
  });
  paintFamily();

  function startFamily(auto: boolean) {
    const custom = paintFamily();
    if (!custom.length) return;
    void run(auto ? '?auto=true' : '', 'POST', { custom }, auto ? 'Family quiz on — auto.' : 'Family quiz on the TV.');
  }

  function handleAction(action: string | undefined) {
    if (!action) return;
    switch (action) {
      case 'start-family-auto':
        startFamily(true);
        break;
      case 'start-family':
        startFamily(false);
        break;
      case 'family-example':
        if (!familyText.value.trim() || confirm('Replace what you have typed with the examples?')) {
          familyText.value = familyExample;
          useStorage('localStorage', 'wheesht-family-quiz', familyText.value);
          paintFamily();
        }
        break;
      case 'start':
        void run('', 'POST', undefined, 'Round on the TV.');
        break;
      case 'start-auto':
        void run('?auto=true', 'POST', undefined, 'Auto round on.');
        break;
      case 'start-practice':
        void run('?practice=true', 'POST', undefined, 'Practice on — won’t mark the bank.');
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
            setFeedback(feedback, 'Bank reset.');
          } catch (error) { setFeedback(feedback, message(error), true); }
          finally {
            busy = false;
            show(current, closed);
            await refresh();
          }
        })();
        break;
      case 'start-auto-live':
        if (current) void run('/' + current.id + '/auto', 'POST', { auto: true }, 'Auto on.');
        break;
      case 'stop-auto':
        if (current) void run('/' + current.id + '/auto', 'POST', { auto: false }, 'Auto off.');
        break;
      case 'lock':
        if (current) void run('/' + current.id + '/lock', 'POST', undefined, 'Pens down.');
        break;
      case 'reveal': {
        if (!current) break;
        const shout = management.querySelector<HTMLInputElement>('[name=shout]')?.value.trim();
        void run(
          '/' + current.id + '/reveal', 'POST',
          shout ? { shoutWinner: shout } : {},
          'The answer.',
        );
        break;
      }
      case 'next':
        if (current?.phase === 'reveal') void advance();
        else if (current) void run('/' + current.id + '/next', 'POST', { index: current.index }, 'Skipped.');
        break;
      case 'end':
        if (!current) break;
        if (!confirm('End this round now? Scores stay. Only questions already revealed are marked used.')) break;
        void run('/' + current.id + '/end', 'POST', undefined, 'Round stopped.');
        break;
      case 'dismiss':
        if (current) void run('/' + current.id + '/dismiss', 'POST', undefined, 'Cleared.', true);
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
        .then(() => setFeedback(feedback, next === 'centre' ? 'Quiz centred.' : 'Quiz on the side.'))
        .catch(error => setFeedback(feedback, message(error), true))
        .finally(() => { busy = false; paintLayoutPicks(); });
      return;
    }
    const packButton = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-quiz-pack]');
    if (packButton && root.contains(packButton) && !packButton.disabled) {
      const pack = packButton.dataset.quizPack as QuizBank['pack'] | undefined;
      if (!pack || pack === bank?.pack || busy || closed || current) return;
      void (async () => {
        busy = true;
        paintPackPicks();
        setFeedback(feedback, '');
        try {
          const result = await api<{ bank: QuizBank }>(endpoint + '/quiz/pack', 'PUT', { pack });
          paintBank(result.bank);
          setFeedback(feedback, `Using ${result.bank.title}.`);
        } catch (error) { setFeedback(feedback, message(error), true); }
        finally {
          busy = false;
          show(current, closed);
          await refresh();
        }
      })();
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
