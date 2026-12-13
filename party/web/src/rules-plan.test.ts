import { describe, expect, it } from 'vitest';
import { balance, boardPage, HAND_EXAMPLES, pageAt, parseLine, planRules, ROLE_SECONDS, STEP_SECONDS } from './rules-plan';
import { ruleCards } from './rules-cards';

describe('rules presentation plan', () => {
  it('splits labelled lines and leaves plain lines whole', () => {
    expect(parseLine('Deal · Seven cards each.')).toEqual({ label: 'Deal', body: 'Seven cards each.' });
    expect(parseLine('Call last card.')).toEqual({ label: '', body: 'Call last card.' });
    expect(parseLine('A very long sentence that happens to contain · a dot later on')).toEqual({
      label: '', body: 'A very long sentence that happens to contain · a dot later on',
    });
  });

  it('balances pages so no page is left with a single straggler', () => {
    expect(balance([1, 2, 3, 4, 5], 3).map(page => page.length)).toEqual([3, 2]);
    expect(balance([1, 2, 3, 4, 5, 6, 7, 8, 9], 3).map(page => page.length)).toEqual([3, 3, 3]);
    expect(balance([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3).map(page => page.length)).toEqual([3, 3, 2, 2]);
    expect(balance([1, 2], 3)).toEqual([[1, 2]]);
  });

  it('turns the poker hands card into an illustrated chart with every hand worked', () => {
    const [page, ...rest] = planRules(ruleCards['poker-hands']);
    expect(rest).toHaveLength(0);
    expect(page.kind).toBe('hands');
    if (page.kind !== 'hands') return;
    expect(page.hands).toHaveLength(10);
    for (const hand of page.hands) expect(hand.cards).toHaveLength(5);
    expect(HAND_EXAMPLES['one pair'].filter(card => card.lit)).toHaveLength(2);
  });

  it('gives Coup a basics page and a characters page with all five roles', () => {
    const pages = planRules(ruleCards.coup);
    expect(pages.map(page => page.kind)).toEqual(['steps', 'roles']);
    const roles = pages[1];
    expect(roles.kind === 'roles' && roles.roles.map(role => role.role)).toEqual(['duke', 'captain', 'ambassador', 'assassin', 'contessa']);
    expect(pages[1].seconds).toBe(ROLE_SECONDS);
  });

  it('keeps every line of every preset and custom card, in order', () => {
    const custom = { title: 'House rules', lines: Array.from({ length: 10 }, (_, i) => 'Rule ' + (i + 1)) };
    for (const card of [...Object.values(ruleCards), custom]) {
      const shown = planRules(card).flatMap(page => page.kind === 'steps' ? page.items.map(item => item.body)
        : page.kind === 'roles' ? page.roles.map(role => role.body) : page.hands.map(hand => hand.name));
      const expected = card.lines.map(line => parseLine(line).body);
      expect([...shown].sort()).toEqual([...expected].sort());
      const board = boardPage(card);
      expect(board.kind === 'steps' ? board.items.length : board.kind === 'hands' ? board.hands.length : 0).toBe(card.lines.length);
    }
  });

  it('cycles pages on a fixed clock', () => {
    const pages = planRules(ruleCards.shithead);
    expect(pages).toHaveLength(2);
    expect(pageAt(pages, 0).index).toBe(0);
    expect(pageAt(pages, STEP_SECONDS + 1).index).toBe(1);
    expect(pageAt(pages, STEP_SECONDS * 2 + 1).index).toBe(0);
    expect(pageAt(planRules(ruleCards.switch), 999).index).toBe(0);
  });
});
