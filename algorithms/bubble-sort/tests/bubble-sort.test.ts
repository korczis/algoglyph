// Bubble sort's package against oracles of its own: the shared contract suite (reference cases
// computed apart from the script, the independent oracle that predicts every pass from the input's
// inversion table, planted mutations it must name), and here a third method: inversions counted
// pair by pair, and the pass counts of sorted, reversed and turtle inputs from their definitions.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/bubble-sort.mjs';
import { pairInversions, sortContractSuite } from '../../../test/support/sort-contract';
import { ints, run } from '../../../test/support/package';

describe('bubble-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'bubble-sort', predict, max: 256,
    counts: ['n', 'passes', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['bubble-comparisons-shrink-per-pass', 'bubble-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['bubble-exchanges-are-inversions', 'bubble-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['bubble-writes-are-two-per-exchange'] },
      { name: 'a pass more', edit: (g) => ({ ...g, passes: g.passes + 1 }), names: ['bubble-passes-from-inversion-table'] },
      { name: 'a row that settles the wrong key', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 1 ? { ...r, settled: r.settled + 1 } : r)) }), names: ['bubble-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '            c += 1;\n            if a[j + 1] < a[j] {', replace: '            c += 2;\n            if a[j + 1] < a[j] {' }],
        input: { keys: [3, 1, 2] }, violates: ['bubble-comparisons-shrink-per-pass', 'bubble-rows-consistent'] },
      { name: 'no early exit', mutations: [{ find: '        if !swapped {\n            break;\n        }\n', replace: '' }],
        input: { keys: [1, 2, 3, 4] }, violates: ['bubble-passes-from-inversion-table', 'bubble-comparisons-shrink-per-pass'] },
      { name: 'the window never shrinks', mutations: [{ find: '        end -= 1;', replace: '        end -= 0;' }],
        input: { keys: [3, 2, 1] }, violates: ['bubble-comparisons-shrink-per-pass', 'bubble-rows-consistent'] },
    ],
  });

  it('exchanges once per inversion, counted pair by pair', async () => {
    for (const keys of [ints(90, 30, 2), [3, 2, 1], [1, 1, 1], [5, -1, 5, -1]]) {
      const r = await run('bubble-sort', { keys });
      expect(r.exchanges).toBe(pairInversions(keys));
      expect(r.writes).toBe(2 * pairInversions(keys));
    }
  });

  it('stops after one pass on sorted input, needs n - 1 on reversed, and a turtle moves one place a pass', async () => {
    const n = 50;
    const up = Array.from({ length: n }, (_, i) => i);
    const sorted = await run('bubble-sort', { keys: up });
    expect({ passes: sorted.passes, comparisons: sorted.comparisons, writes: sorted.writes }).toEqual({ passes: 1, comparisons: n - 1, writes: 0 });
    const reversed = await run('bubble-sort', { keys: [...up].reverse() });
    expect({ passes: reversed.passes, comparisons: reversed.comparisons }).toEqual({ passes: n - 1, comparisons: (n * (n - 1)) / 2 });
    const turtle = await run('bubble-sort', { keys: [2, 3, 4, 5, 6, 7, 8, 1] });
    expect((turtle.steps as { exchanges: number }[]).map((r) => r.exchanges)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
});
