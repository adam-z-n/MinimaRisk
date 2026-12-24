import assert from 'node:assert/strict';
import test from 'node:test';
import { COMBINED_ARMS, createEngine, odds, seeded, total, VANTRY } from '../src/engine/index.ts';
import type { GameState, Side, Units, UnitType } from '../src/engine/index.ts';

const E = createEngine(VANTRY, COMBINED_ARMS);

/** An empty board: north is the enemy's, south is yours. */
function board(groups: Record<number, [Side, Units]>): GameState {
  const s = E.newGame(true);
  s.a = {};
  s.forts = {};
  for (const r of Object.keys(groups).map(Number)) {
    const [k, u] = groups[r];
    s.a[r] = { s: k, u: { ...u }, tr: false, seen: true, done: {}, fed: false };
    s.own[r] = k;
  }
  return s;
}
const find = (s: GameState, from: number, to: number, types?: UnitType[]) =>
  E.actions(s, from, types).find((a) => a.to === to && a.from !== to);

test('dice odds match the table', () => {
  assert.deepEqual([-2, -1, 0, 1, 2, 3].map((d) => Math.round(odds(d) * 100)), [0, 11, 33, 67, 89, 100]);
});

test('combined arms adds 1 per type beyond the first', () => {
  const s = board({ 16: ['p', { inf: 3, arm: 2, art: 1 }], 13: ['e', { inf: 3 }] });
  assert.equal(E.atk(s, 16, 13), 8);
  assert.equal(E.atk(s, 16, 13, ['inf', 'arm']), 6);
  assert.equal(E.atk(s, 16, 13, ['inf']), 3);
});

test('a cut-off group can only dig in, and defends at half', () => {
  const s = board({ 9: ['p', { inf: 5, arm: 2 }] }); // Vantry, with no link home
  assert.deepEqual(E.allActions(s).map((a) => a.t), ['dig']);
  assert.equal(E.def(s, 9), 4);
  assert.deepEqual(E.feeds(s, 9), []);
});

test('a beaten cut-off group is destroyed', () => {
  const s = board({ 16: ['p', { inf: 9 }], 13: ['e', { inf: 4 }] });
  for (const r of [8, 10, 14]) s.own[r] = 'p';
  const ev = E.apply(s, find(s, 16, 13)!, 'win');
  assert.equal(ev.cut, true);
  assert.equal(ev.gone, 'trapped');
  assert.equal(s.own[13], 'p');
});

test('a beaten supplied group falls back after losing a third, at least 2', () => {
  const s = board({ 16: ['p', { inf: 9 }], 13: ['e', { inf: 6 }] });
  const ev = E.apply(s, find(s, 16, 13)!, 'win');
  assert.equal(ev.lossD, 2);
  assert.equal(total(s.a[ev.back!].u), 4);
  assert.equal(total(s.a[13].u), 8);
});

test('groups cannot exceed the limit', () => {
  const s = board({ 16: ['p', { inf: 6 }], 17: ['p', { arm: 5 }] });
  assert.equal(find(s, 16, 17), undefined);
});

test('minefields cost two orders unless engineers clear them', () => {
  const s = board({ 16: ['p', { inf: 3, eng: 1 }] });
  assert.equal(find(s, 16, 12, ['inf'])!.cost, 2);
  const a = find(s, 16, 12)!;
  assert.equal(a.cost, 1);
  E.apply(s, a);
  assert.equal(s.mines['12-16'], undefined);
});

test('reinforcements follow supplied regions and carry the remainder', () => {
  const s = board({ 22: ['p', { inf: 1 }] });
  s.pool.p = 0;
  s.carry.p = 0;
  s.own[13] = 'p';
  assert.equal(E.supplied(s, 'p').size, 11);
  assert.equal(E.income(s), 2);
  assert.equal(s.carry.p, 1);
});

test('one reinforcement per group per turn, any type at the source', () => {
  const s = board({ 22: ['p', { inf: 1 }], 16: ['p', { inf: 2 }] });
  s.pool.p = 5;
  assert.equal(E.feeds(s, 22).length, 5);
  assert.deepEqual(E.feeds(s, 16), ['inf']);
  E.feed(s, 16, 'inf');
  assert.deepEqual(E.feeds(s, 16), []);
});

test('recon alone cannot take land', () => {
  const s = board({ 16: ['p', { rec: 1 }] });
  assert.equal(find(s, 16, 13), undefined);
});

test('settings change the game, not the code', () => {
  const quick = createEngine(VANTRY, {
    ...COMBINED_ARMS, ordersPerTurn: 2, lastTurn: 1, unitTypes: ['inf'], reinforcements: { kind: 'land', per: 2 },
  });
  const s = quick.newGame();
  assert.equal(s.orders, 2);
  assert.equal(s.pool.p, 5); // 10 regions in supply
  assert.deepEqual(quick.feeds(s, 22), ['inf']);
  quick.endTurn(s);
  quick.endTurn(s);
  assert.deepEqual(s.over, { win: false, why: 'time' });
});

test('50 full games finish with a legal board', () => {
  const rng = seeded(3);
  for (let g = 0; g < 50; g++) {
    const s = E.newGame(g % 2 === 1);
    let n = 0;
    E.autoFeed(s);
    while (!s.over) {
      assert.ok(n++ < 500);
      const a = s.orders ? E.choose(s, 0.5, rng) : null;
      if (a) E.apply(s, a, undefined, rng);
      else {
        E.endTurn(s);
        if (!s.over) E.autoFeed(s);
      }
      assert.ok(s.orders >= 0);
      for (const r of Object.keys(s.a).map(Number)) {
        const t = total(s.a[r].u);
        assert.ok(t > 0 && t <= E.rules.groupLimit);
        assert.equal(s.own[r], s.a[r].s);
      }
    }
  }
});
