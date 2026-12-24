// Plays the same seeded game through the prototype and the TypeScript engine, comparing every step.
// Results are compared as JSON text, so even the order of legal moves has to match.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { COMBINED_ARMS, createEngine, seeded, VANTRY } from '../src/engine/index.ts';
import type { Engine, GameState, Order } from '../src/engine/index.ts';

const Old = createRequire(import.meta.url)('../prototype/engine.js') as Omit<Engine, 'map' | 'rules'>;
const New = createEngine(VANTRY, COMBINED_ARMS);

const same = (a: unknown, b: unknown, what: string) => {
  const x = JSON.stringify(a);
  const y = JSON.stringify(b);
  if (x !== y) assert.fail(`${what} differs\nprototype: ${x}\nnew:       ${y}`);
};

/** 'computer' lets both computer players choose. 'random' picks any legal order, to reach odd positions. */
export function playBoth(seed: number, hard: boolean, player: 'computer' | 'random') {
  const [r1, r2, pick] = [seeded(seed), seeded(seed), seeded(seed + 1e6)];
  const a = Old.newGame(hard);
  const b = New.newGame(hard);
  let steps = 0;
  const check = (what: string) => {
    steps++;
    same(a, b, `game ${seed}, step ${steps}: state after ${what}`);
    same([...Old.supplied(a, 'p')], [...New.supplied(b, 'p')], 'supply');
  };
  const reinforce = () => {
    if (player === 'computer') same(Old.autoFeed(a), New.autoFeed(b), 'reinforcements');
    else
      for (const r of New.supplied(b, b.side)) {
        const types = New.feeds(b, r);
        same(Old.feeds(a, r), types, 'reinforcement choices');
        if (!types.length || pick() < 0.4) continue;
        const t = types[Math.floor(pick() * types.length)];
        Old.feed(a, r, t);
        New.feed(b, r, t);
      }
    check('reinforcing');
  };
  const next = (s: GameState, legal: Order[]): Order | null => {
    if (!s.orders) return null;
    if (player === 'random') return legal.length && pick() > 0.05 ? legal[Math.floor(pick() * legal.length)] : null;
    const x = Old.choose(a, 0.5, r1);
    same(x, New.choose(b, 0.5, r2), 'chosen order');
    return x;
  };

  check('setup');
  reinforce();
  while (!b.over) {
    assert.ok(steps < 1000, 'game never ends');
    const legal = New.allActions(b);
    same(Old.allActions(a), legal, `game ${seed}, step ${steps}: legal orders`);
    same(Old.score(a, a.side), New.score(b, b.side), 'score');
    const act = next(b, legal);
    if (act) {
      same(Old.apply(a, act, undefined, r1), New.apply(b, act, undefined, r2), 'order result');
      check(act.t);
    } else {
      Old.endTurn(a);
      New.endTurn(b);
      check('end of turn');
      if (!b.over) reinforce();
    }
  }
  return steps;
}
