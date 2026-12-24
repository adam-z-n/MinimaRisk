import type { Rules } from './types.ts';

/** Several unit types that can share a region. The prototype's rules. */
export const COMBINED_ARMS: Rules = {
  id: 'combined-arms',
  unitTypes: ['inf', 'arm', 'art', 'eng', 'rec'],
  ordersPerTurn: 3,
  lastTurn: 9,
  groupLimit: 10,
  reinforcements: { kind: 'land', per: 5 },
};
