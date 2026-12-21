// Cocktail shaker sort's package against oracles of its own: the shared contract suite (reference
// cases computed apart from the script, the independent oracle that replays every sweep, planted
// mutations it must name), and here a third method: inversions counted pair by pair, the bound
// n(n - 1)/2, and a turtle carried home by one backward sweep.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/shaker-sort.mjs';
import { pairInversions, sortContractSuite } from '../../../test/support/sort-contract';
import { ints, run } from '../../../test/support/package';

describe('shaker-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'shaker-sort', predict, max: 256,
    counts: ['n', 'passes', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['shaker-comparisons-within-all-pairs', 'shaker-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['shaker-exchanges-are-inversions', 'shaker-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['shaker-writes-are-two-per-exchange'] },
      { name: 'a pass more', edit: (g) => ({ ...g, passes: g.passes + 1 }), names: ['shaker-passes-replay'] },
      { name: 'a sweep facing the wrong way', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 1 ? { ...r, direction: 'forward' } : r)) }), names: ['shaker-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '            c += 1;\n            if a[j + 1] < a[j] {', replace: '            c += 2;\n            if a[j + 1] < a[j] {' }],
        input: { keys: [3, 1, 2] }, violates: ['shaker-comparisons-within-all-pairs', 'shaker-rows-consistent'] },
      { name: 'the backward sweep stops one pair short', mutations: [{ find: 'while j > lo {', replace: 'while j > lo + 1 {' }],
        input: { keys: [2, 3, 1] }, violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    ],
  });

  it('exchanges once per inversion and compares at most n(n - 1)/2 pairs', async () => {
    for (const keys of [ints(90, 30, 8), [3, 2, 1], [1, 1, 1], [5, -1, 5, -1, -2]]) {
      const r = await run('shaker-sort', { keys });
      const n = keys.length;
      expect(r.exchanges).toBe(pairInversions(keys));
      expect(r.comparisons as number).toBeLessThanOrEqual((n * (n - 1)) / 2);
    }
  });

  it('carries a turtle home in the first backward sweep', async () => {
    const r = await run('shaker-sort', { keys: [2, 3, 4, 5, 6, 7, 8, 1] });
    const back = (r.steps as { direction: string; exchanges: number }[])[1];
    expect(back).toMatchObject({ direction: 'backward', exchanges: 6 });
  });
});
