// The n-queens package against the known counts of solutions (OEIS A000170).
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

describe('n-queens (algorithm.rhai)', () => {
  it('counts 1, 0, 0, 2, 10, 4, 40, 92, 352 solutions for n = 1 … 9', async () => {
    const want = [1, 0, 0, 2, 10, 4, 40, 92, 352];
    for (let n = 1; n <= 9; n++) expect((await run('n-queens', { n })).solutions).toBe(want[n - 1]);
  });

  it('places its first solution with no two queens attacking', async () => {
    const q = (await run('n-queens', { n: 8 })).first as number[];
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
      expect(q[i]).not.toBe(q[j]);
      expect(Math.abs(q[i] - q[j])).not.toBe(j - i);
    }
  });
});
