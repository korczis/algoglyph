// The pcg-random package, read from disk and run on the lab module (the Rust runtime in wasm): every
// reference case, random requests judged by the closed form, both ends of every parameter, the jump
// against single steps, going on from the state it leaves, what it refuses, and each exercise's
// mutation caught by the properties it names.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIMITS, PROPERTIES, stateAfter, thresholdOf, VALIDATORS, wordOf, type PcgRequest } from '../../../src/contract/pcg-random.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { testClient } from '../../../test/support/lab';
import { ints } from '../../../test/support/package';

const DIR = 'algorithms/pcg-random';
const source = readFileSync(`${DIR}/algorithm.rhai`, 'utf8');
const contract = JSON.parse(readFileSync(`${DIR}/contract.json`, 'utf8')) as Contract & {
  declarations: { pedagogy: { exercises: { id: string; input: PcgRequest; mutations: { find: string; replace: string }[]; violates: string[] }[] } };
};
const file = JSON.parse(readFileSync(`${DIR}/cases.json`, 'utf8')) as {
  cases: { id: string; input: PcgRequest; expect: { values: number[] } }[];
  refused: { id: string; validator: string; input: PcgRequest }[];
};
const lab = testClient();

interface Output {
  values: number[]; words: number; thrown_away: number; threshold: number; state_high: number; state_low: number;
  steps: { outcome: string; word: number }[];
}

/** The package's answer, judged on the way: the oracle holds and the package's own check passes. */
async function answer(input: PcgRequest): Promise<Output> {
  const e = await evaluate(lab, contract, source, input as never);
  expect(e.status, `${e.message} for ${JSON.stringify(input)}`).toBe('ok');
  expect(e.verdict, JSON.stringify(input)).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck, JSON.stringify(input)).toBe(true);
  return e.output as unknown as Output;
}

const DEMO: PcgRequest = { seed: 42, stream: 54, skip: 0, bound: 0, count: 6 };

describe('pcg-random (algorithm.rhai)', () => {
  it('answers every reference case', async () => {
    for (const c of file.cases) expect((await answer(c.input)).values, c.id).toEqual(c.expect.values);
  });

  it('agrees with the closed form on requests drawn across every range', async () => {
    const top = Number.MAX_SAFE_INTEGER;
    const part = (salt: number) => ints(24, 2 ** 26, salt).map((v, i) => Math.min(top, v * 2 ** (i % 28)));
    const [seeds, streams, skips] = [part(3), part(5), part(7)];
    const bounds = ints(24, 2 ** 31, 11).map((v, i) => (i % 4 ? Math.max(1, v >>> (i % 30)) : 0));
    for (let i = 0; i < seeds.length; i++) await answer({ seed: seeds[i], stream: streams[i], skip: skips[i], bound: bounds[i], count: 1 + 7 * i });
  });

  it('reaches both ends of every parameter', async () => {
    for (const [key, ends] of Object.entries(LIMITS)) for (const v of ends) await answer({ ...DEMO, [key]: v });
    const out = await answer({ seed: LIMITS.seed[1], stream: LIMITS.stream[1], skip: LIMITS.skip[1], bound: 2 ** 31 + 1, count: LIMITS.count[1] });
    // just over half the range: almost every second word is thrown away
    expect(out.thrown_away).toBeGreaterThan(850);
    expect(out.steps.some((s) => s.outcome === 'thrown away')).toBe(true);
  });

  it('jumps to where single words lead, and can be gone on from where it stopped', async () => {
    const whole = (await answer({ ...DEMO, count: 300 })).values;
    for (const skip of [1, 2, 31, 64, 255]) expect((await answer({ ...DEMO, skip, count: 40 })).values).toEqual(whole.slice(skip, skip + 40));
    const first = await answer({ ...DEMO, bound: 6, count: 50 });
    const rest = await answer({ ...DEMO, bound: 6, count: 50, skip: first.words });
    expect([...first.values, ...rest.values]).toEqual((await answer({ ...DEMO, bound: 6, count: 100 })).values);
  });

  it('gives every number below a bound about as often as the others', async () => {
    const { values } = await answer({ seed: 5, stream: 5, skip: 0, bound: 8, count: 1024 });
    const faces = Array.from({ length: 8 }, (_, f) => values.filter((v) => v === f).length);
    // chi-square with 7 degrees of freedom: above 24.3 once in a thousand fair samples
    expect(faces.reduce((s, n) => s + (n - 128) ** 2 / 128, 0)).toBeLessThan(24.3);
  });

  it('refuses every listed request by the contract and by the package\'s own bounds', async () => {
    expect(file.refused.length).toBeGreaterThanOrEqual(6);
    for (const r of file.refused) {
      expect(VALIDATORS[r.validator].check(r.input), r.id).not.toBeNull();
      expect((await evaluate(lab, contract, source, r.input as never)).status, r.id).toBe('precondition');
    }
    await lab.ask({ op: 'install', name: 'pcg-random', source });
    for (const input of [{ ...DEMO, count: 1025 }, { ...DEMO, bound: 2 ** 32 }, { ...DEMO, stream: -1 }]) {
      expect((await lab.ask({ op: 'invoke', id: 'user.pcg-random', input })).ok, JSON.stringify(input)).toBe(false);
    }
  });

  it('each exercise\'s mutation is caught by the properties it names', async () => {
    const { exercises } = contract.declarations.pedagogy;
    expect(exercises).toHaveLength(4);
    for (const x of exercises) {
      const e = await evaluate(lab, contract, mutate(source, x.mutations), x.input as never);
      const named = (e.verdict?.violations ?? []).map((v) => v.property);
      expect(named.sort(), `${x.id}: ${JSON.stringify(e.verdict)}`).toEqual([...x.violates].sort());
      expect(e.ownCheck, x.id).toBe(x.id === 'check-lies');
    }
  });

  it('the judge names what is wrong with an answer that was changed', async () => {
    const input = { ...DEMO, bound: 2 ** 31 + 1, count: 12 };
    const out = await answer(input) as unknown as Record<string, unknown>;
    const steps = out.steps as Record<string, unknown>[];
    const but = (row: Record<string, unknown>) => ({ ...out, steps: [{ ...steps[0], ...row }, ...steps.slice(1)] });
    const wrong: [string, Record<string, unknown>, RegExp][] = [
      ['words-by-closed-form', { ...out, values: [] }, /holds 0 numbers/],
      ['words-by-closed-form', { ...out, values: undefined }, /holds no numbers/],
      ['fair-threshold', { ...out, threshold: 0 }, /threshold is 0/],
      ['fair-threshold', { ...out, words: 12 }, /12 words read/],
      ['fair-threshold', { ...out, thrown_away: 0 }, /0 words thrown away/],
      ['end-state-by-closed-form', { ...out, state_low: -1 }, /32-bit halves/],
      ['end-state-by-closed-form', { ...out, state_low: 1 }, /the closed form gives/],
      ['word-trace-replays', { ...out, steps: undefined }, /no rows/],
      ['word-trace-replays', but({ turn: 'far' }), /turn is "far"/],
      ['word-trace-replays', but({ state_low: 1 }), /read from state/],
      ['word-trace-replays', but({ folded: 1 }), /folded 1/],
      ['word-trace-replays', but({ outcome: steps[0].outcome === 'kept' ? 'thrown away' : 'kept' }), /against the threshold/],
    ];
    for (const [id, o, why] of wrong) expect(PROPERTIES[id].check(input, o), id).toMatch(why);
  });

  it('the closed form takes the same start and step as the definition', () => {
    const a = 6_364_136_223_846_793_005n, wrap = (1n << 64n) - 1n, c = 109n;
    let s = ((c + 42n) * a + c) & wrap;
    for (let n = 0n; n < 100n; n++) {
      expect(stateAfter(42, 54, n)).toBe(s);
      s = (s * a + c) & wrap;
    }
    expect(wordOf(0n)).toEqual({ folded: 0, turn: 0, word: 0 });
    expect([0, 1, 3, 2 ** 31, 2 ** 31 + 1].map(thresholdOf)).toEqual([0, 0, 1, 0, 2 ** 31 - 1]);
  });
});
