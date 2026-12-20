// The interval-cover package, read from disk and run on the lab module (the Rust runtime in wasm):
// its answers after every arrival against the contract's elementary segments and the half-integer
// point grid (references that keep no covered prefix), every reference case, random requests in
// every arrival order, the bounds, the trace replayed by the oracle, what it refuses, and the
// exercises' mutations caught by the properties they name.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answersBySegments, reachBySweep, VALIDATORS } from '../../../src/contract/interval-cover.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { testClient } from '../../../test/support/lab';
import { ints } from '../../../test/support/package';

const DIR = 'algorithms/interval-cover';
const source = readFileSync(`${DIR}/algorithm.rhai`, 'utf8');
const contract = JSON.parse(readFileSync(`${DIR}/contract.json`, 'utf8')) as Contract;
const file = JSON.parse(readFileSync(`${DIR}/cases.json`, 'utf8')) as {
  cases: { id: string; input: Request; expect: Expect }[];
  refused: { id: string; validator: string; input: Request }[];
};
const lab = testClient();

interface Request { lo: number; hi: number; intervals: number[][] }
interface Expect { answers: boolean[]; covered: boolean; first_covered: number; reach: number }
interface Row { action: string; reach: number; absorbed: number[][]; waiting: number }
interface Output extends Expect { steps: Row[] }

/** The package's answer, judged on the way: the oracle holds and the package's own check passes. */
async function answer(input: Request, src = source): Promise<Output> {
  const e = await evaluate(lab, contract, src, input);
  expect(e.status, `${e.message} for ${JSON.stringify(input)}`).toBe('ok');
  expect(e.verdict, JSON.stringify(input)).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  expect(e.frameError).toBeNull();
  return e.output as unknown as Output;
}

/** Does the set cover [lo, hi], point by point over the half-integer grid: a third reference, for
 * small windows, that keeps neither a prefix nor segments (Lean's model states coverage this way). */
function coversByPoints(lo: number, hi: number, intervals: number[][]): boolean {
  for (let p = 2 * lo; p <= 2 * hi; p++) if (!intervals.some(([a, b]) => 2 * a <= p && p <= 2 * b)) return false;
  return true;
}

/** A random request with small ends, so the point grid can judge it too. */
function request(seed: number): Request {
  const r = ints(40, 1000, seed);
  const lo = (r[0] % 20) - 10;
  const hi = lo + 1 + (r[1] % 15);
  const n = r[2] % 12;
  const intervals = Array.from({ length: n }, (_, k) => {
    const a = (r[3 + 2 * k] % 40) - 20;
    return [a, a + (r[4 + 2 * k] % 10)];
  });
  return { lo, hi, intervals };
}

describe('interval-cover (algorithm.rhai)', () => {
  it('answers every reference case', async () => {
    for (const c of file.cases) {
      const out = await answer(c.input);
      const { answers, covered, first_covered, reach } = out;
      expect({ answers, covered, first_covered, reach }, c.id).toEqual(c.expect);
    }
  });

  it('agrees with the segments and the point grid on random requests, after every arrival', async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const q = request(seed);
      const out = await answer(q);
      expect(out.answers).toEqual(answersBySegments(q.lo, q.hi, q.intervals));
      q.intervals.forEach((_, k) => expect(out.answers[k], `${seed} @${k}`).toBe(coversByPoints(q.lo, q.hi, q.intervals.slice(0, k + 1))));
      expect(out.reach).toBe(reachBySweep(q.lo, q.intervals));
    }
  });

  it('gives the same final answer and reach in every order of arrival, and absorbs each start once', async () => {
    const intervals = [[0, 2], [2, 4], [4, 6], [6, 8], [1, 3], [7, 9]];
    const orders = [[0, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 0], [3, 5, 1, 4, 2, 0], [2, 0, 5, 1, 3, 4]];
    for (const o of orders) {
      const out = await answer({ lo: 0, hi: 9, intervals: o.map((i) => intervals[i]) });
      expect(out.covered).toBe(true);
      expect(out.reach).toBe(9);
      const starts = out.steps.flatMap((s) => s.absorbed.map((iv) => iv[0]));
      expect(new Set(starts).size).toBe(starts.length);
      expect(out.steps.at(-1)!.waiting).toBe(0);
    }
    // the reverse order waits for everything, and the last arrival absorbs it all
    const rev = await answer({ lo: 0, hi: 9, intervals: orders[1].map((i) => intervals[i]) });
    expect(rev.steps.at(-1)!.absorbed).toHaveLength(5);
    expect(rev.first_covered).toBe(5);
  });

  it('keeps the longer end for one start and reaches the declared bounds', async () => {
    const same = await answer({ lo: 0, hi: 9, intervals: [[4, 5], [4, 9], [4, 6], [0, 4]] });
    expect(same.steps[2].waiting).toBe(1);
    expect(same.steps[3].absorbed).toEqual([[4, 9]]);
    const T = 1_000_000_000_000;
    const far = await answer({ lo: -T, hi: T, intervals: [[0, T], [-T, 0]] });
    expect(far.answers).toEqual([false, true]);
    const many = Array.from({ length: 2000 }, (_, k) => [1999 - k, 2000 - k]);
    const long = await answer({ lo: 0, hi: 2000, intervals: many });
    expect(long.first_covered).toBe(1999);
  });

  it('refuses every listed request, by the contract\'s validator and by the package itself', async () => {
    expect(file.refused.length).toBeGreaterThanOrEqual(3);
    for (const r of file.refused) {
      expect(VALIDATORS[r.validator].check(r.input), r.id).not.toBeNull();
      const e = await evaluate(lab, contract, source, r.input);
      expect(e.status, r.id).toBe('precondition');
    }
    // the package's own refusals, apart from the contract
    await lab.ask({ op: 'install', name: 'interval-cover', source });
    for (const [input, says] of [
      [{ lo: 4, hi: 4, intervals: [] }, /the window \[4, 4\] is empty/],
      [{ lo: 0, hi: 9, intervals: [[5, 1]] }, /the interval \[5, 1\] ends before it starts/],
      [{ lo: 0, hi: 9, intervals: [[5]] }, /an interval is \[a, b\], two integers/],
    ] as const) {
      const env = await lab.ask({ op: 'invoke', id: 'user.interval-cover', input });
      expect(env.ok).toBe(false);
      expect(env.ok ? '' : env.error.message).toMatch(says);
    }
  });

  it('each exercise\'s mutation is caught by the properties it names', async () => {
    const strict = { find: 'while waiting.len() > 0 && waiting[0][0] <= reach {', replace: 'while waiting.len() > 0 && waiting[0][0] < reach {' };
    const exercises = [
      { mutations: [strict], input: { lo: 0, hi: 10, intervals: [[5, 10], [0, 5]] }, violates: ['answers-by-segments', 'reach-by-sorted-sweep'], ownCheck: false },
      { mutations: [{ find: '} else if a <= reach {', replace: '} else if a < reach {' }], input: { lo: 0, hi: 10, intervals: [[0, 5], [5, 10]] }, violates: ['cover-steps-replay'], ownCheck: true },
    ];
    for (const x of exercises) {
      const e = await evaluate(lab, contract, mutate(source, x.mutations), x.input);
      const named = (e.verdict?.violations ?? []).map((v) => v.property);
      for (const p of x.violates) expect(named, `${x.mutations[0].replace}: ${JSON.stringify(e.verdict)}`).toContain(p);
      // a trace that lies about its steps but answers right passes the package's own check
      expect(e.ownCheck).toBe(x.ownCheck);
    }
  });
});
