import test from 'node:test';
import { playBoth } from './parity.ts';

test('100 standard computer games match the prototype step by step', () => {
  for (let seed = 1; seed <= 100; seed++) playBoth(seed, false, 'computer');
});
