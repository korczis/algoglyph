// The LMS filter against references of its own: the reference cases proved in Lean, random signals against
// guesses made without weights, planted mutations the independent oracle must name, the trace's view, and
// the plate's settled error against its closed form.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { learnt, type LmsInput } from '../../../src/contract/lms-adaptive-filter.mjs';
import { view } from '../../../src/contract/views/learning-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { adapt, kernel, settled } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'lms-adaptive-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: LmsInput; expect: { taps: number; rate_of: number[]; samples: number[]; wanted: number[]; errNums: number[]; errDens: number[]; wNums: number[]; wDens: number[] } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['no-weights-kept'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: LmsInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: LmsInput = { samples: [1, 0, -1, 2, 1, -1], wanted: [2, 1, -2, 3, 4, -1], taps: 2, rate: 0.25, normalised: false };
const random = (rnd: () => number, normalised: boolean): LmsInput => {
  const length = 1 + Math.floor(150 * rnd());
  const taps = 1 + Math.floor(12 * rnd());
  const loud = normalised ? 100 : 1;
  return { samples: Array.from({ length }, () => loud * (2 * rnd() - 1)), wanted: Array.from({ length }, () => loud * (2 * rnd() - 1)), taps, rate: normalised ? 1.9 * rnd() : rnd() / taps, normalised };
};

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk makes the proved errors and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/errors/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with guesses made without weights on random signals, plain and normalised', async () => {
    const rnd = mulberry32(12);
    for (let t = 0; t < 12; t++) await onDisk(random(rnd, t % 2 === 1));
  });

  it('finds a path without noise, normalised, however loud the input', async () => {
    const rnd = mulberry32(3);
    const path = [0.5, -2, 1];
    for (const loud of [0.01, 1, 500]) {
      const samples = Array.from({ length: 300 }, () => loud * (2 * rnd() - 1));
      const wanted = samples.map((_, n) => path.reduce((s, h, i) => s + h * (n >= i ? samples[n - i] : 0), 0) / 4);
      const out = (await onDisk({ samples, wanted, taps: 3, rate: 1, normalised: true })).output as { weights: number[] };
      out.weights.forEach((w, i) => expect(w).toBeCloseTo(path[i] / 4, 6));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof LmsInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { wanted: [1] }, { wanted: 'x' }, { samples: [1, 1, 1, 1, 1, 1001] }]) expect(failing(over)).toEqual(['samples-and-wanted']);
    for (const over of [{ taps: 0 }, { taps: 33 }, { rate: 2.1 }, { normalised: 1 }]) expect(failing(over)).toEqual(['taps-and-rate']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string, boolean][] = [
      ['weights[i] += step', 'weights[i] -= step', 'errors-from-the-errors-before', false],
      ['step * error * held[i];', 'step * error * held[0];', 'weights-from-the-errors', false],
      ['held.insert(0, x.to_float());\n        held.pop();', 'held.push(x.to_float());\n        held.remove(0);', 'weights-from-the-errors', false],
      ['smaller rate";\n        }\n        let step = if !input.normalised { input.rate } else if power > silence() { input.rate / power }', 'smaller rate";\n        }\n        let step = if !input.normalised { input.rate } else if power > silence() { input.rate }', 'errors-from-the-errors-before', true],
    ];
    for (const [find, replace, property, normalised] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), { ...EX, normalised });
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), { ...EX, normalised });
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, taps: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, taps: 3 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, errNums: [1] } })).toMatch(/expects errors/);
    const right = learnt(EX);
    const judge = (over: object) => oracle.judge(EX, { ...right, ...over }, ['errors-from-the-errors-before', 'weights-from-the-errors']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: right.steps.map((s) => ({ ...s, power: 'x' })) })).toMatch(/step 0/);
    expect(judge({ steps: right.steps.map((s) => ({ ...s, guess: s.guess + 1 })) })).toMatch(/the errors before add up/);
    expect(judge({ weights: [0, 0] })).toMatch(/weight 0/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['learning-samples'];
  const frames = [{ n: 0, guess: 0, error: 2, power: 1 }, { n: 1, guess: 1, error: 1, power: 1 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], error: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    expect(view.svg(null, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(null, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: guessed 1.0000, off by 1.0000.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('learns as the oracle does', () => {
    const input = random(mulberry32(9), false);
    const m = new Meter();
    const got = adapt(input.samples, input.wanted, input.taps, input.rate, [1], m);
    const want = learnt(input);
    want.steps.forEach((s, n) => expect(got.error[n]).toBeCloseTo(s.error, 9));
    want.weights.forEach((w, i) => expect(got.weights[i]).toBeCloseTo(w, 9));
    expect(got.apart.at(-1)).toBeCloseTo(want.weights.reduce((s, w, i) => s + ((i ? 0 : 1) - w) ** 2, 0), 9);
    expect(m.get(MUL)).toBe(2 * input.taps * input.samples.length);
  });

  it('settles where the closed form says, for other seeds and settings', () => {
    expect(settled(1, 8, 0)).toBe(1);
    for (const seed of [2, 5]) for (const over of [{}, { rate: 0.12 }, { rate: 0.05, taps: 12, noise: 0.5 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(read(v, 'Error power, settled (measured)') - read(v, 'Noise and what the steps stir up'))).toBeLessThan(0.15);
    }
  });

  it('says so when the weights never come near', () => {
    expect(last({ rate: 0.12, taps: 16, noise: 0.5 }).stats.at(-1)!.value).toBe('never');
  });
});
