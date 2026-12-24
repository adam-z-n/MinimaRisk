import type { Rng } from './types.ts';

/** Repeatable random numbers from a seed, for tests and simulations. */
export function seeded(seed: number): Rng {
  let q = seed;
  return () => {
    q = (q * 1664525 + 1013904223) >>> 0;
    return q / 4294967296;
  };
}
