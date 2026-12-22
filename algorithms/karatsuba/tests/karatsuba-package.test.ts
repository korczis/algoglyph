// Karatsuba's package against the plate's kernel, the schoolbook convolution and BigInt: the
// same product and counts on the reference request and on the plate's own factors.
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/core/random';
import { Meter } from '../../../src/engines/numeric/trace';
import { karatsuba } from '../../../src/kernels/numeric/karatsuba';
import { checks, example, runChecked } from '../../../test/support/package';

/** The schoolbook convolution, written here: every a_i·b_j summed into place. */
function convolve(a: number[], b: number[]): number[] {
  const c = new Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { c[i + j] += x * y; }));
  return c;
}

/** Digits lowest first as an integer, by BigInt. */
const big = (d: number[]) => BigInt([...d].reverse().join(''));

/** The plate's two factors of n digits at a seed, drawn as its kernel draws them. */
function plateFactors(n: number, seed: number): { a: number[]; b: number[] } {
  const rnd = mulberry32(seed);
  const a = Array.from({ length: n }, () => Math.floor(rnd() * 10));
  const b = Array.from({ length: n }, () => Math.floor(rnd() * 10));
  a[n - 1] ||= 1; b[n - 1] ||= 1;
  return { a, b };
}

describe('karatsuba (algorithm.rhai)', () => {
  it('the reference request is the plate\'s 8-digit factors and multiplies as BigInt does', async () => {
    const req = await example('karatsuba');
    expect(req).toEqual(plateFactors(8, 4242));
    const out = await runChecked('karatsuba', req);
    const { a, b } = req as { a: number[]; b: number[] };
    expect(out.product).toEqual(convolve(a, b));
    expect(out.integer).toBe((big(a) * big(b)).toString());
    // 3^3 multiplications and (19·27 − 24·8 + 5)/2 additions, by hand
    expect(out.multiplications).toBe(27);
    expect(out.additions).toBe(163);
    const m = new Meter();
    expect(out.product).toEqual(karatsuba(a, b, m));
    expect([out.multiplications, out.additions]).toEqual([m.get('mul'), m.get('add')]);
  });

  it('agrees with the kernel on the plate\'s factors at every size, with the claimed counts', async () => {
    const claimed: Record<number, [number, number]> = { 32: [243, 1927], 64: [729, 6160] };
    for (const n of [4, 8, 16, 32, 64]) {
      for (const seed of [4242, 7]) {
        const { a, b } = plateFactors(n, seed);
        const out = await runChecked('karatsuba', { a, b });
        const m = new Meter();
        expect(out.product, `n ${n} seed ${seed}`).toEqual(karatsuba(a, b, m));
        expect(out.multiplications).toBe(m.get('mul'));
        expect(out.additions).toBe(m.get('add'));
        expect(out.integer).toBe((big(a) * big(b)).toString());
        if (claimed[n]) expect([out.multiplications, out.additions]).toEqual(claimed[n]);
        expect(out.schoolbook).toBe(n * n);
      }
    }
  });

  it('multiplies signed factors of different lengths, padded to a power of two', async () => {
    // (1 + t)(1 − t²) = 1 + t − t² − t³
    const out = await runChecked('karatsuba', { a: [1, 1], b: [1, 0, -1] });
    expect(out.product).toEqual([1, 1, -1, -1]);
    expect(out.n).toBe(4);
    expect(out.integer).toBe('');
    const odd = { a: [3, -7, 11, 0, 5], b: [-2, 4, 9] };
    expect((await runChecked('karatsuba', odd)).product).toEqual(convolve(odd.a, odd.b));
  });

  it('refuses an empty factor and a coefficient past ±1,000,000', async () => {
    await expect(runChecked('karatsuba', { a: [], b: [1] })).rejects.toThrow();
    await expect(runChecked('karatsuba', { a: [2_000_000], b: [1] })).rejects.toThrow();
  });

  it('its check refuses a planted lie', async () => {
    const req = await example('karatsuba');
    const out = await runChecked('karatsuba', req);
    expect(await checks('karatsuba', req, out)).toBe(true);
    const product = [...(out.product as number[])];
    product[3] += 1;
    expect(await checks('karatsuba', req, { ...out, product })).toBe(false);
    expect(await checks('karatsuba', req, { ...out, multiplications: 64 })).toBe(false);
    expect(await checks('karatsuba', req, { ...out, integer: '3126315500716526' })).toBe(false);
  });
});
