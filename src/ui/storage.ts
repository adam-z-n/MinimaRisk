import { COMBINED_ARMS, VANTRY, VARIATIONS } from '../engine/index.ts';
import type { GameState, Rules } from '../engine/index.ts';
import type { Mode } from './draw.ts';

// same names as the prototype, so games in progress carry over
const GAME = 'lifelines-2';
const MODE = 'lifelines-1-mode';
const WELCOMED = GAME + '-seen';

// storage can be blocked, for example in some private windows
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* play on without saving */ } };

/** Saves the game with its variation. Older saves have none, and are Combined Arms. */
export const saveGame = (s: GameState, rules: Rules) => set(GAME, JSON.stringify({ ...s, variation: rules.id }));
export function loadGame(): { state: GameState; rules: Rules } | null {
  try {
    const s = JSON.parse(get(GAME) ?? 'null') as (GameState & { variation?: string }) | null;
    if (!s || s.v !== 2 || !s.a || !s.own?.[VANTRY.goal]) return null;
    const { variation = COMBINED_ARMS.id, ...state } = s;
    const rules = VARIATIONS.find((r) => r.id === variation);
    return rules ? { state, rules } : null;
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
