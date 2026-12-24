// Plays full games to measure balance. Batches run side by side, each with its own seed,
// so results don't depend on how many run at once.
// usage: node tools/simulate.ts [classic] [small|medium|large] [seize] [depots] [planner games per level, default 6]
// Random boards change from game to game.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { BOARD_SIZES, CLASSIC, clone, COMBINED_ARMS, createEngine, gameRules, generateBoard, seeded, total, VANTRY } from '../src/engine/index.ts';
import type { BoardSize, Engine, GameMap, GameState, Order, OrderResult, Rng } from '../src/engine/index.ts';

const args = process.argv.slice(2);
const variation = args.includes('classic') ? CLASSIC : COMBINED_ARMS;
const victory = args.includes('seize') ? 'seize' : 'hold';
const size = args.find((a): a is BoardSize => a in BOARD_SIZES);
function engineFor(map: GameMap) {
  const rules = gameRules(variation, victory, map);
  if (args.includes('depots')) rules.reinforcements = { kind: 'depots' };
  return createEngine(map, rules);
}
let E: Engine = engineFor(VANTRY);
interface Batch { hard: boolean; label: string; planner: boolean; games: number; noise: number }

function check(s: GameState, ev?: OrderResult) {
  for (const r of Object.keys(s.a).map(Number)) {
    const g = s.a[r];
    const n = total(g.u);
    if (n < 1 || n > E.rules.groupLimit || s.own[r] !== g.s || Object.values(g.u).some((x) => !(x > 0)))
      throw Error('illegal board ' + JSON.stringify([ev, g]));
  }
  if (s.orders < 0 || s.pool.p < 0 || s.pool.e < 0) throw Error('negative orders or reinforcements');
}

/** Looks ahead by playing out the next turns a few times for each promising order. */
function plan(s: GameState, rng: Rng, rollouts = 5): Order | null {
  const base = E.score(s, 'p');
  const top: (Order | null)[] = E.allActions(s)
    .filter((a) => a.t !== 'scout')
    .map((a) => [(E.expected(s, a, 'p') - base) / a.cost, a] as const)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 6)
    .map((x) => x[1]);
  top.push(null);
  let bestValue = -1e9;
  let best: Order | null = null;
  for (const a of top) {
    let v = 0;
    for (let i = 0; i < rollouts; i++) {
      const x = clone(s);
      if (a) E.apply(x, a, undefined, rng);
      else {
        E.endTurn(x);
        E.autoFeed(x);
      }
      const stop = Math.min(E.rules.lastTurn + 1, s.turn + 2);
      let g = 0;
      while (!x.over && x.turn < stop && g++ < 40) {
        const q = x.orders > 0 ? E.choose(x, 0.5, rng) : null;
        if (q) E.apply(x, q, undefined, rng);
        else {
          E.endTurn(x);
          if (!x.over) E.autoFeed(x);
        }
      }
      v += Math.max(-70, Math.min(70, E.score(x, 'p')));
    }
    if (v > bestValue) {
      bestValue = v;
      best = a;
    }
  }
  return best;
}

function game({ hard, planner, noise }: Batch, rng: Rng, index: number) {
  if (size) E = engineFor(generateBoard(size, index + 1).map);
  const s = E.newGame(hard);
  E.autoFeed(s);
  const stats = { cut: 0, cutKill: 0, fed: 0 };
  let steps = 0;
  while (!s.over && steps++ < 900) {
    const a =
      s.orders < 1 ? null : s.side === 'p' && planner ? plan(s, rng) : E.choose(s, s.side === 'p' ? noise : 0.3, rng);
    if (a) {
      const ev = E.apply(s, a, undefined, rng);
      check(s, ev);
      if (ev.t === 'attack' && ev.win && ev.cut) stats.cutKill++;
    } else {
      E.endTurn(s);
      if (!s.over) stats.fed += E.autoFeed(s);
      const sup = { p: E.supplied(s, 'p'), e: E.supplied(s, 'e') };
      for (const r of Object.keys(s.a).map(Number)) if (!sup[s.a[r].s].has(r)) stats.cut++;
      check(s);
    }
  }
  if (!s.over) throw Error('game never ended');
  return { ...stats, ...s.over };
}

function run(b: Batch) {
  const rng = seeded(5);
  const g = Array.from({ length: b.games }, (_, i) => game(b, rng, i));
  const count = (f: (x: (typeof g)[0]) => boolean) => g.filter(f).length;
  const avg = (k: 'cut' | 'cutKill' | 'fed') => (g.reduce((n, x) => n + x[k], 0) / g.length).toFixed(1);
  return (
    `win ${count((x) => x.win)}/${b.games} (by source ${count((x) => x.win && x.why === 'source')}), ` +
    `lost home ${count((x) => !x.win && x.why === 'source')}, cut ${avg('cut')}, ` +
    `cut groups destroyed ${avg('cutKill')}, reinforced ${avg('fed')}`
  );
}

if (!isMainThread) parentPort!.postMessage(run(workerData));
else {
  const planned = Number(args.find((a) => /^\d+$/.test(a)) ?? 6);
  console.log(`${variation.id}, ${size ?? 'original'} board, goal: ${victory}, reinforcements by ${E.rules.reinforcements.kind}\n`);
  const batches: Batch[] = [false, true].flatMap((hard) => [
    { hard, label: 'one order ahead:', planner: false, games: 100, noise: 0.3 },
    { hard, label: 'careless:       ', planner: false, games: 100, noise: 4 },
    { hard, label: 'plans ahead:    ', planner: true, games: planned, noise: 0.3 },
  ]);
  const results: string[] = [];
  // slowest first, leaving a core free
  const queue = batches.map((_, i) => i).sort((a, b) => Number(batches[b].planner) - Number(batches[a].planner));
  const lane = async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
      const job = i;
      results[job] = await new Promise<string>((ok, fail) =>
        new Worker(new URL(import.meta.url), { workerData: batches[job], argv: args }).once('message', ok).once('error', fail),
      );
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(batches.length, availableParallelism() - 1)) }, lane));
  batches.forEach((b, i) => {
    if (i % 3 === 0) console.log((i ? '\n' : '') + (b.hard ? 'Hard' : 'Standard'));
    console.log(`  ${b.label} ${results[i]}`);
  });
}
