// The Moog ladder against references of its own: the reference cases proved in Lean, random sounds against five
// equations solved by elimination and against the whole ladder as one recursion of the fourth order, planted
// mutations the independent oracle must name, the trace's view, and the plate's tones against the law.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { eliminate, ladder as solved, pullAt, type LadderInput, type LadderStep } from '../../../src/contract/moog-ladder-filter.mjs';
import { view } from '../../../src/contract/views/ladder-stages';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { gain, heard, kernel, ladder } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'moog-ladder-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: LadderInput; expect: { resonance_of: number[]; pull_nums: number[]; pull_dens: number[]; samples: number[]; nums: number[]; dens: number[] } };
type Out = { steps: LadderStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['five-equations-at-once'];
const PROPS = ['pull-is-the-tangent', 'loop-without-a-delay', 'stages-one-after-another'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: LadderInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: LadderInput = { samples: [4, 0, 0, 1, 0, 0], sample_rate: 48000, cutoffs: [6000], resonance: 2 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved numbers and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/outputs/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('is one recursion of the fourth order when the cut-off stands still', async () => {
    const rnd = mulberry32(4);
    const four = (a: number, b: number) => [a ** 4, 4 * a ** 3 * b, 6 * a * a * b * b, 4 * a * b ** 3, b ** 4];
    for (let t = 0; t < 6; t++) {
      const input = { samples: Array.from({ length: 1 + Math.floor(150 * rnd()) }, () => 2 * rnd() - 1), sample_rate: 48000, cutoffs: [2000 + 18000 * rnd()], resonance: 4 * rnd() };
      const { steps } = (await onDisk(input)).output as Out;
      const g = pullAt(input, 0);
      const top = four(g, g);
      const low = four(1 + g, g - 1).map((v, i) => v + input.resonance * top[i]);
      steps.forEach((_, n) => {
        const [left, right] = [low.reduce((s, c, i) => s + c * (steps[n - i]?.value ?? 0), 0), top.reduce((s, c, i) => s + c * (input.samples[n - i] ?? 0), 0)];
        expect(Math.abs(left - right)).toBeLessThan(1e-9 * low[0]);
      });
    }
  });

  it('holds when the cut-off is thrown about, from end to end', async () => {
    const rnd = mulberry32(9);
    const samples = Array.from({ length: 200 }, () => 100 * (2 * rnd() - 1));
    for (const resonance of [0, 1.5, 4]) await onDisk({ samples, sample_rate: 48000, cutoffs: samples.map((_, n) => 48000 * (n % 3 ? 0.001 + 0.498 * rnd() : [0.001, 0.499][n % 2])), resonance });
  });

  it('sings by itself at four, and falls silent below', async () => {
    const click = [1, ...new Array(399).fill(0)];
    const late = async (resonance: number) => ((await onDisk({ samples: click, sample_rate: 48000, cutoffs: [6000], resonance })).output as Out).steps.slice(-8).map((s) => s.value);
    const sung = await late(4);
    // eight samples are one turn of the tone at the cut-off, an eighth of the rate
    expect(sung.reduce((s, v) => s + v, 0)).toBeCloseTo(0, 9);
    expect(sung[0]).toBeCloseTo(-sung[4], 9);
    expect(Math.max(...sung)).toBeGreaterThan(0.05);
    expect(Math.max(...(await late(3)).map(Math.abs))).toBeLessThan(1e-8);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof LadderInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['sound-into-the-ladder']);
    for (const over of [{ cutoffs: [] }, { cutoffs: 1 }, { cutoffs: [1000, 2000] }, { cutoffs: [24000] }, { cutoffs: [1] }, { sample_rate: 0 }]) expect(failing(over)).toEqual(['cutoffs-below-half-the-rate']);
    for (const over of [{ resonance: -1 }, { resonance: 4.1 }]) expect(failing(over)).toEqual(['resonance-up-to-four']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['(1.0 + input.resonance * share ** 4)', '1.0', 'loop-without-a-delay'],
      ['held[i] = into + half;', 'held[i] = into;', 'stages-one-after-another'],
      ['let share = pull / (1.0 + pull);', 'let share = pull;', 'stages-one-after-another'],
      ['#{ n: n, pull: pull,', '#{ n: n, pull: share,', 'pull-is-the-tangent'],
      ['second: left[1]', 'second: left[0]', 'stages-one-after-another'],
      ['value: left[3]', 'value: left[2]', 'loop-without-a-delay'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, resonance: -2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, resonance_of: [3, 1] } })).toMatch(/another ladder/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the equations give/);
    // the first pivot is zero, so the rows must change places
    expect(eliminate([[0, 2], [4, 1]], [6, 11])).toEqual([2, 3]);
    const input = { samples: [16, 0], sample_rate: 48000, cutoffs: [12000], resonance: 0 };
    const [a, b] = solved(input).map(({ fed, first, second, third, value }, n) => ({ n, pull: 1, fed, first, second, third, value }));
    [16, 8, 4, 2, 1].forEach((v, k) => expect([a.fed, a.first, a.second, a.third, a.value][k]).toBeCloseTo(v, 12));
    const judge = (steps: unknown) => oracle.judge(input, { steps }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge([a, b])).toBe('');
    expect(judge([])).toMatch(/0 steps/);
    expect(judge(undefined)).toMatch(/undefined steps/);
    expect(judge([{ ...a, fed: 'x' }, b])).toMatch(/step 0/);
    expect(judge([a, { ...b, n: 5 }])).toMatch(/says it is sample 5/);
    expect(judge([{ ...a, pull: 2 }, b])).toMatch(/a pull of 2/);
    expect(judge([{ ...a, value: 2 }, b])).toMatch(/value is 2, the equations give/);
    expect(judge([{ ...a, second: 2 }, b])).toMatch(/second is 2, the equations give/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['ladder-stages'];
  const frames = [{ n: 0, pull: 1, fed: 16, first: 8, second: 4, third: 2, value: 1 }, { n: 1, pull: 1, fed: 0, first: 8, second: -8, third: 6, value: 4 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], third: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown in five lanes, and says each in words', () => {
    expect(view.svg({}, frames, 1).match(/<rect/g)).toHaveLength(5);
    expect(view.svg({}, frames, 9).match(/data-part="value"/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: 0.0000 enters; the stages leave 8.0000, -8.0000, 6.0000 and 4.0000.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('filters as the oracle solves', () => {
    const rnd = mulberry32(7);
    const samples = Array.from({ length: 200 }, () => 2 * rnd() - 1);
    const input = { samples, sample_rate: 1, cutoffs: samples.map(() => 0.01 + 0.45 * rnd()), resonance: 2.5 };
    const m = new Meter();
    const got = ladder(samples, (n) => pullAt(input, n), 2.5, m);
    solved(input).forEach((w, n) => expect(got[n]).toBeCloseTo(w.value, 9));
    expect(m.get(MUL)).toBe(2000);
  });

  it('lets every tone through as the law says', () => {
    expect(gain(0.1, 0.1, 3)).toBeCloseTo(1, 12);
    expect(gain(0, 0.1, 3)).toBeCloseTo(0.25, 12);
    for (const [f, c, r] of [[0.02, 0.1, 0], [0.1, 0.1, 3.5], [0.3, 0.05, 2]]) expect(heard(f, c, r)).toBeCloseTo(gain(f, c, r), 5);
    for (const over of [{}, { resonance: 0 }, { cutoff: 8000, resonance: 3.9 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'A tone at the cut-off (measured)')).toBeCloseTo(read(v, 'One over 4 less the resonance'), 3);
      expect(read(v, 'A constant (measured)')).toBeCloseTo(read(v, 'One over 1 and the resonance'), 3);
      expect(read(v, 'Largest miss of a tone')).toBeLessThan(1e-3);
    }
  });

  it('refuses a small fault that a wide tolerance would let through', async () => {
    const input = { samples: [1], sample_rate: 1000, cutoffs: [1], resonance: 0 };
    const plant = 'out.steps[0].value = 0.0;';
    const source = text('algorithm.rhai').replace('fn run(input) {', `fn run(input) { let out = honest(input); ${plant} out }\n\nfn honest(input) {`);
    const got = await judged(source, input);
    expect(got.verdict?.violations.map((v) => v.property)).toEqual(['loop-without-a-delay']);
    expect(got.ownCheck).toBe(false);
  });
});
