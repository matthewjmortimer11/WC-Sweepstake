// One calm way of moving for the TV: things settle in like snow and melt away.

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
const LEAVE_MS = 900;

/** Show or hide with a gentle melt on the way out. Entrances come from CSS when the element appears. */
export function reveal(element: HTMLElement, show: boolean) {
  if (show) {
    element.classList.remove('leaving');
    element.hidden = false;
    return;
  }
  if (element.hidden || element.classList.contains('leaving')) return;
  if (still()) { element.hidden = true; return; }
  element.classList.add('leaving');
  window.setTimeout(() => {
    if (!element.classList.contains('leaving')) return;
    element.classList.remove('leaving');
    element.hidden = true;
  }, LEAVE_MS);
}

/** Remove an element after it melts away. */
export function removeGently(element: HTMLElement) {
  if (still() || !element.isConnected) { element.remove(); return; }
  element.classList.add('leaving');
  window.setTimeout(() => element.remove(), LEAVE_MS);
}

/** Change a line of text with a soft settle instead of a jump. */
export function settleText(element: HTMLElement, text: string) {
  if (element.textContent === text) return;
  const had = Boolean(element.textContent);
  element.textContent = text;
  if (!had || still() || !element.animate) return;
  element.animate([
    { opacity: 0, filter: 'blur(6px)', transform: 'translateY(-.35em)' },
    { opacity: 1, filter: 'blur(0)', transform: 'none' },
  ], { duration: 1600, easing: 'cubic-bezier(.33,.1,.25,1)' });
}
