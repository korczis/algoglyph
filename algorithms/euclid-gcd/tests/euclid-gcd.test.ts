// Euclid's package against the largest common divisor found by trial, and Lamé's worst case:
// consecutive Fibonacci numbers F(n+1), F(n) take n − 1 divisions.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

const byTrial = (a: number, b: number) => { for (let d = Math.min(a, b); d > 1; d--) if (a % d === 0 && b % d === 0) return d; return 1; };

describe('euclid-gcd (algorithm.rhai)', () => {
  it('agrees with trial division', async () => {
    for (const [a, b] of [[1071, 462], [17, 5], [360, 84], [1, 1], [997, 991 * 2]]) {
      expect((await run('euclid-gcd', { a, b })).gcd).toBe(byTrial(a, b));
    }
  });

  it('takes n − 1 divisions on F(n+1) and F(n)', async () => {
    const F = [0, 1];
    while (F.length < 60) F.push(F[F.length - 1] + F[F.length - 2]);
    for (const n of [3, 5, 20, 55]) expect((await run('euclid-gcd', { a: F[n + 1], b: F[n] })).divisions).toBe(n - 1);
  });
});
