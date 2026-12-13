import type { RulesCard } from './types';

// Short original table references. Traditional game variants name the house rules.
export const ruleCards: Record<string, RulesCard> = {
  poker: {
    title: 'Poker hands',
    lines: [
      'Royal flush · A–K–Q–J–10, all one suit',
      'Straight flush · five in sequence, one suit',
      'Four of a kind · four cards of the same rank',
      'Full house · three of a kind plus a pair',
      'Flush · five of one suit',
      'Straight · five in sequence. A can be low in A–2–3–4–5',
      'Three of a kind · three cards of one rank',
      'Two pair · two different pairs',
      'One pair · two cards of one rank',
      'High card · compare the highest cards in order',
    ],
  },
  coup: {
    title: 'Coup',
    lines: [
      'Start with two coins and two hidden characters. Last player with influence wins.',
      'Take income (1 coin), foreign aid (2), or coup (pay 7 to remove one influence). Start with 10+ coins? You must coup.',
      'Claim a role: Duke takes 3, Assassin pays 3 to target influence, Captain steals up to 2, Ambassador exchanges cards.',
      'Blocks: Duke stops foreign aid, Contessa stops assassination, Captain or Ambassador stops a steal.',
      'Anyone can challenge a claimed role. The player proved wrong reveals one influence. An honest claimant proves the role and swaps that card into the deck.',
    ],
  },
  deduction: {
    title: 'Secret Hitler',
    lines: [
      'Assign secret roles and use the board and setup for your player count.',
      'Each round, the next President nominates a Chancellor. Everyone votes on the proposed government.',
      'On a successful vote, the President draws three policy tiles and discards one privately. The Chancellor then discards one and enacts the other.',
      'After three failed elections in a row, enact the top policy tile and skip its power. Follow the board for powers after normal elections.',
      'Liberals win with five liberal policies or Hitler’s elimination. Fascists win with six fascist policies or by electing Hitler Chancellor after three fascist policies.',
    ],
  },
  shithead: {
    title: 'Shithead · house rules',
    lines: [
      'Deal three face-down, three face-up and three in hand. Swap hand cards with face-up cards before play starts.',
      'Play a card of equal or higher rank, or play matching ranks together. If you can’t play, take the pile. Draw back to three while the stock lasts.',
      'House powers: a 2 resets the rank. A 10 burns the pile and gives you another turn. Agree any extra powers before dealing.',
      'Once the stock and your hand are empty, play your face-up cards, then your face-down cards blind. An illegal flip makes you take the pile.',
      'The last player with cards loses.',
    ],
  },
  switch: {
    title: 'Switch · house rules',
    lines: [
      'Deal seven cards each. Turn over one card for the discard pile.',
      'On your turn, match the top card by suit or rank. If you can’t, draw one and end your turn.',
      'House powers: ace chooses a suit, 2 makes the next player draw two and miss a turn, 8 skips, jack reverses. No stacking in this version.',
      'Call “last card” as you go down to one. If caught before the next turn, draw one.',
      'First to empty their hand wins.',
    ],
  },
  rummy: {
    title: 'Basic rummy',
    lines: [
      'Make sets of three or four of a rank, or runs of three or more in the same suit.',
      'Draw one from the stock or take the top discard. You may lay down melds and add to existing melds.',
      'End your turn by discarding one unless you have already played your whole hand.',
      'The first player out scores the cards left in everyone else’s hands. Face cards count 10, ace 1, and number cards face value.',
      'Agree how many points win the game before the first deal.',
    ],
  },
};
