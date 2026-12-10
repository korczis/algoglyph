// Heapsort's package against the platform's sort, and its heap against the heap property.
import { describe, expect, it } from 'vitest';
import { ascending, ints, run } from '../../../test/support/package';

describe('heapsort (algorithm.rhai)', () => {
  it('sorts as the platform sorts, and builds a max-heap first', async () => {
    for (const keys of [ints(80, 500, 11), ints(33, 3, 2), [7]]) {
      const r = await run('heapsort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      const heap = r.heap as number[];
      expect(ascending(heap)).toEqual(ascending(keys));
      for (let i = 1; i < heap.length; i++) expect(heap[(i - 1) >> 1]).toBeGreaterThanOrEqual(heap[i]);
    }
  });
});
