// Odd-even transposition sort's package against oracles of its own: the shared contract suite
// (reference cases computed apart from the script, the independent oracle that replays every round,
// planted mutations it must name), and here a third method: inversions counted pair by pair,
// comparisons from the round count, and Habermann's bound of n rounds on seeded permutations.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { predict } from '../../../src/contract/odd-even-sort.mjs';
import { pairInversions, sortContractSuite } from '../../../test/support/sort-contract';
import { ints, run } from '../../../test/support/package';

describe('odd-even-sort (algorithm.rhai)', () => {
  sortContractSuite({
    dir: resolve(__dirname, '..'), id: 'odd-even-sort', predict, max: 256,
    counts: ['n', 'rounds', 'last_exchange_round', 'comparisons', 'exchanges', 'writes'],
    doctored: [
      { name: 'a comparison fewer', edit: (g) => ({ ...g, comparisons: g.comparisons - 1 }), names: ['odd-even-comparisons-per-round-pair', 'odd-even-rows-consistent'] },
      { name: 'an exchange more', edit: (g) => ({ ...g, exchanges: g.exchanges + 1 }), names: ['odd-even-exchanges-are-inversions', 'odd-even-rows-consistent'] },
      { name: 'an exchange written once', edit: (g) => ({ ...g, writes: g.writes - 2 }), names: ['odd-even-writes-are-two-per-exchange'] },
      { name: 'a round more', edit: (g) => ({ ...g, rounds: g.rounds + 1 }), names: ['odd-even-rounds-replay', 'odd-even-rows-consistent'] },
      { name: 'the last exchange a round late', edit: (g) => ({ ...g, last_exchange_round: g.last_exchange_round + 1 }), names: ['odd-even-last-exchange-within-n'] },
    ],
    planted: [
      { name: 'only odd rounds', mutations: [{ find: 'for start in [1, 0] {', replace: 'for start in [1] {' }],
        input: { keys: [2, 1, 3] }, violates: ['sorted-is-ascending', 'odd-even-rows-consistent'] },
      { name: 'a comparison counted twice', mutations: [{ find: '                    c += 1;\n                    if a[i] > a[i + 1] {', replace: '                    c += 2;\n                    if a[i] > a[i + 1] {' }],
        input: { keys: [3, 1, 2] }, violates: ['odd-even-comparisons-per-round-pair', 'odd-even-rows-consistent'] },
    ],
  });

  it('exchanges once per inversion, compares n - 1 pairs per two rounds and makes its last exchange within n rounds', async () => {
    for (let seed = 1; seed <= 12; seed++) {
      const keys = ints(13 + seed * 7, 50, seed).map((k) => k - 25);
      const r = await run('odd-even-sort', { keys });
      expect(r.exchanges).toBe(pairInversions(keys));
      expect(r.comparisons).toBe(((r.rounds as number) / 2) * (keys.length - 1));
      expect(r.last_exchange_round as number).toBeLessThanOrEqual(keys.length);
    }
    const reversed = await run('odd-even-sort', { keys: Array.from({ length: 30 }, (_, i) => 30 - i) });
    expect(reversed.last_exchange_round as number).toBeLessThanOrEqual(30);
  });
});
