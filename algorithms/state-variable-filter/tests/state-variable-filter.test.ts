// The state-variable filter against references of its own: the reference cases proved in Lean, random sounds
// against Cramer's rule and against the same filter as one recursion of the second order, planted mutations the
// independent oracle must name, the trace's view, and the plate's tones against the three curves.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { loop, type SvfInput, type SvfStep } from '../../../src/contract/state-variable-filter.mjs';
import { view } from '../../../src/contract/views/three-way-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { curves, heard, kernel, split } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'state-variable-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: SvfInput; expect: { damping_of: number[]; pull_nums: number[]; pull_dens: number[]; samples: number[]; nums: number[]; dens: number[] } };
type Out = { steps: SvfStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['trapezium-pair'];
const PROPS = ['three-parts-of-the-loop', 'integrator-energy-accounted'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: SvfInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: SvfInput = { samples: [4, 0, 0, 0, 0, 0], pulls: [0.5], damping: 0.5 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved outputs and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/outputs/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('is one recursion of the second order when the frequency stands still', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 6; t++) {
      const g = 3 * rnd();
      const k = 2 * rnd();
      const samples = Array.from({ length: 1 + Math.floor(200 * rnd()) }, () => 2 * rnd() - 1);
      const { steps } = (await onDisk({ samples, pulls: [g], damping: k })).output as Out;
      const x = (n: number) => samples[n] ?? 0;
      for (const [key, b] of [['low', [g * g, 2 * g * g, g * g]], ['band', [g, 0, -g]], ['high', [1, -2, 1]]] as const) {
        const y = (n: number) => steps[n]?.[key] ?? 0;
        steps.forEach((_, n) => expect((1 + g * k + g * g) * y(n)).toBeCloseTo(b[0] * x(n) + b[1] * x(n - 1) + b[2] * x(n - 2) - 2 * (g * g - 1) * y(n - 1) - (1 - g * k + g * g) * y(n - 2), 9));
      }
    }
  });

  it('never gains energy in silence, however the frequency is thrown about', async () => {
    const rnd = mulberry32(9);
    const { steps } = (await onDisk({ samples: [100, ...new Array(300).fill(0)], pulls: Array.from({ length: 301 }, () => 10 ** (4 * rnd() - 2)), damping: 0.05 })).output as Out;
    for (let n = 1; n < steps.length; n++) expect(steps[n].energy).toBeLessThanOrEqual(steps[n - 1].energy * (1 + 1e-12));
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof SvfInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['sound-to-split']);
    for (const over of [{ pulls: [] }, { pulls: 1 }, { pulls: [1, 2] }, { pulls: [-1] }, { pulls: [1001] }, { damping: -1 }, { damping: 11 }]) expect(failing(over)).toEqual(['pulls-and-damping']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['first = band + pull * high;', 'first = band;', 'three-parts-of-the-loop'],
      ['second = low + pull * band;', 'second = low;', 'three-parts-of-the-loop'],
      ['- second) / (1.0', '+ second) / (1.0', 'three-parts-of-the-loop'],
      ['share: arctan(pull) / PI()', 'share: pull / PI()', 'three-parts-of-the-loop'],
      ['energy: first * first + second * second', 'energy: 0.0', 'integrator-energy-accounted'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, damping: -2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, damping_of: [3, 1] } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the loop gives/);
    const input = { samples: [3, 0], pulls: [1], damping: 1 };
    const [a, b] = loop(input).map(({ low, band, high, energy }, n) => ({ n, share: 0.25, low, band, high, energy }));
    expect([a.low, a.band, a.high, a.energy]).toEqual([1, 1, 1, 8]);
    const judge = (steps: unknown[]) => oracle.judge(input, { steps }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge([a, b])).toBe('');
    expect(judge([])).toMatch(/0 steps/);
    expect(judge([{ ...a, low: 'x' }, b])).toMatch(/step 0/);
    expect(judge([a, { ...b, n: 5 }])).toMatch(/says it is sample 5/);
    expect(judge([{ ...a, band: 2 }, b])).toMatch(/band is 2, the loop gives 1/);
    expect(judge([{ ...a, share: 0.3 }, b])).toMatch(/not at 0.3 of the rate/);
    expect(judge([{ ...a, energy: 9 }, b])).toMatch(/the integrators hold 8/);
    // undamped, the energy is 32 throughout: a hair less and then a hair more is a growth
    const free = { samples: [4, 0], pulls: [1], damping: 0 };
    const steps = loop(free).map(({ low, band, high, energy }, n) => ({ n, share: 0.25, low, band, high, energy: energy + (n ? 3e-7 : -3e-7) }));
    expect(oracle.judge(free, { steps }, PROPS).violations.map((v) => v.message)).toEqual(['sample 1: the energy grew in silence']);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['three-way-samples'];
  const frames = [{ n: 0, share: 0.25, low: 1, band: 1, high: 1, energy: 8 }, { n: 1, share: 0.25, low: 2, band: 0, high: -2, energy: 8 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], low: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown in three lanes, and says each in words', () => {
    expect(view.svg({}, frames, 1).match(/<rect/g)).toHaveLength(3);
    expect(view.svg({}, frames, 9).match(/data-part="low"/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: high -2.0000, band 0.0000, low 2.0000; the integrators hold an energy of 8.0000.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('splits as the oracle solves', () => {
    const rnd = mulberry32(7);
    const samples = Array.from({ length: 200 }, () => 2 * rnd() - 1);
    const pulls = samples.map(() => 3 * rnd());
    const m = new Meter();
    const got = split(samples, (n) => pulls[n], 0.4, m);
    loop({ samples, pulls, damping: 0.4 }).forEach((w, n) => {
      for (const k of ['low', 'band', 'high', 'energy'] as const) expect(got[k][n]).toBeCloseTo(w[k], 9);
    });
    expect(m.get(MUL)).toBe(1200);
  });

  it('lets every tone through as its curves say, and holds the energy down', () => {
    expect(curves(0.25, 1, 0.5)).toEqual([2, 2, 2].map((v) => expect.closeTo(v, 12)));
    // more damping than two: the two ways the loop forgets are apart
    heard(0.1, 0.3, 4).forEach((v, k) => expect(v).toBeCloseTo(curves(0.1, 0.3, 4)[k], 4));
    for (const over of [{}, { at: 0.01, resonance: 10 }, { at: 0.45, resonance: 0.5 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Band at its frequency (measured)')).toBeCloseTo(read(v, 'Resonance'), 3);
      expect(read(v, 'Largest miss of a tone')).toBeLessThan(1e-3);
      expect(read(v, 'Largest growth of the energy, frequency thrown about')).toBeLessThanOrEqual(1.000001);
    }
  });
});
