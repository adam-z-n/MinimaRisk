/** 'p' is the player, 'e' is the enemy. */
export type Side = 'p' | 'e';
export type UnitType = 'inf' | 'arm' | 'art' | 'eng' | 'rec';
export type Units = Partial<Record<UnitType, number>>;
export type Rng = () => number;

export interface Group {
  s: Side;
  u: Units;
  /** dug in */
  tr: boolean;
  /** visible to the other side */
  seen: boolean;
  /** unit types that have had their order this turn */
  done: Partial<Record<UnitType, boolean>>;
  /** reinforced this turn */
  fed: boolean;
}

/** Plain data, so a game can be saved as JSON. Same shape as the prototype's saves. */
export interface GameState {
  v: 2;
  turn: number;
  side: Side;
  /** orders left this turn */
  orders: number;
  own: Record<number, Side>;
  forts: Record<number, 1>;
  /** keyed by route, such as '11-15' */
  mines: Record<string, 1>;
  a: Record<number, Group>;
  pool: Record<Side, number>;
  carry: Record<Side, number>;
  over: { win: boolean; why: 'source' | 'time' } | null;
  hard: boolean;
}

export type OrderKind = 'move' | 'join' | 'take' | 'attack' | 'bomb' | 'dig' | 'fort' | 'scout';
export interface Order {
  t: OrderKind;
  from: number;
  to: number;
  cost: number;
  path?: number[];
  types?: UnitType[];
  /** how many armies go, in variations where groups can split */
  n?: number;
}

/** What happened when an order was carried out. */
export interface OrderResult extends Order {
  side: Side;
  u: Units;
  cleared?: boolean;
  found?: number[];
  hit?: number;
  A?: number;
  D?: number;
  ra?: number;
  rd?: number;
  win?: boolean;
  cut?: boolean;
  dn?: number;
  lossA?: number;
  lossD?: number;
  back?: number;
  gone?: 'trapped' | 'losses';
  lost?: boolean;
}

/** The parts of a map the rules need. How it is drawn lives in the UI. */
export interface GameMap {
  id: string;
  /** 'original' is the hand-made map */
  size: 'original' | 'small' | 'medium' | 'large';
  /** how long a game lasts when the goal is to hold the middle */
  turns: number;
  names: Record<number, string>;
  edges: [number, number][];
  /** hold this when the last turn ends */
  goal: number;
  sources: Record<Side, number>;
  /** regions the player starts with; the enemy has the rest */
  playerStart: number[];
  forts: number[];
  mines: string[];
  /** towns that bring reinforcements under the depots rule */
  depots: number[];
  setup: Record<Side, Record<number, Units>>;
  /** replaces some groups on Standard difficulty */
  standardSetup: Record<number, Units>;
}

/**
 * 'land' gives 1 for every `per` supplied regions, carrying the remainder.
 * 'depots' gives 1 for every depot town held in supply. Simulated only, not in the live game.
 */
export type ReinforcementRule = { kind: 'land'; per: number } | { kind: 'depots' };

/**
 * How the player wins.
 * 'hold': hold the goal when the last turn ends, or take the enemy's source.
 * 'seize': take the enemy's source before the turns run out.
 * Losing your own source loses at once in both.
 */
export type Victory = 'hold' | 'seize';

/** The settings that make one variation of the game. */
export interface Rules {
  id: string;
  /** one type makes every group plain armies */
  unitTypes: UnitType[];
  /** the player picks how many armies go. Needs a single unit type */
  splitGroups: boolean;
  /** enemy groups start unseen until scouted or fought */
  hiddenGroups: boolean;
  minefields: boolean;
  victory: Victory;
  /** armies added to the enemy's start; negative takes some away */
  enemyBonus: { standard: number; hard: number };
  ordersPerTurn: number;
  lastTurn: number;
  groupLimit: number;
  reinforcements: ReinforcementRule;
}
