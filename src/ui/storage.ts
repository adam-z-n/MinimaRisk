import { VANTRY } from '../engine/index.ts';
import type { GameState } from '../engine/index.ts';
import type { Mode } from './draw.ts';

// same names as the prototype, so games in progress carry over
const GAME = 'lifelines-2';
const MODE = 'lifelines-1-mode';
const WELCOMED = GAME + '-seen';

// storage can be blocked, for example in some private windows
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* play on without saving */ } };

export const saveGame = (s: GameState) => set(GAME, JSON.stringify(s));
export function loadGame(): GameState | null {
  try {
    const s = JSON.parse(get(GAME) ?? 'null') as GameState | null;
    return s && s.v === 2 && s.a && s.own?.[VANTRY.goal] ? s : null;
  } catch {
    return null;
  }
}
export const loadMode = () => get(MODE) as Mode | null;
export const saveMode = (m: Mode) => set(MODE, m);
/** True once, the first time the game is opened. */
export function firstVisit() {
  if (get(WELCOMED)) return false;
  set(WELCOMED, '1');
  return true;
}
