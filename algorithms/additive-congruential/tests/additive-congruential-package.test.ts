// The additive generator's package against the plate's kernel: the same seeded table, the same
// 4,096 numbers and the same statistics, and the entry's claims at seeds 1–5.
import { describe, expect, it } from 'vitest';
import { chiSquare, serialCorrelation } from '../../../src/kernels/numeric/_random';
import { additive, MOD, seedTable } from '../../../src/kernels/numeric/additive-congruential';
import { checks, example, runChecked } from '../../../test/support/package';

describe('additive-congruential (algorithm.rhai)', () => {
  it('draws the plate\'s numbers from the plate\'s table at every seed', async () => {
    for (const seed of [1, 2, 3, 4, 5, 4242, 2147483647]) {
      const out = await runChecked('additive-congruential', { seed, count: 4096 });
      const init = seedTable(seed);
      expect(out.table, `seed ${seed}`).toEqual(init);
      const g = additive(init.slice());
      const xs = Array.from({ length: 4096 }, () => g.next());
      expect(out.values, `seed ${seed}`).toEqual(xs);
      const u = xs.map((x) => x / MOD);
      expect(out.chi_square as number).toBeCloseTo(chiSquare(u), 9);
      expect(out.serial_correlation as number).toBeCloseTo(serialCorrelation(u), 12);
    }
  });

  it('meets the entry\'s claims: χ² and the serial correlation inside three deviations at seeds 1–5', async () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const out = await runChecked('additive-congruential', { seed, count: 4096 });
      expect(out.chi_square as number).toBeLessThan(31.44);
      expect(Math.abs(out.serial_correlation as number)).toBeLessThanOrEqual(0.04688);
      expect(out.bit_relation_held).toBe(4096);
    }
  });

  it('every number is the sum of the words 24 and 55 places back, read from one list', async () => {
    const req = await example('additive-congruential');
    const out = await runChecked('additive-congruential', req);
    const xs = [...(out.table as number[]), ...(out.values as number[])];
    for (let n = 55; n < xs.length; n++) expect(xs[n]).toBe((xs[n - 24] + xs[n - 55]) % 2 ** 30);
  });

  it('its check refuses a planted lie', async () => {
    const req = { seed: 7, count: 64 };
    const out = await runChecked('additive-congruential', req);
    expect(await checks('additive-congruential', req, out)).toBe(true);
    const values = [...(out.values as number[])];
    values[40] ^= 2;
    expect(await checks('additive-congruential', req, { ...out, values })).toBe(false);
    expect(await checks('additive-congruential', req, { ...out, chi_square: 0 })).toBe(false);
  });
});
