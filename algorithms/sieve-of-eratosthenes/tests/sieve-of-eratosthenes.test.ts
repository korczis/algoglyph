// The sieve's package against trial division, and π(10ⁿ) from the known sequence (A006880).
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

const prime = (n: number) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };

describe('sieve-of-eratosthenes (algorithm.rhai)', () => {
  it('finds the primes trial division finds', async () => {
    const r = await run('sieve-of-eratosthenes', { n: 500 });
    expect(r.primes).toEqual(Array.from({ length: 501 }, (_, i) => i).filter(prime));
  });

  it('counts π(10ⁿ): 4, 25, 168, 1229, 9592', async () => {
    for (const [n, pi] of [[10, 4], [100, 25], [1000, 168], [10000, 1229], [100000, 9592]]) {
      expect((await run('sieve-of-eratosthenes', { n })).count).toBe(pi);
    }
  });
});
