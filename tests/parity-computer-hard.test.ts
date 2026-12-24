import test from 'node:test';
import { playBoth } from './parity.ts';

test('100 hard computer games match the prototype step by step', () => {
  for (let seed = 1; seed <= 100; seed++) playBoth(seed, true, 'computer');
});
