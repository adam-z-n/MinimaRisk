import { COMBINED_ARMS, VANTRY, VARIATIONS } from '../engine/index.ts';
import type { Board, GameState, Rules, Victory } from '../engine/index.ts';
import type { Mode } from './draw.ts';

// same names as the prototype, so games in progress carry over
const GAME = 'lifelines-2';
const MODE = 'lifelines-1-mode';
const WELCOMED = GAME + '-seen';

// storage can be blocked, for example in some private windows
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* play on without saving */ } };

/** What is being played: enough to rebuild the engine and the drawing. */
export interface Setup {
  variation: Rules;
  victory: Victory;
  /** null for the hand-made map */
  board: Board | null;
}

/** Generated boards are saved whole, so changes to the generator can't alter a game in progress. */
export const saveGame = (s: GameState, { variation, victory, board }: Setup) =>
  set(GAME, JSON.stringify({ ...s, variation: variation.id, victory, board }));

type Saved = GameState & { variation?: string; victory?: Victory; board?: Board | null };
/** Older saves have only the state, or no goal or board. They fall back to the original game. */
export function loadGame(): { state: GameState; setup: Setup } | null {
  try {
    const s = JSON.parse(get(GAME) ?? 'null') as Saved | null;
    if (!s || s.v !== 2 || !s.a) return null;
    const { variation = COMBINED_ARMS.id, victory = 'hold', board = null, ...state } = s;
    const rules = VARIATIONS.find((r) => r.id === variation);
    const map = board ? board.map : VANTRY;
    if (!rules || !state.own?.[map.goal]) return null;
    return { state, setup: { variation: rules, victory, board } };
  } catch {
    return null;
  }
}
export const loadMode = () => get(MODE) as Mode | null;
/** null follows the phone's setting */
export function saveMode(m: Mode | null) {
  if (m) set(MODE, m);
  else try { localStorage.removeItem(MODE); } catch { /* nothing saved */ }
}
/** True once, the first time the game is opened. */
export function firstVisit() {
  if (get(WELCOMED)) return false;
  set(WELCOMED, '1');
  return true;
}
