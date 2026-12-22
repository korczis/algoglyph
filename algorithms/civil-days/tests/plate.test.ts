// The plate's own arithmetic (plate/kernel.ts) against the contract's oracle, which counts days by
// whole years and months, and the run it draws: one step per piece of the computation, the date
// back at the end, the era's bars and the leap rule's drift derived from the calendar itself.
import { describe, expect, it } from 'vitest';
import { daysCounted, dateOfDays, isLeap as oracleLeap, monthLength as oracleLength } from '../../../src/contract/civil-days.mjs';
import { backward, dateOf, forward, isLeap, kernel, monthLength, monthStarts, yearStarts } from '../plate/kernel';
import { ints } from '../../../test/support/package';

describe('civil-days plate kernel', () => {
  it('converts both ways as the oracle counts, across both signs of the year', () => {
    const years = ints(300, 8001, 3).map((v) => v - 4000);
    const months = ints(300, 12, 5).map((v) => v + 1);
    const days = ints(300, 31, 9).map((v) => v + 1);
    years.forEach((y, i) => {
      const m = months[i];
      const d = Math.min(days[i], monthLength(y, m));
      expect(monthLength(y, m)).toBe(oracleLength(y, m));
      expect(isLeap(y)).toBe(oracleLeap(y));
      const f = forward(y, m, d);
      expect(f.days).toBe(Number(daysCounted(y, m, d)));
      expect(f.yoe).toBeGreaterThanOrEqual(0);
      expect(f.yoe).toBeLessThan(400);
      const b = backward(f.days);
      expect({ year: b.year, month: b.month, day: b.day }).toEqual({ year: y, month: m, day: d });
      expect(dateOfDays(f.days)).toEqual({ year: y, month: m, day: d });
    });
  });

  it('an era holds 146097 days in 400 March years, and the March months start where the line says', () => {
    const starts = yearStarts();
    expect(starts[400]).toBe(146097);
    expect(monthStarts()).toEqual([0, 31, 61, 92, 122, 153, 184, 214, 245, 275, 306, 337, 367]);
  });

  it('clamps the chosen day to its month and keeps the month in range', () => {
    expect(dateOf({ year: 2023, month: 2, day: 31 })).toEqual({ y: 2023, m: 2, d: 28 });
    expect(dateOf({ year: 2024, month: 14, day: 0 })).toEqual({ y: 2024, m: 12, d: 1 });
    expect(dateOf({})).toEqual({ y: 2000, m: 2, d: 29 });
  });

  it('runs one step per piece of the computation and ends with the same date', () => {
    for (const params of [{ year: 2000, month: 2, day: 29 }, { year: -4713, month: 11, day: 24 }, { year: 1999, month: 12, day: 31 }]) {
      const run = kernel.run({ seed: 1, params });
      expect(run.panels).toHaveLength(2);
      expect(run.steps).toHaveLength(8);
      const last = run.steps.at(-1)!.stats;
      const date = `${params.year}-${String(params.month).padStart(2, '0')}-${String(params.day).padStart(2, '0')}`;
      expect(last[0]).toEqual({ label: 'Date', value: date });
      expect(last.at(-1)!.value).toBe(`${date}, the same date`);
      expect(last.find((s) => s.label === 'Days since 1970-01-01')!.value).toContain(String(Math.abs(Number(daysCounted(params.year, params.month, params.day)))).slice(-3));
      // the marks appear as the steps reach them: the year of era from step 3, its label from 5
      expect(run.steps[0].layers.length).toBeLessThan(run.steps[4].layers.length);
      const drift = run.chart!.series[0].points;
      expect(drift).toHaveLength(401);
      expect(drift[400][1]).toBeCloseTo(0, 9);
    }
  });
});
