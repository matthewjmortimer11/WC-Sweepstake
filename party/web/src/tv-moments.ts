import { escape } from './common';
import { icon } from './icons';
import type { Moment } from './types';

const SHOW_MS = 8000;

/** Short toasts on the TV: "Jo brought Corona", "Sam says thanks to Jo". Each plays once, one at a time. */
export function tvMoments(stage: HTMLElement) {
  const box = document.createElement('aside');
  box.className = 'tv-moment';
  box.setAttribute('role', 'status');
  box.hidden = true;
  stage.append(box);
  let seen: number | null = null;
  const queue: Moment[] = [];
  let timer = 0;

  function next() {
    const moment = queue.shift();
    if (!moment) { box.classList.add('leaving'); timer = window.setTimeout(() => { box.hidden = true; timer = 0; }, 700); return; }
    const thanks = moment.kind === 'thanks';
    box.className = 'tv-moment ' + (thanks ? 'is-thanks' : 'is-brought');
    box.innerHTML = `<span class="tv-moment-icon" aria-hidden="true">${icon(thanks ? 'heart' : 'bottle')}</span>
      <div><p class="kicker">${thanks ? 'Thank you' : 'On the bar'}</p>
      <strong>${escape(moment.title)}</strong>
      ${moment.detail ? `<span>${escape(moment.detail)}</span>` : ''}</div>`;
    box.hidden = false;
    void box.offsetWidth;
    box.classList.add('in');
    timer = window.setTimeout(next, SHOW_MS);
  }

  return {
    update(moments: Moment[] | undefined) {
      const list = moments ?? [];
      const newest = list.reduce((top, row) => Math.max(top, row.id), 0);
      if (seen === null) { seen = newest; return; }  // don't replay what happened before the TV connected
      const fresh = list.filter(row => row.id > (seen ?? 0));
      if (!fresh.length) return;
      seen = newest;
      queue.push(...fresh);
      if (!timer) next();
    },
  };
}
