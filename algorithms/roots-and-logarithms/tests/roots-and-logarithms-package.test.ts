// The roots-and-logarithms package against the plate's BigInt kernel at the same precision: the
// same Newton, secant and bisection iterates, the same pencil root and the same ladder, rung by
// rung; correct digits, which the package rounds to nine decimals, within 5·10⁻⁹.
import { describe, expect, it } from 'vitest';
import { correctDigits, ladder, roots } from '../../../src/kernels/numeric/roots-and-logarithms';
import { checks, example, runChecked } from '../../../test/support/package';

const nums = (xs: bigint[]) => xs.map(Number);

describe('roots-and-logarithms (algorithm.rhai)', () => {
  it('computes the plate\'s iterates and ladder exactly, at 4 and 8 digits, for 2, 3 and 7', async () => {
    for (const a of [2, 3, 7]) {
      for (const digits of [4, 8]) {
        const req = { a, digits, iterations: 14, steps: 60, rungs: 3 * digits };
        const out = await runChecked('roots-and-logarithms', req);
        const k = roots(a, digits, 14, 60);
        expect(out.newton, `${a} ${digits}`).toEqual(nums(k.newton));
        expect(out.secant).toEqual(nums(k.secant));
        expect(out.bisection).toEqual(nums(k.bisection));
        expect(out.reference).toBe(Number(k.ref));
        (out.digits_newton as number[]).forEach((d, i) => expect(d).toBeCloseTo(correctDigits(k.newton[i], k.ref, digits), 8));
        const L = ladder(a, digits, 3 * digits);
        expect(out.ladder_rungs).toEqual(L.rungs.map((q) => Number(q.r)));
        expect(out.ladder_bits).toEqual(L.rungs.map((q) => q.bit));
        expect(out.ladder_sums).toEqual(L.rungs.map((q) => Number(q.sum)));
        expect(out.ladder_corrected).toEqual(L.rungs.map((q) => Number(q.corrected)));
        expect(out.ladder_ln10).toEqual(L.rungs.map((q) => Number(q.ln10)));
        expect(out.log10_reference).toBe(Number(L.ref));
        expect(out.ln10_reference).toBe(Number(L.ln10));
      }
    }
  });

  it('the reference root is ⌊√(a·10^(2D))⌋ and Newton lands on it; the logarithm is log₁₀ a', async () => {
    const req = (await example('roots-and-logarithms')) as { a: number; digits: number };
    const out = await runChecked('roots-and-logarithms', req);
    const r = BigInt(out.reference as number);
    const t = BigInt(req.a) * 10n ** BigInt(2 * req.digits);
    expect(r * r <= t && (r + 1n) * (r + 1n) > t).toBe(true);
    expect(out.reference).toBe(141421356);
    expect((out.newton as number[]).at(-1)).toBe(out.reference);
    expect(out.reference_holds).toBe(true);
    // log₁₀ 2 = 0.30102999566…, truncated twice in fixed point at 10^8
    expect(Math.abs((out.log10_reference as number) - Math.log10(2) * 1e8)).toBeLessThan(3);
    // bisection's lower end never moves down
    const bis = out.bisection as number[];
    expect(bis.slice(1).every((lo, k) => lo >= bis[k])).toBe(true);
  });

  it('refuses more digits than 64 bits hold and more rungs than the digits carry', async () => {
    await expect(runChecked('roots-and-logarithms', { a: 2, digits: 9, iterations: 4, steps: 4, rungs: 4 })).rejects.toThrow();
    await expect(runChecked('roots-and-logarithms', { a: 2, digits: 4, iterations: 4, steps: 4, rungs: 13 })).rejects.toThrow();
  });

  it('its check refuses a planted lie', async () => {
    const req = await example('roots-and-logarithms');
    const out = await runChecked('roots-and-logarithms', req);
    expect(await checks('roots-and-logarithms', req, out)).toBe(true);
    expect(await checks('roots-and-logarithms', req, { ...out, reference: (out.reference as number) + 1 })).toBe(false);
    const newton = [...(out.newton as number[])];
    newton[5] -= 1;
    expect(await checks('roots-and-logarithms', req, { ...out, newton })).toBe(false);
    const bits = [...(out.ladder_bits as number[])];
    bits[2] = 1 - bits[2];
    expect(await checks('roots-and-logarithms', req, { ...out, ladder_bits: bits })).toBe(false);
  });
});
