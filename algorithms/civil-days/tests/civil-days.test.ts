// The civil-days package, read from disk and run on the lab module (the Rust runtime in wasm): its
// day numbers and weekdays against JavaScript's own Date.UTC (a reference that shares no step with
// Hinnant's eras), every reference case, both bounds, the trace replayed by the contract's oracle,
// what it refuses, and the exercises' mutations caught by the properties they name.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { daysCounted, dateOfDays, isLeap, monthLength, VALIDATORS, zellerWeekday } from '../../../src/contract/civil-days.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { testClient } from '../../../test/support/lab';
import { ints } from '../../../test/support/package';

const DIR = 'algorithms/civil-days';
const source = readFileSync(`${DIR}/algorithm.rhai`, 'utf8');
const contract = JSON.parse(readFileSync(`${DIR}/contract.json`, 'utf8')) as Contract;
const file = JSON.parse(readFileSync(`${DIR}/cases.json`, 'utf8')) as {
  cases: { id: string; input: Request; expect: { days: number; weekday: number } }[];
  refused: { id: string; validator: string; input: Request }[];
};
const lab = testClient();

interface Request { year: number; month: number; day: number }
interface Output { days: number; weekday: number; day_of_year: number; leap: boolean; steps: Record<string, unknown>[] }

/** The package's answer, judged on the way: the oracle holds and the package's own check passes. */
async function answer(input: Request, src = source): Promise<Output> {
  const e = await evaluate(lab, contract, src, input);
  expect(e.status, `${e.message} for ${JSON.stringify(input)}`).toBe('ok');
  expect(e.verdict, JSON.stringify(input)).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e.output as unknown as Output;
}

/** Days since 1970-01-01 and the ISO weekday by JavaScript's Date, within its range. */
function byDate({ year, month, day }: Request): { days: number; weekday: number } {
  const t = new Date(0);
  t.setUTCFullYear(year, month - 1, day);
  t.setUTCHours(0, 0, 0, 0);
  return { days: Math.round(t.getTime() / 864e5), weekday: ((t.getUTCDay() + 6) % 7) + 1 };
}

describe('civil-days (algorithm.rhai)', () => {
  it('answers every reference case', async () => {
    for (const c of file.cases) {
      const out = await answer(c.input);
      expect({ days: out.days, weekday: out.weekday }, c.id).toEqual(c.expect);
    }
  });

  it('agrees with Date.UTC on dates across Date\'s whole range, and turns each back', async () => {
    const years = ints(40, 2 * 271_000, 7).map((v) => v - 271_000);
    const months = ints(40, 12, 11).map((v) => v + 1);
    const days = ints(40, 31, 13).map((v) => v + 1);
    for (let i = 0; i < years.length; i++) {
      const input = { year: years[i], month: months[i], day: Math.min(days[i], monthLength(years[i], months[i])) };
      const out = await answer(input);
      expect({ days: out.days, weekday: out.weekday }, JSON.stringify(input)).toEqual(byDate(input));
      expect(out.steps[1]).toMatchObject({ phase: 'to-date', year: input.year, month: input.month, day: input.day });
    }
  });

  it('crosses every era boundary and leap day of a 400-year cycle on both sides of year 0', async () => {
    for (const year of [-401, -400, -1, 0, 1, 99, 100, 399, 400, 1600, 1700, 2000, 2100]) {
      for (const [month, day] of [[2, 28], [3, 1], [12, 31], [1, 1]]) {
        const out = await answer({ year, month, day });
        expect(out.days).toBe(byDate({ year, month, day }).days);
        expect(out.leap).toBe(isLeap(year));
      }
      if (isLeap(year)) expect((await answer({ year, month: 2, day: 29 })).day_of_year).toBe(60);
    }
  });

  it('reaches both declared bounds, beyond Date\'s range, by the year count', async () => {
    for (const input of [{ year: -1_000_000, month: 1, day: 1 }, { year: 1_000_000, month: 12, day: 31 }]) {
      const out = await answer(input);
      expect(out.days).toBe(Number(daysCounted(input.year, input.month, input.day)));
      expect(out.weekday).toBe(zellerWeekday(input.year, input.month, input.day));
      expect(dateOfDays(out.days)).toEqual(input);
    }
  });

  it('refuses every listed request, by the contract\'s validator and by the package itself', async () => {
    expect(file.refused.length).toBeGreaterThanOrEqual(3);
    for (const r of file.refused) {
      expect(VALIDATORS[r.validator].check(r.input), r.id).not.toBeNull();
      const e = await evaluate(lab, contract, source, r.input);
      expect(e.status, r.id).toBe('precondition');
    }
    // the package's own refusal, apart from the contract: a day its month does not have
    await lab.ask({ op: 'install', name: 'civil-days', source });
    const env = await lab.ask({ op: 'invoke', id: 'user.civil-days', input: { year: 2023, month: 2, day: 29 } });
    expect(env.ok).toBe(false);
    expect(env.ok ? '' : env.error.message).toMatch(/2023-2 has 28 days, not 29/);
  });

  it('each exercise\'s mutation is caught by the properties it names', async () => {
    const exercises = [
      { mutations: [{ find: 'let doy = (153 * mp + 2) / 5 + d - 1;', replace: 'let doy = (153 * mp + 2) / 5 + d;' }], input: { year: 2000, month: 2, day: 29 }, violates: ['days-by-year-counting', 'date-back-by-search'] },
      { mutations: [{ find: '(if n >= 0 { n } else { n - (length - 1) }) / length', replace: 'n / length' }], input: { year: -4713, month: 11, day: 24 }, violates: ['days-by-year-counting'] },
    ];
    for (const x of exercises) {
      const e = await evaluate(lab, contract, mutate(source, x.mutations), x.input);
      const named = (e.verdict?.violations ?? []).map((v) => v.property);
      for (const p of x.violates) expect(named, `${x.mutations[0].replace}: ${JSON.stringify(e.verdict)}`).toContain(p);
      expect(e.ownCheck).toBe(false);
    }
  });
});
