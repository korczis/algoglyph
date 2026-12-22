// Gnome sort's package against oracles of its own: the shared contract suite (reference cases
// computed apart from the script, the independent oracle that predicts the walk from the inversion
// table, planted mutations it must name), and here a third method: inversions counted pair by pair
// and the keys that reach position 0 read as the strict prefix minima of the input.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/gnome-sort.mjs';
import { pairInversions, sortContractSuite } from '../../../test/support/sort-contract';
import { ints, run } from '../../../test/support/package';

describe('gnome-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'gnome-sort', predict, max: 256,
    counts: ['n', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['gnome-comparisons-from-inversions', 'gnome-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['gnome-exchanges-are-inversions', 'gnome-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['gnome-writes-are-two-per-exchange'] },
      { name: 'a key put to rest one place off', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 4 ? { ...r, to: r.to + 1 } : r)) }), names: ['gnome-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '        comparisons += 1;\n        c += 1;', replace: '        comparisons += 2;\n        c += 2;' }],
        input: { keys: [3, 1, 2] }, violates: ['gnome-comparisons-from-inversions', 'gnome-rows-consistent'] },
      { name: 'the walk stops one key early', mutations: [{ find: 'while pos < n {', replace: 'while pos < n - 1 {' }],
        input: { keys: [2, 3, 1] }, violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    ],
  });

  it('compares twice the inversions plus n - 1, less one per strict prefix minimum', async () => {
    for (const keys of [ints(90, 30, 6), [3, 2, 1], [1, 1, 1], [5, -1, 5, -1, -2]]) {
      const r = await run('gnome-sort', { keys });
      const inv = pairInversions(keys);
      const minima = keys.filter((k, i) => i > 0 && keys.slice(0, i).every((x) => k < x)).length;
      expect(r.exchanges).toBe(inv);
      expect(r.comparisons).toBe(2 * inv + Math.max(0, keys.length - 1) - minima);
    }
  });
});
