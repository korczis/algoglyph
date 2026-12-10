// Insertion sort's package: its shifts are the input's inversions, counted here by brute force.
import { describe, expect, it } from 'vitest';
import { ascending, ints, run } from '../../../test/support/package';

const inversions = (a: number[]) => a.reduce((s, x, i) => s + a.slice(i + 1).filter((y) => y < x).length, 0);

describe('insertion-sort (algorithm.rhai)', () => {
  it('sorts, and shifts each key once per larger key before it', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], [1, 2, 3]]) {
      const r = await run('insertion-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.shifts).toBe(inversions(keys));
    }
  });
});
