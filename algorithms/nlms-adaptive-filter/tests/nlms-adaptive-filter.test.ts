// The normalised LMS filter against references of its own: the reference cases proved in Lean, random signals
// against one equation a sample, one recording at many volumes, planted mutations the independent oracle must
// name, the trace's view, and the plate against its closed forms.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { moves, unexplained, type NlmsInput, type NlmsStep } from '../../../src/contract/nlms-adaptive-filter.mjs';
import { view } from '../../../src/contract/views/moved-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { follow, kernel, normalised, restsAt, shrinks } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'nlms-adaptive-filter';
const PROPS = ['one-equation-a-sample', 'a-share-of-the-error-gone', 'weights-of-all-moves'];
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: NlmsInput; expect: { taps: number; rate_of: number[]; small_of: number[]; samples: number[]; wanted: number[]; errNums: number[]; errDens: number[]; wNums: number[]; wDens: number[] } };
type Out = { weights: number[]; steps: NlmsStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['moves-explain-every-error'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: NlmsInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: NlmsInput = { samples: [10, 0, -10, 20, 10, -10], wanted: [20, 10, -20, 30, 40, -10], taps: 2, rate: 0.5, small: 0 };
const random = (rnd: () => number): NlmsInput => {
  const length = 1 + Math.floor(150 * rnd());
  const loud = 10 ** (5 * rnd() - 2);
  return { samples: Array.from({ length }, () => loud * (2 * rnd() - 1)), wanted: Array.from({ length }, () => loud * (2 * rnd() - 1)), taps: 1 + Math.floor(12 * rnd()), rate: 2 * rnd(), small: rnd() < 0.5 ? 0 : Math.min(1000, loud * loud * rnd()) };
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

  it('satisfies one equation a sample on random signals of every loudness', async () => {
    const rnd = mulberry32(12);
    for (let t = 0; t < 12; t++) await onDisk(random(rnd));
  });

  it('ends at the very same weights at every volume, and the errors carry the volume', async () => {
    const rnd = mulberry32(4);
    const quiet = { samples: Array.from({ length: 80 }, () => 2 * rnd() - 1), wanted: Array.from({ length: 80 }, () => 2 * rnd() - 1), taps: 5, rate: 0.7, small: 0 };
    const want = (await onDisk(quiet)).output as Out;
    // powers of two, so that not even the rounding differs
    for (const c of [1 / 64, 8, 512]) {
      const got = (await onDisk({ ...quiet, samples: quiet.samples.map((v) => c * v), wanted: quiet.wanted.map((v) => c * v) })).output as Out;
      expect(got.weights).toEqual(want.weights);
      expect(got.steps.map((s) => s.error)).toEqual(want.steps.map((s) => c * s.error));
    }
  });

  it('finds a path without noise from a whisper as from a shout', async () => {
    const rnd = mulberry32(3);
    const path = [0.5, -2, 1];
    for (const loud of [0.001, 1, 250]) {
      const samples = Array.from({ length: 300 }, () => loud * (2 * rnd() - 1));
      const wanted = samples.map((_, n) => path.reduce((s, h, i) => s + h * (n >= i ? samples[n - i] : 0), 0));
      const out = (await onDisk({ samples, wanted, taps: 3, rate: 1, small: 0 })).output as Out;
      out.weights.forEach((w, i) => expect(w).toBeCloseTo(path[i], 6));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof NlmsInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { wanted: [1] }, { wanted: 'x' }, { samples: [1, 1, 1, 1, 1, 1001] }]) expect(failing(over)).toEqual(['as-many-wanted']);
    for (const over of [{ taps: 0 }, { taps: 33 }, { rate: 2.1 }, { small: -1 }, { small: 'x' }]) expect(failing(over)).toEqual(['taps-rate-and-small']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['weights[i] += step', 'weights[i] -= step', 'a-share-of-the-error-gone'],
      ['let step = if power > silence() { input.rate / (input.small + power) }', 'let step = if power > silence() { input.rate }', 'one-equation-a-sample'],
      ['let step = if power > silence() { input.rate / (input.small + power) }', 'let step = if power > silence() { input.rate / (input.small + held[0] * held[0] + 1.0) }', 'one-equation-a-sample'],
      ['step * error * held[i];', 'step * error * held[0];', 'weights-of-all-moves'],
      ['after: input.wanted[n] - again', 'after: error', 'a-share-of-the-error-gone'],
    ];
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, replace).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, replace).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), replace).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, taps: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, small_of: [1, 1] } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, errNums: [1] } })).toMatch(/expects 1 errors/);
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/the moves before it leave/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, wNums: [0, 0] } })).toMatch(/not its moves/);
    // by hand: 2 wanted from 1, so a half of 2 is moved; then 2 from 2 is guessed as 2 and nothing is left
    const input: NlmsInput = { samples: [1, 2], wanted: [2, 2], taps: 1, rate: 0.5, small: 0 };
    expect(moves(input, [2, 0])).toEqual([{ power: 1, by: 1, share: 0.5 }, { power: 4, by: 0, share: 0.5 }]);
    expect(unexplained(input, [2, 0])).toBeNull();
    expect(unexplained(input, [2, 1])).toMatchObject({ n: 1, told: 2, error: 0 });
    const right: Out = { steps: [{ n: 0, guess: 0, error: 2, after: 1, power: 1 }, { n: 1, guess: 2, error: 0, after: 0, power: 4 }], weights: [1] };
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    const second = (over: object) => ({ steps: [right.steps[0], { ...right.steps[1], ...over }] });
    expect(judge({})).toBe('');
    expect(judge({ steps: undefined })).toMatch(/undefined steps for 2/);
    expect(judge(second({ power: 'x' }))).toMatch(/step 1/);
    expect(judge(second({ n: 0 }))).toMatch(/says it is sample 0/);
    expect(judge(second({ error: 1 }))).toMatch(/an error of 1, the moves before it leave 0/);
    expect(judge(second({ guess: 1 }))).toMatch(/do not make 2/);
    expect(judge(second({ after: 1 }))).toMatch(/1 asked again/);
    expect(judge(second({ power: 5 }))).toMatch(/at a power of 5/);
    expect(judge({ weights: [] })).toMatch(/0 weights for 1/);
    expect(judge({ weights: [2] })).toMatch(/weight 0: 2, the moves add up to 1/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['moved-samples'];
  const frames = [{ n: 0, guess: 0, error: 2, after: 1, power: 1 }, { n: 1, guess: 1, error: 1e-5, after: 0, power: 1 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], after: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the error before and after each move, and says both in words', () => {
    expect(view.svg(null, frames, 1).match(/data-bar="error"/g)).toHaveLength(1);
    expect(view.svg(null, frames, 9).match(/data-bar="after"/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Sample 1 of 2: off by 2.0000, and by 1.0000 asked again after the move.');
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: off by 1.00e-5, and by 0.0000 asked again after the move.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const said = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';
  const [EVEN, PLAIN] = ['Normalised, within a tenth after', 'Plain rule, within a tenth after'];

  it('moves as the oracle asks, and counts its products', () => {
    const rnd = mulberry32(9);
    const m = new Meter();
    for (let t = 0; t < 5; t++) {
      const input = random(rnd);
      const got = follow(input.samples, input.wanted, input.taps, normalised(input.rate, input.small), [1], m);
      expect(unexplained(input, [...got.error])).toBeNull();
      const M = moves(input, [...got.error]);
      got.weights.forEach((w, i) => expect(Math.abs(w - M.reduce((s, v, n) => s + v.by * (input.samples[n - i] ?? 0), 0))).toBeLessThan(1e-9 * M.reduce((s, v) => s + Math.abs(v.by) * Math.sqrt(v.power), 1)));
      expect(got.apart.at(-1)).toBeCloseTo(got.weights.reduce((s, w, i) => s + ((i ? 0 : 1) - w) ** 2, 0), 9);
    }
    expect(m.get(MUL)).toBeGreaterThan(0);
    expect(normalised(1)(0)).toBe(0);
  });

  it('stops a filter that has run away', () => {
    const ones = new Float64Array(200).fill(1);
    const gone = follow(ones, ones, 1, () => 3, [1]);
    expect(gone.apart.at(-1)).toBe(Infinity);
  });

  it('learns alike at every volume, and the plain rule does not', () => {
    const here = said(last({}), EVEN);
    for (const volume of [-20, 0, 20]) expect(said(last({ volume }), EVEN)).toBe(here);
    expect(parseFloat(said(last({ volume: -20 }), PLAIN))).toBeGreaterThan(5 * parseFloat(said(last({ volume: -10 }), PLAIN)));
    expect(said(last({ volume: 10 }), PLAIN)).toBe('runs away');
    expect(said(last({ noise: 0 }), 'Rests at a distance of (expected)')).toBe('nothing');
  });

  it('says so when it never comes near', () => {
    expect(said(last({ volume: 6 }), PLAIN)).toBe('never');
  });

  it('rests where the closed form says, for other seeds and settings', () => {
    expect(restsAt(1, 0.5)).toBe(0.5);
    for (const seed of [2, 5]) for (const over of [{}, { rate: 1 }, { rate: 0.3, noise: 0.1 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(parseFloat(said(v, 'Rests at a distance of (measured)')) - parseFloat(said(v, 'Rests at a distance of (expected)')))).toBeLessThan(1);
    }
  });

  it('shrinks the mean square of the distance as the closed form says', () => {
    const [taps, runs, long] = [8, 400, 60];
    for (const rate of [0.5, 1]) {
      const rnd = mulberry32(6);
      let [first, end] = [0, 0];
      for (let r = 0; r < runs; r++) {
        const x = Array.from({ length: long }, () => (rnd() < 0.5 ? -1 : 1));
        const goal = Array.from({ length: taps }, () => 2 * rnd() - 1);
        const wanted = x.map((_, n) => goal.reduce((s, h, i) => s + h * (x[n - i] ?? 0), 0));
        const { apart } = follow(x, wanted, taps, normalised(rate), goal);
        first += apart[taps - 1];
        end += apart[long - 1];
      }
      // the mean fall for one sample, over the samples after the filter was full
      expect(Math.abs((end / first) ** (1 / (long - taps)) - shrinks(rate, taps))).toBeLessThan(0.04);
    }
  });

  it('refuses a small fault that a wide tolerance would let through', async () => {
    const input = { samples: [0.000002, 1], wanted: [1000, 0], taps: 1, rate: 1, small: 0 };
    const plant = 'out.weights[0] = 0.25;';
    const source = text('algorithm.rhai').replace('fn run(input) {', `fn run(input) { let out = honest(input); ${plant} out }\n\nfn honest(input) {`);
    const got = await judged(source, input);
    expect(got.verdict?.violations.map((v) => v.property)).toEqual(['weights-of-all-moves']);
    expect(got.ownCheck).toBe(false);
  });
});
