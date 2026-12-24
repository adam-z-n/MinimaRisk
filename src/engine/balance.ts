import type { GameMap, Rules, Victory } from './types.ts';

/** Extra turns to reach the enemy's source, which is further away than the middle. */
const SEIZE_EXTRA_TURNS = 3;

/**
 * Tuned with tools/simulate.ts so a player who looks one order ahead wins about 1 game in 4 on Standard
 * and 1 in 7 on Hard. Hard also starts from stronger enemy groups, so its numbers here can be lower.
 *
 * Armies added to the enemy's start (or taken away, if negative), as [Standard, Hard].
 */
type Table = Record<string, Record<Victory, Record<GameMap['size'], [number, number]>>>;
export const ENEMY_BONUS: Table = {
  'combined-arms': {
    hold: { original: [0, 0], small: [5, 6], medium: [6, 4], large: [-1, 0] },
    seize: { original: [-3, 0], small: [5, 6], medium: [4, 2], large: [-3, -3] },
  },
  classic: {
    hold: { original: [6, 3], small: [5, 6], medium: [7, 5], large: [4, 2] },
    seize: { original: [8, 9], small: [7, 9], medium: [11, 10], large: [8, 5] },
  },
};

/** The full settings for a game: a variation, how to win, and the balance for this board. */
export function gameRules(variation: Rules, victory: Victory, map: GameMap): Rules {
  const [standard, hard] = ENEMY_BONUS[variation.id][victory][map.size];
  return {
    ...variation,
    victory,
    lastTurn: map.turns + (victory === 'seize' ? SEIZE_EXTRA_TURNS : 0),
    enemyBonus: { standard, hard },
  };
}
