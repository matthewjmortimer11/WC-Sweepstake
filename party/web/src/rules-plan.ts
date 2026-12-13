import type { RulesCard } from './types';

// Turns a rules card into the pages the TV presents. Pure, so it can be tested
// without a DOM. The card format is unchanged: presets and custom cards both
// arrive as a title, up to ten lines and an optional illustration key.

export type RulesItem = { label: string; body: string };
export type HandCard = { rank: string; suit: '♠' | '♥' | '♦' | '♣'; lit: boolean };
export type RulesPage =
  | { kind: 'steps'; name: string; items: RulesItem[]; start: number; seconds: number }
  | { kind: 'hands'; name: string; hands: { name: string; cards: HandCard[] }[]; seconds: number }
  | { kind: 'roles'; name: string; roles: (RulesItem & { role: Role })[]; seconds: number };
export type Role = 'duke' | 'captain' | 'ambassador' | 'assassin' | 'contessa';

export const STEP_SECONDS = 14;
export const ROLE_SECONDS = 20;
/** Spotlight: how long each step stays lit. */
export const SPOT_SECONDS = 6;
const ROLES: Role[] = ['duke', 'captain', 'ambassador', 'assassin', 'contessa'];

/** "Deal · Two cards each." → label and body. Lines without a label keep their text as the body. */
export function parseLine(line: string): RulesItem {
  const at = line.indexOf(' · ');
  if (at > 0 && at <= 32) return { label: line.slice(0, at).trim(), body: line.slice(at + 3).trim() };
  return { label: '', body: line.trim() };
}

const c = (spec: string, lit: number): HandCard[] => spec.split(' ').map((card, i) => ({
  rank: card.slice(0, -1), suit: card.slice(-1) as HandCard['suit'], lit: i < lit,
}));

/** A worked example of each standard hand. Only the cards that make the hand are lit. */
export const HAND_EXAMPLES: Record<string, HandCard[]> = {
  'royal flush': c('A♠ K♠ Q♠ J♠ 10♠', 5),
  'straight flush': c('9♥ 8♥ 7♥ 6♥ 5♥', 5),
  'four of a kind': c('Q♣ Q♦ Q♥ Q♠ 7♦', 4),
  'full house': c('K♠ K♥ K♦ 4♣ 4♠', 5),
  'flush': c('A♦ J♦ 8♦ 6♦ 2♦', 5),
  'straight': c('10♣ 9♦ 8♠ 7♥ 6♣', 5),
  'three of a kind': c('8♠ 8♥ 8♦ K♣ 3♠', 3),
  'two pair': c('J♥ J♣ 5♠ 5♦ A♥', 4),
  'one pair': c('10♠ 10♥ K♦ 7♣ 2♠', 2),
  'pair': c('10♠ 10♥ K♦ 7♣ 2♠', 2),
  'high card': c('A♣ J♦ 8♠ 5♥ 3♣', 1),
};

const handKey = (line: string) => line.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

function roleOf(label: string): Role | null {
  const key = label.toLowerCase().trim() as Role;
  return ROLES.includes(key) ? key : null;
}

/** Splits n items into pages of at most `size`, as evenly as possible (5 → 3 + 2, 9 → 3 + 3 + 3). */
export function balance<T>(items: T[], size: number): T[][] {
  if (items.length <= size) return [items];
  const pages = Math.ceil(items.length / size), base = Math.floor(items.length / pages);
  let extra = items.length % pages, at = 0;
  return Array.from({ length: pages }, () => {
    const take = base + (extra-- > 0 ? 1 : 0), page = items.slice(at, at + take);
    at += take;
    return page;
  });
}

function stepPages(items: RulesItem[], name = ''): RulesPage[] {
  // Four short steps read well as one 2 × 2 page. Longer sets page in threes.
  const short = items.every(item => (item.label + item.body).length <= 110);
  const size = items.length <= 4 && short ? 4 : 3;
  let start = 0;
  return balance(items, size).map(page => {
    const result: RulesPage = { kind: 'steps', name, items: page, start, seconds: STEP_SECONDS };
    start += page.length;
    return result;
  });
}

export function planRules(card: RulesCard): RulesPage[] {
  const items = card.lines.map(parseLine);
  // A list of hand names, all recognised, becomes the illustrated ranking chart.
  if (items.length >= 3 && items.every(item => !item.label && HAND_EXAMPLES[handKey(item.body)])) {
    return [{ kind: 'hands', name: 'Best to worst', seconds: STEP_SECONDS,
      hands: items.map(item => ({ name: item.body, cards: HAND_EXAMPLES[handKey(item.body)] })) }];
  }
  // Coup-style cards: role lines become character cards, the rest are the basics.
  const roles = items.flatMap(item => { const role = roleOf(item.label); return role ? [{ ...item, role }] : []; });
  if (roles.length >= 3) {
    const basics = items.filter(item => !roleOf(item.label));
    return [
      ...stepPages(basics, 'The basics'),
      { kind: 'roles', name: 'The characters', roles, seconds: ROLE_SECONDS },
    ];
  }
  return stepPages(items);
}

/** Which page should be on screen `elapsed` seconds after the card appeared. */
export function pageAt(pages: RulesPage[], elapsed: number): { index: number; into: number } {
  const total = pages.reduce((sum, page) => sum + page.seconds, 0);
  if (pages.length < 2 || total <= 0) return { index: 0, into: Math.max(0, elapsed) };
  let t = ((elapsed % total) + total) % total;
  for (let index = 0; index < pages.length; index++) {
    if (t < pages[index].seconds) return { index, into: t };
    t -= pages[index].seconds;
  }
  return { index: 0, into: 0 };
}

/** Spotlight design: every line on one board. Hand charts keep their cards. */
export function boardPage(card: RulesCard): RulesPage {
  const [first] = planRules(card);
  if (first.kind === 'hands') return first;
  return { kind: 'steps', name: '', items: card.lines.map(parseLine), start: 0, seconds: STEP_SECONDS };
}
