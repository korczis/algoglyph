// Exchange sort's package against oracles of its own: the shared contract suite (reference cases
// computed apart from the script, the independent oracle that predicts each scan by rotating its
// record positions, planted mutations it must name), and here a third method: the closed form
// n(n - 1)/2, inversions counted pair by pair, and each row's key read from a platform sort.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/exchange-sort.mjs';
import { pairInversions, sortContractSuite } from '../../../test/support/sort-contract';
import { ascending, ints, run } from '../../../test/support/package';

describe('exchange-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'exchange-sort', predict, max: 256,
    counts: ['n', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['exchange-comparisons-are-all-pairs', 'exchange-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['exchange-exchanges-are-running-minima', 'exchange-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['exchange-writes-are-two-per-exchange'] },
      { name: 'a row that ends with the wrong key', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 3 ? { ...r, key: r.key - 1 } : r)) }), names: ['exchange-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '            c += 1;\n            if a[j] < a[i] {', replace: '            c += 2;\n            if a[j] < a[i] {' }],
        input: { keys: [3, 1, 2] }, violates: ['exchange-comparisons-are-all-pairs', 'exchange-rows-consistent'] },
      { name: 'the scan stops one key early', mutations: [{ find: 'for j in (i + 1)..n {\n            c += 1;', replace: 'for j in (i + 1)..(n - 1) {\n            c += 1;' }],
        input: { keys: [2, 3, 1] }, violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    ],
  });

  it('compares every pair once, writes at most twice the inversions, and each position ends with its sorted key', async () => {
    for (const keys of [ints(80, 20, 4), [4, 3, 2, 1], [1, 2, 3], [0, -2, 0, -2]]) {
      const r = await run('exchange-sort', { keys });
      const n = keys.length;
      expect(r.comparisons).toBe((n * (n - 1)) / 2);
      expect(r.writes as number).toBeLessThanOrEqual(2 * pairInversions(keys));
      expect((r.steps as { key: number }[]).map((s) => s.key)).toEqual(ascending(keys).slice(0, Math.max(0, n - 1)));
    }
  });
});
