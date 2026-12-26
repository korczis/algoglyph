// Double selection sort's package against oracles of its own: the shared contract suite (reference
// cases computed apart from the script, the independent oracle that replays every pass and counts
// its comparisons from the scan's records, planted mutations it must name), and here a third
// method: floor(n / 2) passes and the two closed forms, floor(n^2 / 4) comparisons on reversed
// distinct keys and twice that on sorted keys.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/double-selection-sort.mjs';
import { sortContractSuite } from '../../../test/support/sort-contract';
import { run } from '../../../test/support/package';

describe('double-selection-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'double-selection-sort', predict, max: 256,
    counts: ['n', 'passes', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['double-selection-comparisons-from-records', 'double-selection-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['double-selection-exchanges-replay', 'double-selection-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['double-selection-writes-are-two-per-exchange'] },
      { name: 'a pass more', edit: (g) => ({ ...g, passes: g.passes + 1 }), names: ['double-selection-passes-are-half-n'] },
      { name: 'a maximum found at the wrong place', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 0 ? { ...r, max: r.max - 1 } : r)) }), names: ['double-selection-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '            c += 1;\n            if a[j] < a[mn] {', replace: '            c += 2;\n            if a[j] < a[mn] {' }],
        input: { keys: [3, 1, 2] }, violates: ['double-selection-comparisons-from-records', 'double-selection-rows-consistent'] },
      { name: 'only the minimum exchanged', mutations: [{ find: '        if mx != hi {\n            let t = a[hi];', replace: '        if false {\n            let t = a[hi];' }],
        input: { keys: [3, 1, 2] }, violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    ],
  });

  it('makes floor(n / 2) passes, floor(n^2 / 4) comparisons on reversed keys and twice that on sorted keys', async () => {
    for (const n of [0, 1, 2, 7, 64, 255]) {
      const up = Array.from({ length: n }, (_, i) => i);
      const q = Math.floor((n * n) / 4);
      const sorted = await run('double-selection-sort', { keys: up });
      const reversed = await run('double-selection-sort', { keys: [...up].reverse() });
      expect({ passes: sorted.passes, comparisons: sorted.comparisons }).toEqual({ passes: Math.floor(n / 2), comparisons: 2 * q });
      expect(reversed.comparisons).toBe(q);
    }
  });
});
