import { escape } from './common';
import { rulesIllustration } from './rules-illustrations';
import type { HandCard, Role, RulesPage } from './rules-plan';
import type { RulesCard } from './types';

// Markup for the TV rules presentation. The panel keeps one frame (title, art,
// page progress) and swaps the body page by page so the type can stay large.

const two = (n: number) => String(n).padStart(2, '0');

const glyphs: Record<Role, string> = {
  duke: '<path d="M3.5 18.5h17M4.5 18.5 3 8l5.2 4.2L12 5l3.8 7.2L21 8l-1.5 10.5"/><circle cx="12" cy="15" r="1"/>',
  captain: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10.5h8M4.5 14a7.5 7 0 0 0 15 0M4.5 14 3 15.5M19.5 14l1.5 1.5"/>',
  ambassador: '<path d="M7 4h11a2 2 0 0 1 2 2v1H9M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8M9 11h7M9 14.5h7M9 18h4"/>',
  assassin: '<path d="M12 2.5 14 6v8.5h-4V6zM7.5 14.5h9M12 14.5v3.5M10.4 18h3.2L12 21.5z"/>',
  contessa: '<path d="M2.5 9c3-2.2 6.3-2.2 9.5 0 3.2-2.2 6.5-2.2 9.5 0-1 5.2-4 7.5-6.5 7.5-1.6 0-2.4-1-3-2-.6 1-1.4 2-3 2-2.5 0-5.5-2.3-6.5-7.5z"/><path d="M6.8 11.4h2.4M14.8 11.4h2.4"/>',
};

const glyph = (role: Role) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[role]}</svg>`;

const playingCard = (card: HandCard) =>
  `<span class="pc${card.suit === '♥' || card.suit === '♦' ? ' red' : ''}${card.lit ? '' : ' dim'}"><b>${card.rank}</b><i>${card.suit}</i></span>`;

export function pageMarkup(page: RulesPage): string {
  if (page.kind === 'hands') {
    return `<ol class="rp-hands" aria-label="Poker hands, best to worst">${page.hands.map((hand, i) => `
      <li style="--i:${i}"><span class="rp-num">${i + 1}</span><span class="rp-hand">${escape(hand.name)}</span>
        <span class="rp-cards" aria-hidden="true">${hand.cards.map(playingCard).join('')}</span></li>`).join('')}</ol>`;
  }
  if (page.kind === 'roles') {
    return `<ul class="rp-roles">${page.roles.map((role, i) => `
      <li class="role-${role.role}" style="--i:${i}"><span class="rp-glyph">${glyph(role.role)}</span>
        <div><strong>${escape(role.label)}</strong><p>${escape(role.body)}</p></div></li>`).join('')}</ul>`;
  }
  return `<ol class="rp-steps n${page.items.length}">${page.items.map((item, i) => `
    <li style="--i:${i}"><span class="rp-num">${two(page.start + i + 1)}</span>
      <div>${item.label ? `<strong>${escape(item.label)}</strong>` : ''}<p>${escape(item.body)}</p></div></li>`).join('')}</ol>`;
}

export function presentationMarkup(card: RulesCard, pages: RulesPage[]): string {
  const art = card.illustration ? rulesIllustration(card.illustration) : '';
  const bars = pages.length > 1 ? `<div class="rp-bars" aria-hidden="true">${pages.map(page =>
    `<span class="rp-bar" style="--rp-ms:${page.seconds * 1000}ms"><i></i></span>`).join('')}</div>` : '';
  return `<div class="rp">
    <header class="rp-head${art ? ' has-art' : ''}">
      <div class="rp-titles">
        <span class="rp-kicker">How to play<span class="rp-page"></span></span>
        <h2 id="tv-rules-title" class="rp-title">${escape(card.title)}</h2>
      </div>${art}
    </header>
    <div class="rp-body"></div>
    ${pages.length > 1 ? `<footer class="rp-foot">${bars}<span class="rp-count"></span></footer>` : ''}
  </div>`;
}
