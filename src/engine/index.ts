// Lifelines rules engine. No drawing code here, so games can be simulated without a screen.
import { createComputer } from './computer.ts';
import { createRules } from './rules.ts';
import type { GameMap, Rules } from './types.ts';

export * from './types.ts';
export * from './units.ts';
export { clone } from './rules.ts';
export { seeded } from './rng.ts';
export { gameRules } from './balance.ts';
export { BOARD_SIZES, generateBoard } from './generate.ts';
export type { Board, BoardSize, Point } from './generate.ts';
export { VANTRY } from './maps.ts';
export { CLASSIC, COMBINED_ARMS, VARIATIONS } from './variations.ts';

/** Rules and computer player for one map and variation. */
export function createEngine(map: GameMap, rules: Rules) {
  const R = createRules(map, rules);
  return { ...R, ...createComputer(R) };
}
export type Engine = ReturnType<typeof createEngine>;
