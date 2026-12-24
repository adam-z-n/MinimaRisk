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
  names: Record<number, string>;
  edges: [number, number][];
  /** hold this when the last turn ends */
  goal: number;
  sources: Record<Side, number>;
  /** regions the player starts with; the enemy has the rest */
  playerStart: number[];
  forts: number[];
  mines: string[];
  setup: Record<Side, Record<number, Units>>;
  /** replaces some groups on Standard difficulty */
  standardSetup: Record<number, Units>;
}

/** 'land' gives 1 for every `per` supplied regions, carrying the remainder. */
export type ReinforcementRule = { kind: 'land'; per: number };

/** The settings that make one variation of the game. */
export interface Rules {
  id: string;
  unitTypes: UnitType[];
  ordersPerTurn: number;
  lastTurn: number;
  groupLimit: number;
  reinforcements: ReinforcementRule;
}
