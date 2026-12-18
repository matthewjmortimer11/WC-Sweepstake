export type MafiaRole = 'werewolf' | 'villager' | 'medic';

export interface MafiaPlayer {
  seat: number;
  name: string;
  alive: boolean;
}

export interface MafiaLog {
  id: number;
  text: string;
  kind: string;
}

export interface MafiaTable {
  phase: 'lobby' | 'night' | 'day' | 'over' | 'closed';
  step: number;
  round: number;
  title: string;
  detail: string;
  players: MafiaPlayer[];
  nightReady: boolean;
  winner: 'town' | 'wolves' | null;
  lastDawn: { killed: number | null; saved: boolean; target: number | null; protected: number | null } | null;
  log: MafiaLog[];
  logId: number;
  version: number;
}

export interface MafiaMe {
  seat: number;
  name: string;
  alive: boolean;
  role: MafiaRole | null;
  pack: string[];
  packVotes?: { wolf: string; target: string | null }[];
  nightAct: { kind: 'wolf' | 'medic'; chosen: number | null } | null;
  dayVote: number | null;
  out: boolean;
}

export interface MafiaSummary {
  phase: MafiaTable['phase'];
  players: number;
  seated: boolean;
  needsYou: boolean;
  version: number;
}

export interface MafiaResponse {
  table: MafiaTable | null;
  version: number;
  serverNow?: number;
  same?: boolean;
  me?: MafiaMe | null;
  canJoin?: boolean;
}

export const roleCopy: Record<MafiaRole, { name: string; hint: string; tone: string }> = {
  werewolf: { name: 'Werewolf', hint: 'Choose a victim with the pack each night.', tone: '#5a2430' },
  villager: { name: 'Villager', hint: 'No night power. Vote carefully by day.', tone: '#2a4a3a' },
  medic: { name: 'Medic', hint: 'Each night, pick someone to protect — yourself included.', tone: '#1f4f7a' },
};