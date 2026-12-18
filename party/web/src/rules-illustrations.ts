import back from './rules-art/back.svg';
import coup from './rules-art/coup.jpg';
import poker from './rules-art/poker.png';
import twoDiamonds from './rules-art/two-diamonds.svg';
import twoHearts from './rules-art/two-hearts.svg';
import threeHearts from './rules-art/three-hearts.svg';
import fourHearts from './rules-art/four-hearts.svg';
import fiveHearts from './rules-art/five-hearts.svg';
import sixSpades from './rules-art/six-spades.svg';
import sevenClubs from './rules-art/seven-clubs.svg';
import eightDiamonds from './rules-art/eight-diamonds.svg';
import type { RulesIllustration } from './types';

// Atlas deck by Dmitry Fomin (CC0), King of Collars from The Met (public domain),
// and Openclipart's playing-card fan (CC0).
const examples: Record<RulesIllustration, { images: string[]; caption: string; under?: string }[]> = {
  poker: [{ images: [poker], caption: '' }],
  coup: [{ images: [coup], caption: '' }],
  deduction: [{ images: [back, back], caption: 'Keep roles hidden' }],
  mafia: [{ images: [back, back], caption: 'Keep roles hidden' }],
  shithead: [
    { images: [sixSpades, sevenClubs, eightDiamonds], under: back, caption: '3 up over 3 down' },
    { images: [threeHearts, fourHearts, fiveHearts], caption: '3 in your hand' },
  ],
  switch: [{ images: [twoDiamonds, twoHearts], caption: 'Match the rank' }],
  rummy: [{ images: [threeHearts, fourHearts, fiveHearts], caption: 'A run in hearts' }],
};

export function rulesIllustration(key: RulesIllustration) {
  return `<div class="rules-art rules-art-${key}" aria-hidden="true">${examples[key].map(({ images, caption, under }) =>
    `<figure><div>${images.map(src => under
      ? `<span class="rules-card-pair"><img src="${under}" alt=""><img src="${src}" alt=""></span>`
      : `<img src="${src}" alt="">`).join('')}</div>${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`
  ).join('')}</div>`;
}
