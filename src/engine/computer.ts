import type { GameState, Order, Rng, Side, UnitType } from './types.ts';
import { clone, occupied, other, type RulesEngine } from './rules.ts';
import { frail, kinds, mix, odds, total } from './units.ts';

const VALUE: Record<UnitType, number> = { inf: 1, arm: 1.3, art: 1.35, eng: 0.95, rec: 0.8 };

/** The computer player: scores the likely result of every legal order and takes the best. */
export function createComputer(R: RulesEngine) {
  const { goal, sources } = R.map;
  const holding = R.rules.victory === 'hold';
  /** Where each side's fighting groups should gather. */
  const heading = { p: holding ? R.goalDistance : R.sourceDistance.e, e: R.goalDistance };
  const depots = R.rules.reinforcements.kind === 'depots' ? R.map.depots : [];

  /** How good the position looks for side k. */
  function score(s: GameState, k: Side) {
    if (s.over) return s.over.win === (k === 'p') ? 500 : -500;
    const sup = { p: R.supplied(s, 'p'), e: R.supplied(s, 'e') };
    let v = 0;
    for (const r of occupied(s)) {
      const g = s.a[r];
      const sign = g.s === k ? 1 : -1;
      const on = sup[g.s].has(r);
      const n = total(g.u);
      let worth = 0;
      for (const t of Object.keys(g.u) as UnitType[]) worth += g.u[t]! * VALUE[t];
      v += sign * (worth + 0.5 + mix(g.u) * 0.6) * (on ? 1 : 0.5);
      // fighting groups should be near the goal
      const pull = frail(g.u) || kinds(g.u).every((t) => t === 'eng') ? 0.05 : 0.1 + 0.03 * n;
      v -= sign * pull * heading[g.s][r];
      if (g.tr) v += sign * 0.35;
      // the most dangerous attack it faces
      let worst = 0;
      const D = R.def(s, r, sup[g.s]);
      for (const x of R.near[r]) {
        const b = s.a[x];
        if (b && b.s !== g.s && sup[b.s].has(x) && !frail(b.u)) worst = Math.max(worst, odds(R.atk(s, x, r) - D));
      }
      v -= sign * worst * (2 + (on ? 0.45 : 1) * n) * (g.s === k ? 0.55 : 0.22);
    }
    for (const i of R.regions) {
      const sign = s.own[i] === k ? 1 : -1;
      v += sign * (sup[s.own[i]].has(i) ? 0.4 : -0.1);
      if (s.forts[i]) v += sign * 0.5;
    }
    for (const i of depots) if (sup[s.own[i]].has(i)) v += (s.own[i] === k ? 1 : -1) * 1.5;
    v += (s.pool[k] - s.pool[other(k)]) * 0.7;
    if (holding) {
      const g = s.own[goal] === k ? 1 : -1;
      v += g * (5 + s.turn * 1.1);
      if (!s.a[goal]) v -= g * 3;
    }
    // an empty source next to an enemy is nearly lost
    for (const q of ['p', 'e'] as const)
      if (!s.a[sources[q]])
        for (const x of R.near[sources[q]]) {
          const b = s.a[x];
          if (b && b.s !== q && sup[b.s].has(x) && kinds(b.u).some((t) => t !== 'rec')) v -= (q === k ? 1 : -1) * 40;
        }
    return v;
  }

  /** Average score after an order, weighing each outcome by its chance. */
  function expected(s: GameState, act: Order, k: Side) {
    const run = (f?: 'win' | 'loss') => {
      const c = clone(s);
      R.apply(c, act, f);
      return score(c, k);
    };
    if (act.t === 'attack') {
      const p = odds(R.atk(s, act.from, act.to, act.types, act.n) - R.def(s, act.to));
      return (p ? p * run('win') : 0) + (p < 1 ? (1 - p) * run('loss') : 0);
    }
    if (act.t === 'bomb') return (run('win') + run('loss')) / 2;
    return run();
  }

  /** The best order, or null to stop. `noise` makes play less predictable. */
  function choose(s: GameState, noise = 0, rng: Rng = Math.random): Order | null {
    const k = s.side;
    const base = score(s, k);
    let best: Order | null = null;
    let bestValue = base + 0.05;
    for (const act of R.allActions(s)) {
      if (act.t === 'scout') continue;
      const v = base + (expected(s, act, k) - base) / act.cost + rng() * noise;
      if (v > bestValue) {
        bestValue = v;
        best = act;
      }
    }
    return best;
  }

  /** Spends the side's reinforcements one at a time where they help most. */
  function autoFeed(s: GameState) {
    for (let n = 0; ; n++) {
      const sup = R.supplied(s, s.side);
      let best: [number, UnitType] | null = null;
      let bestValue = -1e9;
      for (const r of sup)
        for (const t of R.feeds(s, r, sup)) {
          const c = clone(s);
          R.feed(c, r, t);
          const v = score(c, s.side);
          if (v > bestValue) {
            bestValue = v;
            best = [r, t];
          }
        }
      if (!best) return n;
      R.feed(s, ...best);
    }
  }

  return { score, expected, choose, autoFeed };
}
