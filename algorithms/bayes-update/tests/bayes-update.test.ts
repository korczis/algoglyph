// The Bayes update's package against the conjugate prior: a Beta(a, b) prior after s events in n
// observations has mean (a + s) / (a + b + n). The package integrates on a grid; it agrees to 1e-6.
import { describe, expect, it } from 'vitest';
import { ints, run } from '../../../test/support/package';

describe('bayes-update (algorithm.rhai)', () => {
  it('ends at the Beta posterior mean, and counts the events', async () => {
    for (const [a, b, seed] of [[2, 2, 1], [1, 1, 2], [5, 3, 3]]) {
      const observations = ints(40, 2, seed);
      const s = observations.filter((x) => x === 1).length;
      const r = await run('bayes-update', { a, b, cells: 1001, observations });
      expect(r.events).toBe(s);
      expect(Math.abs((r.mean as number) - (a + s) / (a + b + observations.length))).toBeLessThan(1e-6);
    }
  });
});
