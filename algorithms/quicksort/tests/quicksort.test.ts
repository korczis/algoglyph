// Quicksort's package against oracles of its own: the platform's sort, and the comparisons a
// rightmost pivot makes on sorted input, (n − 1)(n + 4)/2 (the entry's claim, by analysis).
import { describe, expect, it } from 'vitest';
import { ascending, ints, run } from '../../../test/support/package';

describe('quicksort (algorithm.rhai)', () => {
  it('sorts as the platform sorts, keys repeated or not', async () => {
    for (const keys of [ints(64, 1000, 3), ints(100, 5, 7), [1], []]) {
      const r = await run('quicksort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.n).toBe(keys.length);
    }
  });

  it('makes (n − 1)(n + 4)/2 comparisons on sorted input', async () => {
    for (const n of [2, 10, 100]) {
      const r = await run('quicksort', { keys: Array.from({ length: n }, (_, i) => i) });
      expect(r.comparisons).toBe(((n - 1) * (n + 4)) / 2);
    }
  });
});
