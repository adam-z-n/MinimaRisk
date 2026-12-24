import assert from 'node:assert/strict';
import test from 'node:test';
import { playBoth } from './parity.ts';

test('400 games of random legal orders match the prototype step by step', () => {
  let steps = 0;
  for (let seed = 1; seed <= 400; seed++) steps += playBoth(seed, seed % 2 === 0, 'random');
  assert.ok(steps > 10000, `only ${steps} steps compared`);
});
