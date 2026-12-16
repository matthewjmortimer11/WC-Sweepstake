// Small line icons drawn on a 24px grid. They inherit the text colour.
const paths = {
  glass: '<path d="M5 4h14l-7 8.5z"/><path d="M12 12.5V20M8.5 20h7"/>',
  bottle: '<path d="M10 3h4M10.5 3v4.2c0 .8-.4 1.4-1 2-1.2 1-2 2.2-2 3.8V19a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-6c0-1.6-.8-2.8-2-3.8-.6-.6-1-1.2-1-2V3"/><path d="M7.5 14h9"/>',
  heart: '<path d="M12 19.5s-7-4.3-7-9.2A3.8 3.8 0 0 1 12 8.2a3.8 3.8 0 0 1 7 2.1c0 4.9-7 9.2-7 9.2z"/>',
  menu: '<path d="M5 4.5h11.5a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11.5M9 8.5h6M9 11.5h4"/>',
  music: '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  receipt: '<path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6L6 20.5z"/><path d="M9 8h6M9 11.5h6M9 15h3"/>',
  vote: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5.2"/>',
  cards: '<rect x="3.5" y="6.5" width="10" height="14" rx="1.6" transform="rotate(-8 8.5 13.5)"/><path d="M12.5 4.6l6 .9a1.6 1.6 0 0 1 1.4 1.8l-1.6 11a1.6 1.6 0 0 1-1.8 1.4l-2.2-.3"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.3-3.7 4.2-5.6 7.5-5.6s6.2 1.9 7.5 5.6"/>',
  chat: '<path d="M4.5 5.5h15v10.5H10l-5.5 4z"/>',
  pencil: '<path d="M5 19l1-4.2L15.6 5.2a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L9.2 18z"/><path d="M13.8 7l3.2 3.2"/>',
  trash: '<path d="M5 7h14M10 4h4M7 7l.9 12.5a1.5 1.5 0 0 0 1.5 1.4h5.2a1.5 1.5 0 0 0 1.5-1.4L17 7"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  check: '<path d="M6 12.5l3.8 3.8L18 8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="1.8"/><path d="M8.5 20.5h7"/>',
  stats: '<path d="M5 20v-8M10 20V5M15 20v-6M20 20V9"/>',
  sliders: '<path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2"/><circle cx="9" cy="16.5" r="2"/>',
  note: '<path d="M12 8v4.5M12 16h.01"/><circle cx="12" cy="12" r="8.5"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
} as const;

export type IconName = keyof typeof paths;

export function icon(name: IconName, className = ''): string {
  return `<svg class="ico${className ? ' ' + className : ''}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name]}</svg>`;
}
