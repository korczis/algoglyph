// The linear congruential package against the plate's kernel for its four generators: the same
// stream, period and spectral test; and the entry's claims from independent arithmetic.
import { describe, expect, it } from 'vitest';
import { chiSquare, serialCorrelation } from '../../../src/kernels/numeric/_random';
import { GENERATORS, period, spectral2, spectral3, stream } from '../../../src/kernels/numeric/linear-congruential';
import { checks, runChecked } from '../../../test/support/package';

const SEED = 4242;

describe('linear-congruential (algorithm.rhai)', () => {
  it('agrees with the kernel for every generator of the plate', async () => {
    for (const [name, g] of Object.entries(GENERATORS)) {
      const out = await runChecked('linear-congruential', { a: g.a, c: g.c, m: g.m, seed: SEED, count: 4096 });
      let x0 = SEED % g.m;
      if (g.c === 0) x0 = x0 | 1 || 1;
      expect(out.start, name).toBe(x0);
      const xs = stream(g, x0, 4096);
      expect(out.values, name).toEqual(xs);
      const p = period(g, x0);
      expect(out.period, name).toBe(Number.isFinite(p) ? p : null);
      expect(Math.sqrt(out.nu2_squared as number), name).toBeCloseTo(spectral2(g), 9);
      const s3 = spectral3(g);
      if (Number.isFinite(s3.nu)) {
        expect(Math.sqrt(out.nu3_squared as number), name).toBeCloseTo(s3.nu, 9);
        expect(out.normal, name).toEqual(s3.u);
      } else {
        expect(out.nu3_squared, name).toBeNull();
      }
      const u = xs.map((x) => x / g.m);
      expect(out.chi_square as number, name).toBeCloseTo(chiSquare(u), 9);
      expect(out.serial_correlation as number, name).toBeCloseTo(serialCorrelation(u), 12);
    }
  });

  it('the toy and small generators have their full periods, counted here by brute force', async () => {
    for (const [g, full] of [[GENERATORS.toy, 256], [GENERATORS.small, 65536]] as const) {
      const out = await runChecked('linear-congruential', { a: g.a, c: g.c, m: g.m, seed: SEED, count: 16 });
      const seen = new Set<number>();
      let x = out.start as number;
      while (!seen.has(x)) { seen.add(x); x = (g.a * x + g.c) % g.m; }
      expect(seen.size).toBe(full);
      expect(out.period).toBe(full);
    }
  });

  it('RANDU\'s triples lie on the planes 9x − 6y + z ≡ 0, the shortest dual vector of length √118', async () => {
    const { a, c, m } = GENERATORS.randu;
    const out = await runChecked('linear-congruential', { a, c, m, seed: SEED, count: 4096 });
    const xs = [out.start as number, ...(out.values as number[])].map(BigInt);
    for (let i = 0; i + 2 < xs.length; i++) expect((9n * xs[i] - 6n * xs[i + 1] + xs[i + 2]) % 2n ** 31n).toBe(0n);
    expect(out.nu3_squared).toBe(118);
    expect(out.normal).toEqual([9, -6, 1]);
    expect(out.test_modulus).toBe(2 ** 29);
    expect(out.period).toBeNull();
  });

  it('a multiplier of order 331 repeats after 331 numbers, though no spectral vector is short', async () => {
    const [a, m] = [1761855083, 2 ** 31 - 1];
    let power = 1n;
    const back: number[] = [];
    for (let k = 1; k <= 662; k++) { power = (power * BigInt(a)) % BigInt(m); if (power === 1n) back.push(k); }
    expect(back).toEqual([331, 662]);
    const out = await runChecked('linear-congruential', { a, c: 0, m, seed: SEED, count: 4096 });
    expect([out.period, out.nu3_squared, out.normal]).toEqual([331, null, null]);
    expect((out.values as number[])[330]).toBe(out.start);
  });

  it('refuses a multiplier that shares a factor with m', async () => {
    await expect(runChecked('linear-congruential', { a: 2, c: 1, m: 256, seed: 1, count: 4 })).rejects.toThrow();
  });

  it('its check refuses a planted lie', async () => {
    const req = { a: 137, c: 187, m: 256, seed: SEED, count: 64 };
    const out = await runChecked('linear-congruential', req);
    expect(await checks('linear-congruential', req, out)).toBe(true);
    const values = [...(out.values as number[])];
    values[5] = (values[5] + 1) % 256;
    expect(await checks('linear-congruential', req, { ...out, values })).toBe(false);
    expect(await checks('linear-congruential', req, { ...out, period: 128 })).toBe(false);
    expect(await checks('linear-congruential', req, { ...out, nu3_squared: 31, normal: [5, 1, 2] })).toBe(false);
  });
});
