// Circle sort's package against oracles of its own: the shared contract suite (reference cases
// computed apart from the script, the independent oracle that replays every sweep, planted
// mutations it must name), and here a third method: the comparisons of one sweep from the
// recurrence T(len) = ceil(len / 2) + T(ceil(len / 2)) + T(floor(len / 2)), T(1) = 0.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict, sweepComparisons } from '../../../src/contract/circle-sort.mjs';
import { sortContractSuite } from '../../../test/support/sort-contract';
import { ints, run } from '../../../test/support/package';

const T = (len: number): number => (len <= 1 ? 0 : Math.ceil(len / 2) + T(Math.ceil(len / 2)) + T(Math.floor(len / 2)));

describe('circle-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'circle-sort', predict, max: 512,
    counts: ['n', 'sweeps', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['circle-comparisons-per-sweep-from-n', 'circle-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['circle-exchanges-replay', 'circle-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['circle-writes-are-two-per-exchange'] },
      { name: 'a sweep more', edit: (g) => ({ ...g, sweeps: g.sweeps + 1 }), names: ['circle-sweeps-until-quiet', 'circle-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '        c += 1;\n        if this[l] > this[h] {', replace: '        c += 2;\n        if this[l] > this[h] {' }],
        input: { keys: [3, 1, 2] }, violates: ['circle-comparisons-per-sweep-from-n', 'circle-rows-consistent'] },
      { name: 'the halves never swept', mutations: [{ find: '    let left = this.circle(lo, mid);\n    let right = this.circle(mid + 1, hi);', replace: '    let left = [0, 0];\n    let right = [0, 0];' }],
        input: { keys: [2, 1, 3, 4] }, violates: ['sorted-is-ascending', 'circle-comparisons-per-sweep-from-n'] },
    ],
  });

  it('one sweep compares what the halving recurrence says, for every n up to the limit', () => {
    for (let n = 0; n <= 512; n++) expect(sweepComparisons(n), `n = ${n}`).toBe(T(n));
  });

  it('takes one quiet sweep on sorted input, and as many comparisons per sweep on any input', async () => {
    const up = await run('circle-sort', { keys: Array.from({ length: 33 }, (_, i) => i) });
    expect({ sweeps: up.sweeps, exchanges: up.exchanges, comparisons: up.comparisons }).toEqual({ sweeps: 1, exchanges: 0, comparisons: T(33) });
    const keys = ints(200, 60, 9);
    const r = await run('circle-sort', { keys });
    expect(r.comparisons).toBe((r.sweeps as number) * T(200));
  });
});
