import type { GameMap, GameState, Group, Order, OrderResult, Rng, Rules, Side, Units, UnitType } from './types.ts';
import { defeatLoss, detachment, fresh, holdStrength, kinds, lose, mix, PRICE, total } from './units.ts';

export const other = (s: Side): Side => (s === 'p' ? 'e' : 'p');
const routeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export const clone = (s: GameState): GameState => ({
  ...s,
  own: { ...s.own },
  forts: { ...s.forts },
  mines: { ...s.mines },
  pool: { ...s.pool },
  carry: { ...s.carry },
  a: Object.fromEntries(Object.entries(s.a).map(([k, g]) => [k, { ...g, u: { ...g.u }, done: { ...g.done } }])),
});

/** Regions that hold a group, in number order. */
export const occupied = (s: GameState) => Object.keys(s.a).map(Number);

/** The rules for one map and one set of settings. */
export function createRules(map: GameMap, rules: Rules) {
  const { sources, goal } = map;
  if (rules.splitGroups && rules.unitTypes.length !== 1) throw Error('Splitting groups needs a single unit type');
  /** Starting units, as plain armies of the same strength when there is one type. */
  const enlist = (u: Units): Units => (rules.unitTypes.length === 1 ? { [rules.unitTypes[0]]: total(u) } : { ...u });
  const regions = Object.keys(map.names).map(Number);
  const near: Record<number, number[]> = {};
  for (const i of regions) near[i] = [];
  for (const [a, b] of map.edges) {
    near[a].push(b);
    near[b].push(a);
  }

  /** Steps from a region to every other. */
  function distancesFrom(start: number) {
    const dist: Record<number, number> = { [start]: 0 };
    const queue = [start];
    while (queue.length) {
      const x = queue.shift()!;
      for (const y of near[x])
        if (!(y in dist)) {
          dist[y] = dist[x] + 1;
          queue.push(y);
        }
    }
    return dist;
  }
  const goalDistance = distancesFrom(goal);
  const sourceDistance = { p: distancesFrom(sources.p), e: distancesFrom(sources.e) };

  function newGame(hard = false): GameState {
    const s: GameState = {
      v: 2, turn: 1, side: 'p', orders: rules.ordersPerTurn, own: {},
      // a fort on the source the player has to take would make it close to impossible
      forts: Object.fromEntries(
        map.forts.filter((r) => rules.victory === 'hold' || r !== sources.e).map((r) => [r, 1]),
      ),
      mines: Object.fromEntries((rules.minefields ? map.mines : []).map((m) => [m, 1])),
      a: {}, pool: { p: 0, e: 0 }, carry: { p: 0, e: 0 }, over: null, hard,
    };
    for (const i of regions) s.own[i] = map.playerStart.includes(i) ? 'p' : 'e';
    for (const k of ['p', 'e'] as const)
      for (const r of Object.keys(map.setup[k]).map(Number)) {
        const u = (!hard && map.standardSetup[r]) || map.setup[k][r];
        s.a[r] = { s: k, u: enlist(u), tr: false, seen: k === 'p' || !rules.hiddenGroups, done: {}, fed: false };
      }
    adjustEnemy(s, hard ? rules.enemyBonus.hard : rules.enemyBonus.standard);
    income(s);
    return s;
  }

  /** Spreads extra armies over the enemy's groups, nearest the goal first, or thins out the largest. */
  function adjustEnemy(s: GameState, bonus: number) {
    const enemy = occupied(s).filter((r) => s.a[r].s === 'e').sort((x, y) => goalDistance[x] - goalDistance[y] || x - y);
    const largest = (r: number) => kinds(s.a[r].u).sort((x, y) => s.a[r].u[y]! - s.a[r].u[x]!)[0];
    for (let left = bonus, i = 0; left > 0 && i < 100; i++) {
      const r = enemy[i % enemy.length];
      if (total(s.a[r].u) >= rules.groupLimit) continue;
      s.a[r].u[largest(r)]!++;
      left--;
    }
    for (let left = -bonus; left > 0; left--) {
      const r = [...enemy].sort((x, y) => total(s.a[y].u) - total(s.a[x].u))[0];
      if (total(s.a[r].u) > 1) s.a[r].u[largest(r)]!--;
    }
  }

  /** Every region linked to its side's source through that side's land. */
  function supplied(s: GameState, k: Side) {
    const out = new Set<number>();
    if (s.own[sources[k]] !== k) return out;
    const queue = [sources[k]];
    out.add(sources[k]);
    while (queue.length)
      for (const y of near[queue.pop()!])
        if (s.own[y] === k && !out.has(y)) {
          out.add(y);
          queue.push(y);
        }
    return out;
  }

  /** Attacking strength of the chosen types. Armor alone attacks forts at -1. */
  function atk(s: GameState, from: number, to: number, types?: UnitType[], n?: number) {
    const u = detachment(s.a[from].u, types || kinds(s.a[from].u), n);
    return total(u) + mix(u) - (s.forts[to] && kinds(u).every((t) => t === 'arm') ? 1 : 0);
  }

  /** Defending strength, with trench and fort. */
  function def(s: GameState, r: number, sup?: Set<number>) {
    const g = s.a[r];
    return holdStrength(g.u, (sup || supplied(s, g.s)).has(r)) + (s.forts[r] ? 2 : 0) + (g.tr ? 1 : 0);
  }

  /**
   * Legal orders for the chosen unit types in a region. Where groups can split,
   * `count` is how many armies go; leave it out to send them all.
   */
  function actions(s: GameState, from: number, chosen?: UnitType[], sup?: Set<number>, count?: number): Order[] {
    const g = s.a[from];
    const out: Order[] = [];
    if (!g || g.s !== s.side || s.orders < 1 || s.over) return out;
    const can = fresh(g);
    if (!can.length) return out;
    if (!g.tr) out.push({ t: 'dig', from, to: from, cost: 1 });
    if (!(sup || supplied(s, g.s)).has(from)) return out; // cut off: dig in, nothing else
    const types = (chosen || can).filter((t) => can.includes(t));
    if (!types.length) return out;

    const n = rules.splitGroups ? Math.max(1, Math.min(count ?? Infinity, total(g.u))) : undefined;
    const u = detachment(g.u, types, n);
    const only = (t: UnitType) => types.every((x) => x === t);
    const best: Record<number, Order> = {};
    const add = (to: number, path: number[]) => {
      let cost = 1;
      if (!u.eng) for (let i = 1; i < path.length; i++) if (s.mines[routeKey(path[i - 1], path[i])]) cost = 2;
      const d = s.a[to];
      let t: Order['t'];
      if (s.own[to] === g.s) {
        if (d && total(d.u) + total(u) > rules.groupLimit) return;
        t = d ? 'join' : 'move';
      } else if (only('rec')) return;
      else if (!d) t = 'take';
      else if (only('art')) {
        if (path.length > 2) return;
        t = 'bomb';
        cost = 1;
      } else t = 'attack';
      if (cost > s.orders) return;
      if (!best[to] || best[to].cost > cost) best[to] = { t, from, to, cost, path, types, ...(n && { n }) };
    };
    for (const x of near[from]) {
      add(x, [from, x]);
      if (only('arm') && s.own[x] === g.s) for (const y of near[x]) if (y !== from) add(y, [from, x, y]);
    }
    out.push(...Object.values(best));
    if (can.includes('eng') && !s.forts[from]) out.push({ t: 'fort', from, to: from, cost: 1 });
    if (can.includes('rec')) out.push({ t: 'scout', from, to: from, cost: 1 });
    return out;
  }

  /** Every legal order for the side to play, over every choice of unit types or number of armies. */
  function allActions(s: GameState): Order[] {
    const sup = supplied(s, s.side);
    const out: Order[] = [];
    for (const r of occupied(s)) {
      const g = s.a[r];
      if (g.s !== s.side) continue;
      const f = fresh(g);
      if (rules.splitGroups) {
        for (let n = f.length ? total(g.u) : 0; n > 0; n--)
          for (const x of actions(s, r, f, sup, n)) if (x.types || n === 1) out.push(x);
        continue;
      }
      for (let m = 1; m < 1 << f.length; m++) {
        const types = f.filter((_, i) => (m >> i) & 1);
        // orders without types are the same for every choice, so keep them once
        for (const x of actions(s, r, types, sup)) if (x.types || m === 1) out.push(x);
      }
    }
    return out;
  }

  function capture(s: GameState, r: number, k: Side) {
    if (s.own[r] !== k) {
      s.own[r] = k;
      delete s.forts[r];
    }
  }

  /** Where a beaten group of n falls back to: empty land first, then nearest its source. */
  function retreatTo(s: GameState, r: number, k: Side, n: number): number | undefined {
    const sup = supplied(s, k);
    return near[r]
      .filter((x) => s.own[x] === k && sup.has(x) && (!s.a[x] || total(s.a[x].u) + n <= rules.groupLimit))
      .sort((x, y) => (s.a[x] ? 1 : 0) - (s.a[y] ? 1 : 0) || sourceDistance[k][x] - sourceDistance[k][y])[0];
  }

  function put(s: GameState, r: number, k: Side, u: Units, done: boolean, seen: boolean) {
    const d = s.a[r];
    const types = Object.keys(u) as UnitType[];
    if (d) {
      for (const t of types) {
        d.u[t] = (d.u[t] || 0) + u[t]!;
        if (done) d.done[t] = true;
      }
      d.seen = d.seen || seen;
    } else {
      const spent: Group['done'] = done ? Object.fromEntries(types.map((t) => [t, true])) : {};
      s.a[r] = { s: k, u, tr: false, seen, done: spent, fed: false };
    }
  }

  /** Takes the units an order sends out of their region. */
  function split(s: GameState, from: number, types: UnitType[], n?: number): Units {
    const g = s.a[from];
    const u: Units = {};
    for (const t of types)
      if (g.u[t]) {
        u[t] = Math.min(n ?? Infinity, g.u[t]!);
        g.u[t] = g.u[t]! - u[t]!;
        if (!g.u[t]) delete g.u[t];
      }
    if (!kinds(g.u).length) delete s.a[from];
    return u;
  }

  /**
   * Carries out an order, changing the state. `force` picks an outcome instead of rolling,
   * which the computer uses to weigh its options.
   */
  function apply(s: GameState, act: Order, force?: 'win' | 'loss', rng: Rng = Math.random): OrderResult {
    const g = s.a[act.from];
    const k = g.s;
    const ev: OrderResult = { ...act, side: k, u: detachment(g.u, act.types || kinds(g.u), act.n) };
    s.orders -= act.cost;
    const path = act.path || [];
    if (act.types?.includes('eng'))
      for (let i = 1; i < path.length; i++) {
        const m = routeKey(path[i - 1], path[i]);
        if (s.mines[m]) {
          delete s.mines[m];
          ev.cleared = true;
        }
      }

    switch (act.t) {
      case 'dig':
        g.tr = true;
        for (const t of kinds(g.u)) g.done[t] = true;
        break;
      case 'fort':
        s.forts[act.from] = 1;
        g.done.eng = true;
        break;
      case 'scout': {
        g.done.rec = true;
        ev.found = [];
        const inRange = new Set(near[act.from]);
        for (const x of near[act.from]) for (const y of near[x]) inRange.add(y);
        for (const r of inRange) {
          const d = s.a[r];
          if (d && d.s !== k && !d.seen) {
            d.seen = true;
            ev.found.push(r);
          }
        }
        break;
      }
      case 'bomb': {
        g.done.art = true;
        const d = s.a[act.to];
        const h = force ? (force === 'win' ? 2 : 1) : rng() < 0.5 ? 2 : 1;
        ev.hit = Math.min(h, total(d.u) - 1);
        lose(d.u, ev.hit);
        d.seen = true;
        break;
      }
      case 'attack':
        fight(s, act, ev, force, rng);
        break;
      default: {
        const seen = g.seen;
        const u = split(s, act.from, act.types!, act.n);
        if (act.t === 'take') capture(s, act.to, k);
        put(s, act.to, k, u, true, seen);
      }
    }

    if (s.own[sources.p] === 'e') s.over = { win: false, why: 'source' };
    if (s.own[sources.e] === 'p') s.over = { win: true, why: 'source' };
    return ev;
  }

  function fight(s: GameState, act: Order, ev: OrderResult, force: 'win' | 'loss' | undefined, rng: Rng) {
    const g = s.a[act.from];
    const d = s.a[act.to];
    const k = g.s;
    const cut = !supplied(s, d.s).has(act.to);
    const A = atk(s, act.from, act.to, act.types, act.n);
    const D = def(s, act.to);
    let ra: number | undefined;
    let rd: number | undefined;
    let win: boolean;
    if (force) win = force === 'win';
    else {
      ra = Math.floor(rng() * 3);
      rd = Math.floor(rng() * 3);
      win = A + ra > D + rd;
    }
    Object.assign(ev, { A, D, ra, rd, win, cut, dn: total(d.u) });
    d.seen = true;
    g.seen = true;
    const u = split(s, act.from, act.types!, act.n);

    if (win) {
      delete s.a[act.to];
      capture(s, act.to, k);
      if (total(u) > 1) lose(u, 1);
      put(s, act.to, k, u, true, true);
      ev.lossD = Math.min(total(d.u), defeatLoss(d.u));
      lose(d.u, ev.lossD);
      const n = total(d.u);
      const back = n > 0 ? retreatTo(s, act.to, d.s, n) : undefined;
      if (back) {
        put(s, back, d.s, d.u, false, true);
        ev.back = back;
      } else ev.gone = n > 0 ? 'trapped' : 'losses';
    } else {
      ev.lossA = Math.min(total(u), defeatLoss(u));
      lose(u, ev.lossA);
      if (total(d.u) > 1) lose(d.u, 1);
      if (total(u)) put(s, act.from, k, u, true, true);
      else ev.lost = true;
    }
  }

  /** Adds this turn's reinforcements for the side to play. */
  function income(s: GameState) {
    const k = s.side;
    const sup = supplied(s, k);
    if (rules.reinforcements.kind === 'depots') {
      const n = map.depots.filter((r) => sup.has(r)).length;
      s.pool[k] += n;
      return n;
    }
    const { per } = rules.reinforcements;
    const c = s.carry[k] + sup.size;
    const n = Math.floor(c / per);
    s.carry[k] = c % per;
    s.pool[k] += n;
    return n;
  }

  /** Unit types the side to play could add in a region now. */
  function feeds(s: GameState, r: number, sup?: Set<number>): UnitType[] {
    const k = s.side;
    const g = s.a[r];
    if (s.over || s.own[r] !== k || !(sup || supplied(s, k)).has(r)) return [];
    const atSource = r === sources[k];
    if (g ? g.fed || total(g.u) >= rules.groupLimit : !atSource) return [];
    return (atSource ? rules.unitTypes : kinds(g.u)).filter((t) => PRICE[t] <= s.pool[k]);
  }

  function feed(s: GameState, r: number, t: UnitType) {
    const k = s.side;
    s.pool[k] -= PRICE[t];
    if (s.a[r]) s.a[r].u[t] = (s.a[r].u[t] || 0) + 1;
    else s.a[r] = { s: k, u: { [t]: 1 }, tr: false, seen: k === 'p' || !rules.hiddenGroups, done: {}, fed: false };
    s.a[r].fed = true;
  }

  function endTurn(s: GameState) {
    for (const r of occupied(s)) {
      s.a[r].done = {};
      s.a[r].fed = false;
    }
    if (s.side === 'p') s.side = 'e';
    else {
      if (s.turn >= rules.lastTurn && !s.over) s.over = { win: rules.victory === 'hold' && s.own[goal] === 'p', why: 'time' };
      else s.turn++;
      s.side = 'p';
    }
    s.orders = rules.ordersPerTurn;
    if (!s.over) income(s);
  }

  return {
    map, rules, regions, near, goalDistance, sourceDistance,
    newGame, supplied, atk, def, actions, allActions, apply, income, feeds, feed, endTurn,
  };
}

export type RulesEngine = ReturnType<typeof createRules>;
