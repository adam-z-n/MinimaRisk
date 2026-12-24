import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOARD_SIZES, CLASSIC, COMBINED_ARMS, createEngine, gameRules, generateBoard, seeded, total, VANTRY, VARIATIONS,
} from '../src/engine/index.ts';
import type { BoardSize, GameState, Victory } from '../src/engine/index.ts';
import { shapeBoard } from '../src/ui/shapes.ts';

const SIZES = Object.keys(BOARD_SIZES) as BoardSize[];

test('the same seed gives the same board, and other seeds give others', () => {
  for (const size of SIZES) {
    assert.deepEqual(generateBoard(size, 42), generateBoard(size, 42));
    assert.notDeepEqual(generateBoard(size, 42), generateBoard(size, 43));
  }
});

for (const size of SIZES)
  test(`150 ${size} boards are fair and playable`, () => {
    const plan = BOARD_SIZES[size];
    let clear = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const board = generateBoard(size, seed);
      const { map } = board;
      const E = createEngine(map, gameRules(COMBINED_ARMS, 'hold', map));
      const s = E.newGame(true);
      assert.equal(E.regions.length, plan.regions);
      assert.equal(new Set(Object.values(map.names)).size, plan.regions);
      // everyone starts in supply, so every region is linked
      assert.equal(E.supplied(s, 'p').size, plan.playerRegions);
      assert.equal(E.supplied(s, 'e').size, plan.regions - plan.playerRegions);
      for (const r of E.regions) assert.ok(E.near[r].length >= 2, 'no dead ends');
      for (const r of [map.goal, map.sources.p, map.sources.e]) assert.ok(E.near[r].length >= 3);
      assert.equal(s.own[map.goal], 'e');
      const lead = E.goalDistance[map.sources.p] - E.goalDistance[map.sources.e];
      assert.ok(lead >= 0 && lead <= 2);
      for (const m of map.mines) {
        const [a, b] = m.split('-').map(Number);
        assert.ok(a < b && E.near[a].includes(b) && s.own[a] !== s.own[b], 'mines sit on contested routes');
      }
      assert.equal(Object.keys(s.a).length, plan.player.length + plan.enemy.length + 3);
      const shapes = shapeBoard(board);
      for (const path of Object.values(shapes.tile)) assert.match(path, /^M[\d.LQ -]+Z$/);
      if (shapes.clear) clear++;
    }
    assert.ok(clear > 50, `only ${clear} boards have clear labels`);
  });

const newState = (victory: Victory) => {
  const E = createEngine(VANTRY, gameRules(COMBINED_ARMS, victory, VANTRY));
  return { E, s: E.newGame() };
};
const lastTurn = (E: ReturnType<typeof newState>['E'], s: GameState) => {
  s.turn = E.rules.lastTurn;
  s.side = 'e';
  E.endTurn(s);
};

test('holding the middle wins when the last turn ends', () => {
  const { E, s } = newState('hold');
  assert.equal(E.rules.lastTurn, 9);
  s.own[VANTRY.goal] = 'p';
  lastTurn(E, s);
  assert.deepEqual(s.over, { win: true, why: 'time' });
});

test('when the goal is their source, holding the middle does not win', () => {
  const { E, s } = newState('seize');
  assert.equal(E.rules.lastTurn, 12);
  assert.equal(s.forts[VANTRY.sources.e], undefined);
  s.own[VANTRY.goal] = 'p';
  lastTurn(E, s);
  assert.deepEqual(s.over, { win: false, why: 'time' });
});

test('taking the enemy source wins at once under either goal', () => {
  for (const victory of ['hold', 'seize'] as const) {
    const { E, s } = newState(victory);
    s.own[2] = 'p';
    s.a[2] = { s: 'p', u: { inf: 10 }, tr: false, seen: true, done: {}, fed: false };
    for (const r of [4, 7, 10, 13, 14]) s.own[r] = 'p';
    const act = E.actions(s, 2).find((a) => a.to === VANTRY.sources.e)!;
    E.apply(s, act, 'win');
    assert.deepEqual(s.over, { win: true, why: 'source' });
  }
});

test('the enemy bonus adds or removes exactly that many armies', () => {
  const count = (bonus: number, hard = false) => {
    const E = createEngine(VANTRY, { ...CLASSIC, enemyBonus: { standard: bonus, hard: 0 } });
    const s = E.newGame(hard);
    return Object.values(s.a).filter((g) => g.s === 'e').reduce((n, g) => n + total(g.u), 0);
  };
  assert.equal(count(7) - count(0), 7);
  assert.equal(count(-5) - count(0), -5);
  assert.equal(count(500), 80); // eight full groups
});

test('games finish on every size, variation and goal', () => {
  const rng = seeded(17);
  for (const size of SIZES)
    for (const variation of VARIATIONS)
      for (const victory of ['hold', 'seize'] as const)
        for (const hard of [false, true]) {
          const { map } = generateBoard(size, 1000 + (hard ? 1 : 0));
          const E = createEngine(map, gameRules(variation, victory, map));
          const s = E.newGame(hard);
          let steps = 0;
          E.autoFeed(s);
          while (!s.over) {
            assert.ok(steps++ < 900);
            const a = s.orders ? E.choose(s, 0.5, rng) : null;
            if (a) E.apply(s, a, undefined, rng);
            else {
              E.endTurn(s);
              if (!s.over) E.autoFeed(s);
            }
            for (const r of Object.keys(s.a).map(Number)) {
              const n = total(s.a[r].u);
              assert.ok(n > 0 && n <= E.rules.groupLimit && s.own[r] === s.a[r].s);
            }
          }
          assert.ok(s.turn <= E.rules.lastTurn);
        }
});
