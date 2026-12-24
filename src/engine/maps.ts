import type { GameMap } from './types.ts';

const ROUTES =
  '1-2 1-3 1-4 1-5 2-4 2-7 4-5 3-5 3-6 6-11 7-10 10-12 7-25 12-25 4-8 5-9 6-9 8-10 9-14 9-11 11-15 12-16 14-17 14-15 13-14 10-13 13-16 8-13 8-9 15-18 15-17 16-17 16-19 16-20 17-20 17-21 18-21 18-23 19-20 19-24 20-22 20-24 21-22 21-23 22-23 22-24';

/** The prototype's hand-made map of 25 regions. */
export const VANTRY: GameMap = {
  id: 'vantry-25',
  size: 'original',
  turns: 9,
  names: {
    1: 'Corvane', 2: 'Aldern', 3: 'Brask', 4: 'Sorrel', 5: 'Highmoor',
    6: 'Kestrel', 7: 'Dunmere', 8: 'Marrow', 9: 'Vantry', 10: 'Fenwick',
    11: 'Eastlock', 12: 'Ostrand', 13: 'Pell Gap', 14: 'Tessel', 15: 'Redoubt',
    16: 'Millrace', 17: 'Coombe', 18: 'Larkhill', 19: 'Wexley', 20: 'Holt',
    21: 'Ferris', 22: 'Harrow', 23: 'Quay', 24: 'Saltern', 25: 'Thornby',
  },
  edges: ROUTES.split(' ').map((r) => r.split('-').map(Number) as [number, number]),
  goal: 9,
  sources: { p: 22, e: 1 },
  playerStart: [15, 16, 17, 18, 19, 20, 21, 22, 23, 24],
  forts: [1, 15],
  mines: ['11-15', '12-16', '14-17'],
  depots: [1, 10, 11, 16, 22],
  setup: {
    p: {
      15: { inf: 5 }, 16: { inf: 5 }, 17: { art: 3 }, 18: { arm: 6 },
      19: { inf: 3 }, 20: { arm: 4 }, 21: { rec: 1 }, 22: { eng: 2 },
    },
    e: {
      1: { inf: 4 }, 5: { arm: 5 }, 9: { inf: 4 }, 10: { art: 2 },
      11: { inf: 3 }, 12: { arm: 4 }, 13: { inf: 3 }, 14: { inf: 3 },
    },
  },
  standardSetup: { 5: { arm: 3 }, 12: { arm: 3 }, 13: { inf: 2 }, 14: { inf: 2 } },
};
