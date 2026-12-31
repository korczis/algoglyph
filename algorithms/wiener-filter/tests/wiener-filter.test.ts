// The Wiener filter against references of its own: the reference cases proved in Lean, random signals judged by
// the error their weights leave, other weights that must do worse, planted mutations the independent oracle must
// name, the trace's view, and the plate against the least error of any linear filter.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { closest, inCommon, missing, type WienerInput, type WienerStep } from '../../../src/contract/wiener-filter.mjs';
import { view } from '../../../src/contract/views/growing-filter';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { bestWeights, common, humSpectrum, kernel, response } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'wiener-filter';
const PROPS = ['measured-in-common', 'error-has-nothing-in-common', 'left-is-the-squared-error'];
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: WienerInput; expect: { taps: number; samples: number[]; wanted: number[]; wNums: number[]; wDens: number[]; left_of: number[] } };
type Out = { weights: number[]; steps: WienerStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['judged-by-the-error'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: WienerInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: WienerInput = { samples: [1, 2, -1, 0, 1, 1], wanted: [2, 5, 0, -1, 2, 3], taps: 2 };
const random = (rnd: () => number): WienerInput => {
  const length = 1 + Math.floor(150 * rnd());
  const [loud, soft] = [10 ** (4 * rnd() - 1), 10 ** (4 * rnd() - 1)];
  return { samples: Array.from({ length }, () => loud * (2 * rnd() - 1)), wanted: Array.from({ length }, () => soft * (2 * rnd() - 1)), taps: 1 + Math.floor(16 * rnd()) };
};
const squares = (v: number[]) => v.reduce((s, x) => s + x * x, 0);

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk finds the proved weights and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/weights/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.taps);
    });
  }

  it('leaves errors with nothing in common with the samples, and no weights nearby do better', async () => {
    const rnd = mulberry32(21);
    for (let t = 0; t < 10; t++) {
      const input = random(rnd);
      const out = (await onDisk(input)).output as Out;
      const least = squares(missing(input, out.weights));
      const size = Math.max(...out.weights.map(Math.abs));
      for (let k = 0; k < 20; k++) expect(squares(missing(input, out.weights.map((w) => w + 0.1 * size * (2 * rnd() - 1))))).toBeGreaterThan(least);
      out.steps.forEach((s, m) => { if (m) expect(s.left).toBeLessThanOrEqual(out.steps[m - 1].left * (1 + 1e-12)); });
    }
  });

  it('takes the most weights on a long recording that foretells itself well', async () => {
    const rnd = mulberry32(2);
    let was = 0;
    const samples = Array.from({ length: 600 }, () => (was = 0.9 * was + 100 * (2 * rnd() - 1)));
    await onDisk({ samples, wanted: samples.map((_, n) => samples[n - 3] ?? 0), taps: 32 });
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof WienerInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { wanted: [1] }, { wanted: 'x' }, { samples: [0, 0, 0, 0, 0, 0] }, { samples: [1, 1, 1, 1, 1, 1001] }]) expect(failing(over)).toEqual(['signal-and-wanted']);
    for (const taps of [0, 33, 1.5]) expect(failing({ taps })).toEqual(['taps-to-weigh']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let turn = miss / power;', 'let turn = -miss / power;', 'error-has-nothing-in-common'],
      ['gap -= weights[j] * own[m - j];', 'gap -= 0.0;', 'error-has-nothing-in-common'],
      ['power *= 1.0 - turn * turn;', 'power *= 1.0;', 'error-has-nothing-in-common'],
      ['common += input.wanted[n].to_float() * input.samples[n - lag];', 'common += input.wanted[n - lag].to_float() * input.samples[n];', 'measured-in-common'],
      ['left -= gain * gap;', 'left -= gain;', 'left-is-the-squared-error'],
    ];
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, taps: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, taps: 3 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, wNums: [1] } })).toMatch(/expects 1 weights/);
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/in common with the samples/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, left_of: [1, 1] } })).toMatch(/to be left/);
    // by hand: 6 in common over a power of 2 is 3; the errors are -1 and 1, and their squares add up to 2
    const input: WienerInput = { samples: [1, 1], wanted: [2, 4], taps: 1 };
    expect(missing(input, [3])).toEqual([-1, 1]);
    expect(missing(input, [1, 1])).toEqual([1, 2, -1]);
    expect(inCommon([1, 1], [2, 4], 1)).toBe(4);
    expect(closest(input, [2])).toMatchObject({ place: 0, most: 2, error: 4 });
    const right: Out = { steps: [{ n: 0, own: 2, cross: 6, weights: [3], left: 2 }], weights: [3] };
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    const step = (over: object) => ({ steps: [{ ...right.steps[0], ...over }] });
    expect(judge({})).toBe('');
    expect(judge({ steps: undefined })).toMatch(/undefined steps for 1/);
    expect(judge(step({ own: 'x' }))).toMatch(/step 0/);
    expect(judge(step({ weights: [3, 0] }))).toMatch(/are not 1 weights/);
    expect(judge(step({ n: 1 }))).toMatch(/says it is 1/);
    expect(judge(step({ cross: 5 }))).toMatch(/the signals have 2 and 6/);
    expect(judge({ ...step({ weights: [2], left: 4 }), weights: [2] })).toMatch(/still has 2 in common/);
    expect(judge(step({ left: 1 }))).toMatch(/the weights leave 2/);
    expect(judge({ weights: [2] })).toMatch(/not those of the last step/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['growing-filter'];
  const frames = [{ n: 0, own: 8, cross: 17, weights: [2], left: 7 }, { n: 1, own: 1, cross: 9, weights: [2, -1], left: 1e-5 }];
  it('is one frame a weight, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], left: 'a' }])).toThrow(/trace step 0/);
    expect(() => adapter.frames([{ ...frames[0], weights: 'a' }])).toThrow(/are not 1 weights/);
  });

  it('draws the weights of the step and the error left, and says both in words', () => {
    expect(view.svg(null, frames, 1).match(/data-weight="now"/g)).toHaveLength(1);
    expect(view.svg(null, frames, 9).match(/data-weight="now"/g)).toHaveLength(2);
    expect(view.svg(null, frames, 9).match(/data-left/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Weight 1 of 2: the best single weight leaves a squared error of 7.0000.');
    expect(view.caption(frames, 2, 'step')).toBe('Weight 2 of 2: the best 2 weights leave a squared error of 1.00e-5.');
    expect(view.caption([], 0, 'step')).toBe('No weight computed yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 steps in the trace the script emitted, one weight more in each.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');
  const [NEW, LEAST] = ['Error on a new recording', 'Least for any linear filter'];

  it('computes weights the oracle finds nothing wrong with', () => {
    const rnd = mulberry32(5);
    const m = new Meter();
    for (let t = 0; t < 5; t++) {
      const input = random(rnd);
      const { samples, wanted, taps } = input;
      const steps = [...bestWeights(common(samples, samples, taps, m), common(samples, wanted, taps, m), squares(wanted) / samples.length, m)];
      expect(steps).toHaveLength(taps);
      for (const s of steps) {
        const { most, allowed, error, room } = closest(input, [...s.weights]);
        expect(Math.abs(most)).toBeLessThanOrEqual(allowed);
        expect(Math.abs(s.left * samples.length - error)).toBeLessThanOrEqual(room);
      }
    }
    expect(m.get(MUL)).toBeGreaterThan(0);
  });

  it('knows the hum: its spectrum has a mean of 1 and its peak at the pitch', () => {
    expect(response([0.5, 0.5], 0)).toBe(1);
    expect(response([0.5, 0.5], 0.5)).toBeCloseTo(0, 12);
    for (const tone of [0.03, 0.06, 0.25, 0.4]) {
      const hum = humSpectrum(tone);
      const at = Array.from({ length: 2000 }, (_, k) => (k + 0.5) / 4000);
      expect(at.reduce((s, f) => s + hum(f), 0) / at.length).toBeCloseTo(1, 6);
      expect(Math.abs(at.reduce((a, f) => (hum(f) > hum(a) ? f : a), 0) - tone)).toBeLessThan(0.02);
    }
  });

  it('comes near the least error on a new recording, and never far below it', () => {
    for (const seed of [2, 5]) for (const over of [{}, { noise: 2 }, { tone: 0.3 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(read(v, NEW) - read(v, LEAST))).toBeLessThan(0.5);
    }
  });

  it('gains from waiting and from more weights', () => {
    expect(read(last({ wait: 0 }), NEW)).toBeGreaterThan(read(last({}), NEW) + 1);
    expect(read(last({ taps: 2 }), NEW)).toBeGreaterThan(read(last({}), NEW) + 5);
  });

  it('refuses weights that are large against one another and leave more than none would', () => {
    const over = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };
    const samples = Array.from({ length: 32 }, (_, i) => (i < 15 ? over(14, i) / 4 : 0)), wanted = samples.map(() => 0), input = { samples, wanted, taps: 32 };
    const weights = Array.from({ length: 32 }, (_, j) => (-1) ** j * over(31, j));
    const steps = weights.map((_, n) => ({ n, own: inCommon(samples, samples, n), cross: 0, left: 0, weights: n < 31 ? Array(n + 1).fill(0) : weights }));
    const verdict = ORACLES['judged-by-the-error'].judge(input, { steps, weights }, PROPS);
    expect(verdict.violations.map((v: { property: string }) => v.property)).toEqual(['left-is-the-squared-error']);
  });
});
