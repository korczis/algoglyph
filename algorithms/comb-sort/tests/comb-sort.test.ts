// Comb sort's package against oracles of its own: the shared contract suite (reference cases
// computed apart from the script, the independent oracle with the closed shrink sequence and every
// pass replayed, planted mutations it must name), and here a third method: the gaps of 16 keys
// written out by hand, and the comparisons as the sum of n - g over the reported gaps.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict, shrinkGaps } from '../../../src/contract/comb-sort.mjs';
import { sortContractSuite } from '../../../test/support/sort-contract';
import { ints, run } from '../../../test/support/package';

describe('comb-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'comb-sort', predict, max: 512,
    counts: ['n', 'passes', 'gaps', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['comb-comparisons-are-n-minus-gap', 'comb-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['comb-exchanges-replay', 'comb-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['comb-writes-are-two-per-exchange'] },
      { name: 'the gaps in the wrong order', edit: (g) => ({ ...g, gaps: [...g.gaps].reverse() }), names: ['comb-gaps-shrink-by-13-tenths'] },
      { name: 'a pass with the wrong gap', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 0 ? { ...r, gap: r.gap + 1 } : r)) }), names: ['comb-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '            c += 1;\n            if a[i] > a[i + gap] {', replace: '            c += 2;\n            if a[i] > a[i + gap] {' }],
        input: { keys: [3, 1, 2] }, violates: ['comb-comparisons-are-n-minus-gap', 'comb-rows-consistent'] },
      { name: 'stops after the first pass at gap 1 even when it exchanged', mutations: [{ find: '                sorted = false;', replace: '                sorted = sorted;' }],
        input: { keys: [2, 1] }, violates: ['comb-gaps-shrink-by-13-tenths', 'comb-rows-consistent'] },
    ],
  });

  it('shrinks the gap by 1.3: 16 keys pass at 12, 9, 6, 4, 3, 2 and then 1', async () => {
    expect(shrinkGaps(16)).toEqual([12, 9, 6, 4, 3, 2, 1]);
    const r = await run('comb-sort', { keys: [15, 3, 9, 0, 12, 6, 14, 1, 8, 11, 2, 13, 5, 10, 4, 7] });
    expect((r.gaps as number[]).slice(0, 7)).toEqual([12, 9, 6, 4, 3, 2, 1]);
  });

  it('compares n - g pairs per pass', async () => {
    for (const keys of [ints(300, 100, 3), [5, 4, 3, 2, 1], [], [1]]) {
      const r = await run('comb-sort', { keys });
      expect(r.comparisons).toBe((r.gaps as number[]).reduce((s, g) => s + Math.max(0, keys.length - g), 0));
    }
  });
});
