// The Savitzky-Golay filter against references of its own: the reference cases proved in Lean, the tables of
// the 1964 paper, random signals against a fit for every window, planted mutations the independent oracle
// must name, the trace's view, and the plate's noise measured against the weights.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { fit, weightsOf, type SavgolInput, type SavgolStep } from '../../../src/contract/savitzky-golay.mjs';
import { view } from '../../../src/contract/views/fitted-values';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { design, kernel, smooth } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'savitzky-golay';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: SavgolInput; expect: { half: number; degree: number; den: number; samples: number[]; fits: number[][]; nums: number[] } };
type Out = { weights: number[]; noise: number; steps: SavgolStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['a-fit-for-every-window'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: SavgolInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: SavgolInput = { samples: [0, 1, 4, 9, 16, 35, 36, 49, 64], half: 2, degree: 2 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('has the whole-number weights of the 1964 tables', async () => {
    const tables: [number, number, number, number[]][] = [
      [2, 2, 35, [-3, 12, 17, 12, -3]], [3, 2, 21, [-2, 3, 6, 7, 6, 3, -2]], [3, 4, 231, [5, -30, 75, 131, 75, -30, 5]], [4, 3, 231, [-21, 14, 39, 54, 59, 54, 39, 14, -21]],
    ];
    for (const [half, degree, over, want] of tables) {
      const out = (await onDisk({ samples: new Array(2 * half + 1).fill(1), half, degree })).output as Out;
      want.forEach((w, i) => expect(out.weights[i] * over).toBeCloseTo(w, 10));
    }
  });

  it('agrees with a fit for every window on random signals, for every degree', async () => {
    const rnd = mulberry32(5);
    for (let t = 0; t < 14; t++) {
      const half = 1 + Math.floor(24 * rnd());
      const samples = Array.from({ length: 2 * half + 1 + Math.floor(60 * rnd()) }, () => 200 * rnd() - 100);
      await onDisk({ samples, half, degree: Math.min(t % 7, 2 * half) });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof SavgolInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [1, 2, 3] }, { samples: 'x' }, { half: 26 }, { samples: [...EX.samples, 2e6] }]) expect(failing(over)).toEqual(['samples-that-fill-a-window']);
    for (const over of [{ degree: -1 }, { degree: 5 }, { degree: 1.5 }]) expect(failing(over)).toEqual(['degree-below-the-width']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last: whether the package's own check sees it; it does not judge the ends
    const planted: [string, string, string, boolean][] = [
      ['- share * before[i]', '', 'weights-of-one-click', false],
      ['let row = rows[n - start];', 'let row = rows[half];', 'values-of-the-best-fit', true],
      ['noise += w * w;', 'noise += w;', 'weights-of-one-click', false],
      ['moved: value - input.samples[n]', 'moved: input.samples[n] - value', 'values-of-the-best-fit', false],
      ['for k in 0..=degree {\n        let size', 'for k in 0..degree {\n        let size', 'values-of-the-best-fit', false],
    ];
    for (const [find, replace, property, own] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, find).toBe(own);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, degree: 9 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, half: 1 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the fits give/);
    expect(fit([1, 2, 6], 1).map((v) => Math.round(6 * v))).toEqual([18, 15]);
    const input = { samples: [1, 2, 3], half: 1, degree: 1 };
    const judge = (steps: unknown) => oracle.judge(input, { steps }, ['values-of-the-best-fit']).violations[0]?.message;
    const right = [1, 2, 3].map((value, n) => ({ n, start: 0, value, moved: 0 }));
    expect(judge(right)).toBeUndefined();
    expect(judge([])).toMatch(/0 steps/);
    expect(judge(right.map((s) => ({ ...s, value: 'x' })))).toMatch(/step 0/);
    expect(judge(right.map((s) => ({ ...s, start: 1 })))).toMatch(/said to start at 1/);
    expect(judge(right.map((s) => ({ ...s, value: 9 })))).toMatch(/the fit gives/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['fitted-values'];
  const frames = [{ n: 0, start: 0, value: 1, moved: 0 }, { n: 1, start: 0, value: 2.5, moved: 0.5 }, { n: 2, start: 0, value: 3, moved: 0 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], start: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the values shown and the window of the last, and says each in words', () => {
    const input = { samples: [1, 2, 3], half: 1 };
    expect(view.svg(input, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/data-sample/g)).toHaveLength(3);
    expect(view.svg(input, frames, 1)).toMatch(/<rect/);
    expect(view.svg(input, frames, 0)).not.toMatch(/<rect/);
    expect(view.svg({ samples: ['<b>'], half: '<i>' }, frames, 2)).not.toMatch(/<b>|<i>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 3: moved by 0.5000 to 2.5000, its window from sample 1.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('3 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('has the weights the oracle finds with single clicks, and keeps polynomials at the ends too', () => {
    for (const [half, degree] of [[3, 0], [5, 2], [8, 4], [20, 6]]) weightsOf(half, degree).forEach((w, i) => expect(design(half, degree)[half][i]).toBeCloseTo(w, 9));
    const cubic = Float64Array.from({ length: 30 }, (_, n) => ((n - 9) / 5) ** 3);
    smooth(cubic, 4, 3).forEach((v, n) => expect(v).toBeCloseTo(cubic[n], 10));
    const m = new Meter();
    smooth(cubic, 4, 3, m);
    expect(m.get(MUL)).toBe(9 * 30);
  });

  it('leaves the noise its weights promise, for other seeds and settings', () => {
    for (const seed of [2, 3]) for (const over of [{}, { degree: 0 }, { half: 20, degree: 2 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(parseFloat(read(v, 'Noise power left (measured)')) - parseFloat(read(v, 'By the squared weights')))).toBeLessThan(1.2);
    }
    const through = last({ half: 3, degree: 6 });
    expect(read(through, 'Narrowest peak, without noise')).toBe('1.000');
    expect(Number(read(through, 'The same after a mean'))).toBeLessThan(0.8);
  });
});
