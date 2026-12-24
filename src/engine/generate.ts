import type { GameMap, Rng, Side, Units } from './types.ts';
import { seeded } from './rng.ts';

// Builds a random board from a seed. The same seed and size always give the same board.
// Regions are the cells around scattered points, so they always fit together.

export type Point = [x: number, y: number];
export type BoardSize = 'small' | 'medium' | 'large';

/** A map with the geometry a screen needs to draw it. Plain data, so it can be saved with a game. */
export interface Board {
  map: GameMap;
  /** the town in each region */
  towns: Record<number, Point>;
  /** the corners of each region, in order */
  cells: Record<number, Point[]>;
}

/** The board's edges, in the same units as the hand-made map. */
const LEFT = 7, RIGHT = 383, TOP = 100, BOTTOM = 690, CORNER = 22;

interface Plan {
  regions: number;
  playerRegions: number;
  turns: number;
  mines: number;
  /** closest two towns may be */
  spacing: number;
  /** strongest groups first; the first few stand on the border */
  player: Units[];
  /** the group at the player's source */
  playerHome: Units;
  /** [on Hard, on Standard] */
  enemy: [Units, Units][];
  enemyHome: Units;
  enemyGoal: Units;
}

export const BOARD_SIZES: Record<BoardSize, Plan> = {
  small: {
    regions: 15, playerRegions: 6, turns: 7, mines: 2, spacing: 66,
    player: [{ inf: 4 }, { inf: 4 }, { arm: 4 }, { art: 2 }, { rec: 1 }], playerHome: { eng: 2 },
    enemy: [[{ inf: 3 }, { inf: 2 }], [{ inf: 2 }, { inf: 2 }], [{ arm: 3 }, { arm: 2 }], [{ art: 2 }, { art: 2 }]],
    enemyHome: { inf: 3 }, enemyGoal: { inf: 3 },
  },
  medium: {
    regions: 25, playerRegions: 10, turns: 9, mines: 3, spacing: 58,
    player: [{ inf: 5 }, { inf: 5 }, { inf: 3 }, { art: 3 }, { arm: 6 }, { arm: 4 }, { rec: 1 }], playerHome: { eng: 2 },
    enemy: [
      [{ inf: 3 }, { inf: 2 }], [{ inf: 3 }, { inf: 2 }], [{ arm: 4 }, { arm: 3 }], [{ inf: 3 }, { inf: 3 }],
      [{ arm: 5 }, { arm: 3 }], [{ art: 2 }, { art: 2 }],
    ],
    enemyHome: { inf: 4 }, enemyGoal: { inf: 4 },
  },
  large: {
    regions: 35, playerRegions: 14, turns: 11, mines: 4, spacing: 52,
    player: [{ inf: 5 }, { inf: 5 }, { inf: 4 }, { arm: 4 }, { art: 3 }, { arm: 6 }, { inf: 3 }, { arm: 3 }, { rec: 1 }],
    playerHome: { eng: 2 },
    enemy: [
      [{ inf: 3 }, { inf: 2 }], [{ inf: 3 }, { inf: 2 }], [{ arm: 4 }, { arm: 3 }], [{ inf: 3 }, { inf: 3 }],
      [{ inf: 3 }, { inf: 2 }], [{ arm: 5 }, { arm: 4 }], [{ art: 2 }, { art: 2 }], [{ arm: 4 }, { arm: 3 }],
    ],
    enemyHome: { inf: 4 }, enemyGoal: { inf: 5 },
  },
};

const NAMES =
  'Aldern Ashby Barrow Blackmere Brask Calder Carrick Coldwell Coombe Corvane Cresswell Dunmere Eastlock Elmsford Fallow Farrant Fenwick Ferris Garrick Greyholm Hallam Harrow Hatherly Highmoor Holt Ironbridge Kestrel Kingsley Langford Larkhill Lorne Marrow Merrow Millrace Norwood Oakhurst Ostrand Penhale Quay Ravensby Redoubt Rookwood Saltern Selwick Sorrel Stanmere Tarrant Tessel Thornby Trevane Underhill Vantry Wexley Whitcombe Winslow Yarrow'.split(' ');

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The board's outline: a rectangle with rounded corners. */
const OUTLINE: Point[] = [
  [RIGHT - CORNER, TOP + CORNER, -90], [RIGHT - CORNER, BOTTOM - CORNER, 0],
  [LEFT + CORNER, BOTTOM - CORNER, 90], [LEFT + CORNER, TOP + CORNER, 180],
].flatMap(([x, y, from]) =>
  [0, 30, 60, 90].map((d): Point => {
    const a = ((from + d) * Math.PI) / 180;
    return [x + CORNER * Math.cos(a), y + CORNER * Math.sin(a)];
  }),
);

/** A corner of a cell, and which neighbor lies across the edge that starts there (-1 for none). */
interface Corner { at: Point; across: number }

/** The part of the board closer to point i than to any other. */
function cellAround(points: Point[], i: number): Corner[] {
  let cell: Corner[] = OUTLINE.map((at) => ({ at, across: -1 }));
  const p = points[i];
  points.forEach((q, j) => {
    if (j === i || !cell.length) return;
    const nx = q[0] - p[0];
    const ny = q[1] - p[1];
    const limit = (q[0] ** 2 + q[1] ** 2 - p[0] ** 2 - p[1] ** 2) / 2;
    const beyond = ([x, y]: Point) => x * nx + y * ny - limit; // above 0 is closer to q
    const next: Corner[] = [];
    cell.forEach((a, k) => {
      const b = cell[(k + 1) % cell.length];
      const da = beyond(a.at);
      const db = beyond(b.at);
      if (da <= 0) next.push(a);
      if (da <= 0 !== db <= 0) {
        const t = da / (da - db);
        const at: Point = [a.at[0] + t * (b.at[0] - a.at[0]), a.at[1] + t * (b.at[1] - a.at[1])];
        next.push({ at, across: da <= 0 ? j : a.across });
      }
    });
    cell = next;
  });
  return cell;
}

function center(cell: Corner[]): Point {
  let area = 0, x = 0, y = 0;
  cell.forEach(({ at: [x1, y1] }, i) => {
    const [x2, y2] = cell[(i + 1) % cell.length].at;
    const c = x1 * y2 - x2 * y1;
    area += c;
    x += (x1 + x2) * c;
    y += (y1 + y2) * c;
  });
  return [x / (3 * area), y / (3 * area)];
}

/** How far a town is from the nearest edge of its region. */
const roomAround = ([x, y]: Point, cell: Corner[]) =>
  Math.min(
    ...cell.map(({ at: [x1, y1] }, i) => {
      const [x2, y2] = cell[(i + 1) % cell.length].at;
      return ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) / Math.hypot(x2 - x1, y2 - y1);
    }),
  );

/** True if the straight line between two towns goes through their shared border, clear of its ends. */
function crosses(a: Point, b: Point, from: Point, to: Point) {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const s1 = side(a, b, from);
  const s2 = side(a, b, to);
  if (s1 * s2 >= 0) return false;
  const t = s1 / (s1 - s2);
  const length = distance(from, to);
  return t * length > 5 && (1 - t) * length > 5;
}

type Edge = [number, number];

/** Steps from a region to those it can reach, optionally only through some regions. */
function reach(edges: Edge[], start: number, within?: Set<number>, skip?: Edge) {
  const near = new Map<number, number[]>();
  for (const e of edges) {
    if (e === skip) continue;
    const [a, b] = e;
    if (within && !(within.has(a) && within.has(b))) continue;
    near.set(a, [...(near.get(a) ?? []), b]);
    near.set(b, [...(near.get(b) ?? []), a]);
  }
  const steps = new Map([[start, 0]]);
  for (const x of steps.keys())
    for (const y of near.get(x) ?? []) if (!steps.has(y)) steps.set(y, steps.get(x)! + 1);
  return steps;
}

function shuffle<T>(list: T[], rng: Rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** One try at a board. Returns null if it breaks a rule for a fair, readable map. */
function attempt(size: BoardSize, seed: number, rng: Rng): Board | null {
  const plan = BOARD_SIZES[size];
  const n = plan.regions;

  // scatter points, then even them out a little
  let points = Array.from({ length: n }, (): Point => [LEFT + 20 + rng() * (RIGHT - LEFT - 40), TOP + 20 + rng() * (BOTTOM - TOP - 40)]);
  for (let i = 0; i < 4; i++) points = points.map((_, k) => center(cellAround(points, k)));
  points.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const cells = points.map((_, i) => cellAround(points, i));
  const towns = cells.map(center);
  // towns along the bottom sit a little higher, so their names fit underneath
  for (const t of towns) if (t[1] > BOTTOM - 50 && t[1] < BOTTOM - 28) t[1] = BOTTOM - 50;
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (distance(towns[i], towns[j]) < plan.spacing) return null;
  if (cells.some((cell, i) => roomAround(towns[i], cell) < 15)) return null;

  // a route needs a border it can cross in a straight line
  const all: Edge[] = [];
  cells.forEach((cell, i) =>
    cell.forEach(({ at, across }, k) => {
      if (across > i && crosses(towns[i], towns[across], at, cell[(k + 1) % cell.length].at)) all.push([i, across]);
    }),
  );
  if (reach(all, 0).size < n) return null;

  // sources at either end, and the town to hold near the middle on the enemy's side
  const nearest = (x: number, y: number) => towns.reduce((b, t, i) => (distance(t, [x, y]) < distance(towns[b], [x, y]) ? i : b), 0);
  const middle = (LEFT + RIGHT) / 2;
  const enemySource = nearest(middle + (rng() - 0.5) * 120, TOP + 40);
  const playerSource = nearest(middle + (rng() - 0.5) * 120, BOTTOM - 40);
  const goal = nearest(middle + (rng() - 0.5) * 170, TOP + (BOTTOM - TOP) * 0.4);
  const mine = new Set(towns.map((_, i) => i).slice(n - plan.playerRegions));
  const theirs = new Set(towns.map((_, i) => i).filter((i) => !mine.has(i)));
  if (goal === enemySource || mine.has(goal) || !mine.has(playerSource)) return null;

  // drop some routes to make chokepoints, but never leave a region hanging by one route
  let edges = all;
  const ends = new Set([goal, enemySource, playerSource]);
  const degree = (i: number) => edges.filter((e) => e.includes(i)).length;
  const sound = (list: Edge[]) =>
    list.every((e) => reach(list, e[0], undefined, e).has(e[1])) &&
    reach(list, playerSource, mine).size === mine.size &&
    reach(list, enemySource, theirs).size === theirs.size;
  if (!sound(edges)) return null;
  for (const e of shuffle(all, rng)) {
    if (edges.length <= Math.round(n * 1.85)) break;
    if (e.some((i) => degree(i) <= (ends.has(i) ? 3 : 2))) continue;
    const fewer = edges.filter((x) => x !== e);
    if (sound(fewer)) edges = fewer;
  }
  if ([...ends].some((i) => degree(i) < 3)) return null;

  // the enemy starts closer to the town to hold, but not by much
  const steps = reach(edges, goal);
  const lead = steps.get(playerSource)! - steps.get(enemySource)!;
  if (lead < 0 || lead > 2 || steps.get(enemySource)! < (size === 'small' ? 1 : 2)) return null;
  if (steps.get(playerSource)! < (size === 'small' ? 2 : 3)) return null;

  // place groups: border first, then further back
  const border = edges.filter(([a, b]) => mine.has(a) !== mine.has(b));
  if (border.length < 3) return null;
  const onBorder = new Set(border.flat());
  const order = (side: Set<number>, taken: number[]) => {
    const free = shuffle([...side].filter((i) => !taken.includes(i)), rng);
    return [...free.filter((i) => onBorder.has(i)), ...free.filter((i) => !onBorder.has(i))];
  };
  const id = (i: number) => i + 1;
  const setup: Record<Side, Record<number, Units>> = {
    p: { [id(playerSource)]: { ...plan.playerHome } },
    e: { [id(enemySource)]: { ...plan.enemyHome }, [id(goal)]: { ...plan.enemyGoal } },
  };
  const standardSetup: Record<number, Units> = {};
  const playerSpots = order(mine, [playerSource]);
  const enemySpots = order(theirs, [enemySource, goal]);
  plan.player.forEach((u, i) => (setup.p[id(playerSpots[i])] = { ...u }));
  plan.enemy.forEach(([hard, standard], i) => {
    setup.e[id(enemySpots[i])] = { ...hard };
    standardSetup[id(enemySpots[i])] = { ...standard };
  });

  const names = shuffle(NAMES, rng);
  const round = (p: Point): Point => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  const byId = <T>(f: (i: number) => T) => Object.fromEntries(points.map((_, i) => [id(i), f(i)])) as Record<number, T>;
  return {
    map: {
      id: `${size}-${seed}`,
      size,
      turns: plan.turns,
      names: byId((i) => names[i]),
      edges: edges.map(([a, b]): Edge => [id(a), id(b)]),
      goal: id(goal),
      sources: { p: id(playerSource), e: id(enemySource) },
      playerStart: [...mine].map(id),
      // on a small board the enemy is close enough to rush the player's home
      forts: [id(enemySource), id(playerSpots[0]), ...(size === 'small' ? [id(playerSource)] : [])],
      mines: shuffle(border, rng).slice(0, plan.mines).map(([a, b]) => `${id(a)}-${id(b)}`),
      depots: [enemySource, playerSource, goal, playerSpots[1], enemySpots[0]].map(id),
      setup,
      standardSetup,
    },
    towns: byId((i) => round(towns[i])),
    cells: byId((i) => cells[i].map((c) => round(c.at))),
  };
}

export function generateBoard(size: BoardSize, seed: number): Board {
  const rng = seeded(seed);
  for (let i = 0; i < 5000; i++) {
    const board = attempt(size, seed, rng);
    if (board) return board;
  }
  throw Error(`No ${size} board found for seed ${seed}`);
}
