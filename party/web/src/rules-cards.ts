import type { RulesCard, RulesIllustration } from './types';

export const ruleCards: Record<string, RulesCard> = {
  poker: {
    title: 'Texas Hold’em',
    illustration: 'poker',
    lines: [
      'Deal · Two private cards each.',
      'Play · Bet, call, raise or fold as five shared cards come out.',
      'Win · Make the best five-card hand, or get everyone else to fold.',
    ],
  },
  'poker-hands': {
    title: 'Poker hands',
    illustration: 'poker',
    lines: [
      'Royal flush', 'Straight flush', 'Four of a kind', 'Full house', 'Flush',
      'Straight', 'Three of a kind', 'Two pair', 'One pair', 'High card',
    ],
  },
  coup: {
    title: 'Coup',
    illustration: 'coup',
    lines: [
      'Start · Start with 2 hidden cards and 2 coins. Last with influence wins.',
      'Your turn · Take 1 coin, take 2 as foreign aid, claim a role or coup.',
      'Duke · Take 3 coins or block foreign aid.',
      'Captain · Steal up to 2 coins or block a steal from you.',
      'Ambassador · Draw 2 and return any 2. Blocks steals from you.',
      'Assassin · Pay 3 to make someone lose a character.',
      'Contessa · Block an assassination against you.',
      'Call a bluff · Whoever loses the challenge reveals a character.',
      'Coup · Pay 7 to make a player reveal a card. At 10+, you must coup.',
    ],
  },
  mafia: {
    title: 'Mafia / Werewolf',
    illustration: 'deduction',
    lines: [
      'Setup · Everyone joins on their phone and gets a secret role.',
      'Night · The village sleeps. Werewolves choose a victim. The Medic may save one person.',
      'Dawn · The host resolves the night on the TV. Discuss who you suspect.',
      'Day · Everyone votes to eliminate someone. Ties mean nobody leaves.',
      'Win · Villagers win if all wolves are gone. Wolves win when they match or outnumber the village.',
      'Werewolves · You know each other. Pick the same victim on your phones.',
      'Medic · Wake after the wolves. Protect one player — yourself included.',
      'Villagers · No night power. Watch, argue, and vote by day.',
    ],
  },
  deduction: {
    title: 'Secret Hitler',
    illustration: 'deduction',
    lines: [
      'Elect · The President picks a Chancellor. Everyone votes.',
      'Enact · President draws 3 policies and passes 2. Chancellor plays 1.',
      'Liberals · Pass 5 liberal policies or eliminate Hitler.',
      'Fascists · Pass 6 fascist policies, or elect Hitler Chancellor after 3.',
    ],
  },
  shithead: {
    title: 'Shithead',
    illustration: 'shithead',
    lines: [
      'Deal · 3 down, 3 face-up on top, 3 in hand. Swap hand and face-up cards now.',
      'Play · Match or beat the top rank, or take the pile. Draw back to 3 while the deck lasts.',
      'House powers · 2 resets. 10 burns the pile and you go again.',
      'Finish · Hand first, then face-up, then flip blind. Bad flip? Take the pile.',
      'Lose · Be the last with cards.',
    ],
  },
  switch: {
    title: 'Switch',
    illustration: 'switch',
    lines: [
      'Deal · Seven cards each.',
      'Play · Match suit or rank. If you can’t, draw one and end your turn.',
      'House powers · Ace changes suit, 2 draws two and skips, 8 skips, jack reverses.',
      'Win · Call “last card” at one. First out wins. No stacking.',
    ],
  },
  rummy: {
    title: 'Basic rummy',
    illustration: 'rummy',
    lines: [
      'Draw · Take one from the deck or the top discard.',
      'Meld · Lay a set of 3 or 4, or a same-suit run of 3 or more.',
      'Discard · End your turn by putting one card down.',
      'Win · Go out first. Score the cards left in everyone else’s hands.',
    ],
  },
};

export const ruleSources: Partial<Record<RulesIllustration, string>> = {
  poker: 'https://bicyclecards.com/how-to-play/hold-em',
  coup: 'https://officialgamerules.org/wp-content/uploads/2025/02/Coup-Rulebook.pdf',
  deduction: 'https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf',
  shithead: 'https://www.pagat.com/beating/shithead.html',
  rummy: 'https://www.pagat.com/rummy/rummy.html',
};
