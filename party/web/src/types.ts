import type { CoupSummary } from './coup-types';
import type { MafiaSummary } from './mafia-types';
export type Ingredient = { id: string; label: string; available: boolean; type?: string; broughtBy?: string };
export type Choice = { id: string; label: string; available: boolean; stockIds?: string[] };
export type Group = { id: string; label: string; required: boolean; choices: Choice[] };
export const alcoholTypes = ["Prosecco", "Gin", "Rum", "Whisky", "Vodka", "Red wine", "Irish cream", "Other"] as const;
export type Drink = {
  id: string; name: string; category: string; description: string;
  serve: string; available: boolean; groups: Group[]; alcohols?: string[]; stockIds?: string[]; credit?: string;
};
export type State = 'new' | 'accepted' | 'making' | 'ready' | 'served' | 'rejected' | 'cancelled' | 'needs_change';
export type EventState = 'open' | 'paused' | 'closed';
export type OrderService = { state: EventState; lastOrdersUntil: string | null; serverNow: string };
export type Line = { drink: string; quantity: number; choices: Record<string, string> };
export type LineSnapshot = Line & { name: string; description: string; selected: string[] };
export type Draft = { menuVersion: number; label: string; note: string; items: Line[] };
export type ThankTarget = { bottle: string; name: string; brand: string; sent: string | null };
export type Order = {
  id: string; number: number; label: string; note: string; items: LineSnapshot[];
  state: State; revision: number; reason: string; created: string; affected?: string[]; thanks?: ThankTarget[];
};
export type BottleKind = 'beer' | 'cider' | 'wine' | 'fizz' | 'spirit' | 'mixer';
export type Bottle = { id: string; name: string; kind: BottleKind; brand: string; quantity: number; finished: boolean;
  mine: boolean; left: number | null; created: string };
export type BringData = { mine: Bottle[]; all: Bottle[]; max: number; open: boolean };
export type ReceivedThanks = { received: { id: number; from: string; drink: string; message: string; seen: boolean; created: string }[];
  unseen: number };
export type Moment = { id: number; kind: 'brought' | 'thanks' | string; title: string; detail: string };
export type Notice = {
  id: number; number: number; kind: 'ready' | 'new' | 'changed';
  created: string; delivered: boolean; acknowledged: boolean;
};
export type GamePoll = {
  id: string;
  status: 'open' | 'closed' | 'confirmed';
  winner: string | null;
  onScreen: boolean;
  showUntil: string | null;
  total: number;
  choice: string | null;
  options: { id: string; name: string; hasRules: boolean; votes: number | null }[];
};
export type QuizPhase = 'show' | 'locked' | 'reveal' | 'ended';
export type QuizOption = { id: string; text: string };
export type QuizQuestion = { id: string; text: string; options: QuizOption[] };
export type QuizScore = { name: string; points: number };
export type QuizYou = { name: string; points: number; rank: number };
export type QuizBank = {
  roundsTotal: number;
  roundsLeft: number;
  nextRound: number;
  usedCount: number;
};
export type PartyQuiz = {
  id: string;
  phase: QuizPhase;
  index: number;
  total: number;
  round: number | null;
  practice: boolean;
  family?: boolean;
  question: QuizQuestion | null;
  questionEndsAt: string | null;
  shoutWinner: string | null;
  answered: number;
  expected: number | null;
  auto: boolean;
  autoAt: string | null;
  counts: Record<string, number> | null;
  choice: string | null;
  result: 'correct' | 'wrong' | null;
  correct: string | null;
  payoff: string | null;
  leaderboard: QuizScore[] | null;
  you: QuizYou | null;
  playedThrough: number | null;
  stoppedEarly: boolean;
  bank: QuizBank | null;
};
export type RulesIllustration = 'poker' | 'coup' | 'mafia' | 'deduction' | 'shithead' | 'switch' | 'rummy';
export type RulesCard = { title: string; lines: string[]; illustration?: RulesIllustration };
export type PartyTimer = { label: string; seconds: number; remaining: number; endsAt: string | null };
export type SnowBurst = { id: number; label: string; at: string; until: string };
export type ToastCard = { name: string; line: string };
export type ScreenState = {
  rules: RulesCard | null; timer: PartyTimer | null; toast?: ToastCard | null; snow?: SnowBurst;
};
export type ScreenWidgets = { clock: boolean; title: boolean; countdown: boolean; captions: boolean; orders: boolean };
export const rulesLooks = ['presentation', 'spotlight', 'card'] as const;
export const introLooks = ['crystal', 'frost', 'none'] as const;
export const transitionLooks = ['crystal', 'iris', 'slices', 'blur', 'crossfade'] as const;
export type LookSettings = { rules: typeof rulesLooks[number]; intro: typeof introLooks[number]; transition: typeof transitionLooks[number] };
export type Settings = {
  menu: { mode: 'schedule' | 'always' | 'off'; everyMinutes: number; openForMinutes: number };
  snow: { enabled: boolean; style: 'gentle' | 'flurry' | 'bokeh' | 'crystal'; density: number };
  photos: { everyMinutes: number; hidden: string[] };
  accent: string;
  showDrinksButton: boolean;
  showQr: boolean;
  quizLayout: 'feature' | 'centre';
  widgets: ScreenWidgets;
  look: LookSettings;
  guestSnow: { enabled: boolean; cooldown: number };
  songs: { perGuest: number; resetMinutes: number };
  spotifyDisplay: 'off' | 'current' | '2' | '3' | '5';
  tvOrderLimit: number;
  maxPerOrder: number;
  maxPerGuest: number;
  maxActiveOrders: number;
};
export type GuestData = OrderService & {
  name: string; menuVersion: number; menu: Drink[];
  orders: Order[]; maxPerOrder: number; joined: boolean; orderScope: string | null; music: boolean;
  signIn: boolean; profile: { id: string; name: string } | null;
  screen: ScreenState; poll: GamePoll | null; quiz: PartyQuiz | null;
  snowRequests?: { enabled: boolean; cooldown: number };
  coup?: CoupSummary | null;
  mafia?: MafiaSummary | null;
  bring?: BringData; thanks?: ReceivedThanks;
};
export type StockMenu = {
  menu: Drink[]; recipeMenu: Drink[]; ingredients: Ingredient[];
  menuVersion: number; recipeRevision: number;
};
export type HostData = StockMenu & Omit<GuestData, 'maxPerOrder' | 'joined' | 'orderScope' | 'signIn' | 'profile' | 'screen'> & {
  guestUrl: string; screen: ScreenState; settings: Settings; settingsVersion: number;
  openUntil: string | null; notices: Notice[]; displayOnline: boolean; messagesEnabled: boolean;
  quizBank: QuizBank; musicWaiting?: number;
};
export type DisplayNotice = Notice & { label: string; items: Pick<LineSnapshot, 'name' | 'quantity' | 'selected'>[] };

export type DisplayData = OrderService & {
  guestUrl: string; menu: Drink[]; menuVersion: number;
  screen: ScreenState; poll: GamePoll | null; quiz: PartyQuiz | null;
  settings: Settings; openUntil: string | null; notices: DisplayNotice[]; musicRequestsOpen: boolean;
  coup?: CoupSummary | null;
  mafia?: MafiaSummary | null;
  moments?: Moment[];
};
