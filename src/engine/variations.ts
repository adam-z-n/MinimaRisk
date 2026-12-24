import type { Rules } from './types.ts';

/** Several unit types that can share a region. The prototype's rules. */
export const COMBINED_ARMS: Rules = {
  id: 'combined-arms',
  unitTypes: ['inf', 'arm', 'art', 'eng', 'rec'],
  splitGroups: false,
  hiddenGroups: true,
  minefields: true,
  victory: 'hold',
  enemyBonus: { standard: 0, hard: 0 },
  ordersPerTurn: 3,
  lastTurn: 9,
  groupLimit: 10,
  reinforcements: { kind: 'land', per: 5 },
};

/** One army type, closer to classic Risk, with supply lines kept. */
export const CLASSIC: Rules = {
  id: 'classic',
  unitTypes: ['inf'],
  splitGroups: true,
  hiddenGroups: false,
  minefields: false,
  victory: 'hold',
  enemyBonus: { standard: 0, hard: 0 },
  ordersPerTurn: 3,
  lastTurn: 9,
  groupLimit: 10,
  reinforcements: { kind: 'land', per: 5 },
};

export const VARIATIONS = [COMBINED_ARMS, CLASSIC];
