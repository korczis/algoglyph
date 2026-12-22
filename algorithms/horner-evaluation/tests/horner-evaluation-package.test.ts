// Horner's package against the plate's kernel (Horner, running powers and powers from scratch,
// each with its meter) and an independent BigInt power sum, at integer points where all of them
// are exact.
import { describe, expect, it } from 'vitest';
import { Meter } from '../../../src/engines/numeric/trace';
import { horner, naive, runningPowers } from '../../../src/kernels/numeric/horner-evaluation';
import { checks, example, runChecked } from '../../../test/support/package';

/** Σ a_k·x^k in BigInt, every power from 1n. */
const powerSum = (a: number[], x: number) =>
  a.reduce((s, c, k) => s + BigInt(c) * BigInt(x) ** BigInt(k), 0n);

describe('horner-evaluation (algorithm.rhai)', () => {
  it('evaluates the reference polynomial at its 49 points as the kernel and a BigInt sum do', async () => {
    const req = (await example('horner-evaluation')) as { coefficients: number[]; points: number[] };
    expect(req.points).toHaveLength(49);
    const out = await runChecked('horner-evaluation', req);
    const n = req.coefficients.length - 1;
    expect(n).toBe(9);
    req.points.forEach((x, j) => {
      const mh = new Meter(); const mr = new Meter(); const mn = new Meter();
      const partial: number[] = [];
      const v = horner(req.coefficients, x, mh, partial);
      expect((out.values as number[])[j]).toBe(v);
      expect(BigInt((out.values as number[])[j])).toBe(powerSum(req.coefficients, x));
      expect((out.nested as number[][])[j]).toEqual(partial);
      expect(runningPowers(req.coefficients, x, mr)).toBe(v);
      expect(naive(req.coefficients, x, mn)).toBe(v);
      expect([out.horner_multiplications, out.horner_additions]).toEqual([mh.get('mul'), mh.get('add')]);
      expect(out.running_multiplications).toBe(mr.get('mul'));
      expect(out.scratch_multiplications).toBe(mn.get('mul'));
      expect(out.additions_each).toBe(mn.get('add'));
    });
    // the entry's claims: 9 multiplications and 9 additions an evaluation, 49 · 9 = 441 in all
    expect([out.horner_multiplications, out.horner_additions]).toEqual([9, 9]);
    expect(out.total_horner_multiplications).toBe(441);
    expect([out.running_multiplications, out.scratch_multiplications]).toEqual([17, 45]);
    expect(out.largest_difference).toBe(0);
  });

  it('degree 16 costs 16 multiplications against 136 from scratch', async () => {
    const out = await runChecked('horner-evaluation', { coefficients: new Array(17).fill(1), points: [-2, -1, 0, 1, 2] });
    expect([out.horner_multiplications, out.horner_additions]).toEqual([16, 16]);
    expect([out.running_multiplications, out.scratch_multiplications]).toEqual([31, 136]);
    // 1 + 2 + … + 2^16 = 2^17 − 1
    expect((out.values as number[])[4]).toBe(2 ** 17 - 1);
  });

  it('vanishes at the roots of (x − 1)(x − 2)(x − 3), and a constant costs nothing', async () => {
    const out = await runChecked('horner-evaluation', { coefficients: [-6, 11, -6, 1], points: [0, 1, 2, 3, 4] });
    expect(out.values).toEqual([-6, 0, 0, 0, 6]);
    const flat = await runChecked('horner-evaluation', { coefficients: [5], points: [3] });
    expect(flat.values).toEqual([5]);
    expect([flat.horner_multiplications, flat.running_multiplications, flat.scratch_multiplications]).toEqual([0, 0, 0]);
  });

  it('refuses a request whose values could pass 2^53', async () => {
    await expect(runChecked('horner-evaluation', { coefficients: [1, 1, 1], points: [100_000_000] })).rejects.toThrow(/2\^53/);
    await expect(runChecked('horner-evaluation', { coefficients: [], points: [1] })).rejects.toThrow();
  });

  it('its check refuses a planted lie', async () => {
    const req = await example('horner-evaluation');
    const out = await runChecked('horner-evaluation', req);
    expect(await checks('horner-evaluation', req, out)).toBe(true);
    const values = [...(out.values as number[])];
    values[10] += 1;
    expect(await checks('horner-evaluation', req, { ...out, values })).toBe(false);
    expect(await checks('horner-evaluation', req, { ...out, horner_multiplications: 10 })).toBe(false);
  });
});
