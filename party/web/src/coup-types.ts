import type { Role } from './coup-art';

export type Place = number | 'bank';

export interface CoupMove { from: Place; to: Place; n: number }

export interface CoupLog {
  id: number; text: string; kind: string; moves?: CoupMove[];
  seat?: number; slot?: number; role?: Role; why?: string;
  actor?: number; target?: number | null; blocker?: number; claimant?: number; challenger?: number;
}

export interface CoupPlayer {
  seat: number; name: string; coins: number; out: boolean;
  cards: { lost: boolean; role: Role | null }[];
}

export interface CoupTable {
  phase: 'lobby' | 'turn' | 'respond' | 'lose' | 'swap' | 'over';
  step: number; round: number; title: string; detail: string;
  players: CoupPlayer[]; bank: number; sack: number; turn: number | null;
  action: { kind: string; actor: number; target: number | null; claim: Role | null } | null;
  block: { by: number; role: Role } | null;
  window: { id: number; kind: 'action' | 'target' | 'block'; eligible: number[]; passed: number[] } | null;
  losing: number | null; deadline: number | null; winner: number | null;
  wins: { name: string; n: number }[]; log: CoupLog[]; logId: number;
  settings: { respond: number; turn: number }; serverNow: number; version: number;
}

export interface CoupOption {
  kind: string; cost: number; claim: Role | null; target: boolean; allowed: boolean; reason: string; bluff: boolean;
}

export interface CoupMe {
  seat: number; name: string; coins: number; out: boolean;
  cards: { role: Role; lost: boolean }[];
  respond: { challenge: boolean; block: Role[]; pass: boolean };
  act: CoupOption[] | null; lose: boolean; swap: { options: Role[]; keep: number } | null;
}

export interface CoupSummary { phase: CoupTable['phase']; players: number; seated: boolean; needsYou: boolean; version: number }

export interface CoupResponse {
  table: CoupTable | null; version: number; serverNow?: number; same?: boolean;
  me?: CoupMe | null; canJoin?: boolean; settings?: { respond: number; turn: number };
}

export const moveNames: Record<string, { label: string; note: string }> = {
  income: { label: 'Take 1', note: 'Pocket money. Nobody can stop it' },
  aid: { label: 'Take 2', note: 'Christmas bonus. Santa can block it' },
  tax: { label: 'Take 3', note: 'Santa. Nobody can block it' },
  steal: { label: 'Pinch 2', note: 'Krampus. Krampus or a Reindeer can block' },
  coal: { label: 'Give coal', note: 'Naughty Elf. Pay 3 and they lose a card. The Snowman can block' },
  swap: { label: 'Swap cards', note: 'Reindeer. Draw 2 from the sack, keep the best' },
  naughty: { label: 'Naughty list', note: 'Pay 7. They lose a card. Nobody can stop it' },
};

export function cardHtml(role: Role | null, face: string, back: string, classes = ''): string {
  return `<div class="coup-card${role ? ' up' : ''} ${classes}" data-role="${role ?? ''}">
    <div class="coup-card-inner"><div class="coup-side coup-back-side">${back}</div>
    <div class="coup-side front">${face}</div></div></div>`;
}
