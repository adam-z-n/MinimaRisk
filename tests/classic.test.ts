import assert from 'node:assert/strict';
import test from 'node:test';
import { CLASSIC, COMBINED_ARMS, createEngine, kinds, seeded, total, VANTRY } from '../src/engine/index.ts';
import type { GameState, Side } from '../src/engine/index.ts';

const E = createEngine(VANTRY, CLASSIC);
const groups = (s: GameState) => Object.keys(s.a).map(Number);

function board(armies: Record<number, [Side, number]>): GameState {
  const s = E.newGame(true);
  s.a = {};
  s.forts = {};
  for (const r of Object.keys(armies).map(Number)) {
    const [k, n] = armies[r];
    s.a[r] = { s: k, u: { inf: n }, tr: false, seen: true, done: {}, fed: false };
    s.own[r] = k;
  }
  return s;
}
const find = (s: GameState, from: number, to: number, n?: number) =>
  E.actions(s, from, undefined, undefined, n).find((a) => a.to === to && a.from !== to);

test('starts with the same strength in every region, all visible, no minefields', () => {
  for (const hard of [false, true]) {
    const s = E.newGame(hard);
    const other = createEngine(VANTRY, COMBINED_ARMS).newGame(hard);
    assert.deepEqual(groups(s), groups(other));
    for (const r of groups(s)) {
      assert.deepEqual(kinds(s.a[r].u), ['inf']);
      assert.equal(total(s.a[r].u), total(other.a[r].u));
      assert.equal(s.a[r].seen, true);
    }
    assert.deepEqual(s.mines, {});
    assert.deepEqual(Object.keys(s.forts), ['1', '15']);
  }
});

test('some armies can go while the rest stay, and the rest can still take an order', () => {
  const s = board({ 16: ['p', 5] });
  E.apply(s, find(s, 16, 17, 3)!);
  assert.equal(s.a[16].u.inf, 2);
  assert.equal(s.a[17].u.inf, 3);
  assert.ok(find(s, 16, 20));
  assert.equal(find(s, 17, 14), undefined);
});

test('sending every army empties the region', () => {
  const s = board({ 16: ['p', 5] });
  E.apply(s, find(s, 16, 17)!);
  assert.equal(s.a[16], undefined);
  assert.equal(s.own[16], 'p');
});

test('only the armies sent fight, and only they take losses', () => {
  const s = board({ 16: ['p', 8], 13: ['e', 3] });
  assert.equal(E.atk(s, 16, 13, ['inf'], 6), 6);
  E.apply(s, find(s, 16, 13, 6)!, 'win');
  assert.equal(s.a[16].u.inf, 2);
  assert.equal(s.a[13].u.inf, 5);
});

test('a failed attack brings the survivors home', () => {
  const s = board({ 16: ['p', 8], 13: ['e', 9] });
  E.apply(s, find(s, 16, 13, 6)!, 'loss');
  assert.equal(s.a[16].u.inf, 6); // 2 stayed, 4 of 6 came back
  assert.equal(s.a[13].u.inf, 8);
});

test('sending fewer can fit under the group limit', () => {
  const s = board({ 16: ['p', 6], 17: ['p', 7] });
  assert.equal(find(s, 16, 17), undefined);
  assert.equal(find(s, 16, 17, 3)!.t, 'join');
});

test('a cut-off group can only dig in, and defends at half', () => {
  const s = board({ 9: ['p', 7] });
  assert.deepEqual(E.allActions(s).map((a) => a.t), ['dig']);
  assert.equal(E.def(s, 9), 4);
});

test('depots pay only while held in supply', () => {
  const D = createEngine(VANTRY, { ...CLASSIC, reinforcements: { kind: 'depots' } });
  const s = D.newGame();
  assert.equal(s.pool.p, 2); // Harrow and Millrace
  s.pool.p = 0;
  for (const r of [12, 13, 17, 19, 20]) s.own[r] = 'e'; // cuts Millrace off
  assert.equal(D.income(s), 1);
});

test('40 full games finish with a legal board', () => {
  const rng = seeded(11);
  for (let g = 0; g < 40; g++) {
    const s = E.newGame(g % 2 === 1);
    let steps = 0;
    E.autoFeed(s);
    while (!s.over) {
      assert.ok(steps++ < 500);
      const a = s.orders ? E.choose(s, 0.5, rng) : null;
      if (a) E.apply(s, a, undefined, rng);
      else {
        E.endTurn(s);
        if (!s.over) E.autoFeed(s);
      }
      for (const r of groups(s)) {
        assert.ok(s.a[r].u.inf! > 0 && s.a[r].u.inf! <= E.rules.groupLimit);
        assert.deepEqual(Object.keys(s.a[r].u), ['inf']);
        assert.equal(s.own[r], s.a[r].s);
      }
    }
  }
});
