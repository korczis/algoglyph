// Cycle sort's package against oracles of its own: the shared contract suite (reference cases
// computed apart from the script, the independent oracle with the writes from the misplaced
// positions and every start replayed, planted mutations it must name), and here a third method:
// on distinct keys the writes and cycles read from the cycles of the permutation to ranks.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/cycle-sort.mjs';
import { sortContractSuite } from '../../../test/support/sort-contract';
import { run } from '../../../test/support/package';

/** A permutation of 0..n - 1, shuffled by a seeded linear congruential generator. */
const shuffled = (n: number, seed: number) => {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** The cycles of a permutation of 0..n - 1 longer than one, and their total length. */
const cyclesOf = (p: number[]) => {
  const seen = new Array(p.length).fill(false);
  let cycles = 0;
  let moved = 0;
  for (let i = 0; i < p.length; i++) {
    if (seen[i]) continue;
    let len = 0;
    for (let j = i; !seen[j]; j = p[j]) { seen[j] = true; len++; }
    if (len > 1) { cycles++; moved += len; }
  }
  return { cycles, moved };
};

describe('cycle-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'cycle-sort', predict, max: 256,
    counts: ['n', 'cycles', 'comparisons', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['cycle-comparisons-at-least-all-pairs', 'cycle-rows-consistent'] },
      { name: 'a write fewer', edit: (g) => ({ ...g, writes: g.writes - 1 }), names: ['cycle-writes-are-misplaced-positions', 'cycle-rows-consistent'] },
      { name: 'a cycle more', edit: (g) => ({ ...g, cycles: g.cycles + 1 }), names: ['cycle-cycles-replay'] },
      { name: 'a start that holds the wrong key', edit: (g) => ({ ...g, steps: g.steps.map((r: any, i: number) => (i === 2 ? { ...r, key: r.key + 1 } : r)) }), names: ['cycle-rows-consistent'] },
    ],
    planted: [
      { name: 'a comparison counted twice', mutations: [{ find: '        for i in (start + 1)..n {\n            c += 1;', replace: '        for i in (start + 1)..n {\n            c += 2;' }],
        input: { keys: [3, 1, 2] }, violates: ['cycle-comparisons-at-least-all-pairs', 'cycle-rows-consistent'] },
      { name: 'cycles never counted', mutations: [{ find: 'cycles += 1;\n            loop {', replace: 'cycles += 0;\n            loop {' }],
        input: { keys: [2, 1] }, violates: ['cycle-cycles-replay'] },
    ],
  });

  it('on distinct keys writes each key of a cycle once and counts the cycles of the permutation', async () => {
    for (const [n, seed] of [[256, 1], [97, 5], [10, 9], [3, 2]]) {
      const keys = shuffled(n, seed);
      const r = await run('cycle-sort', { keys });
      expect({ writes: r.writes, cycles: r.cycles }).toEqual({ writes: cyclesOf(keys).moved, cycles: cyclesOf(keys).cycles });
    }
  });
});
