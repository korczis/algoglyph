// Inverse transform sampling against references of its own: the reference cases proved in Lean, random bars
// against the mass to the left of every value, planted mutations the independent oracle must name, the trace's
// view, and the plate's inverses and draws.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { massUpTo, type InverseInput, type InverseStep } from '../../../src/contract/inverse-transform-sampling.mjs';
import { view } from '../../../src/contract/views/inverted-numbers';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { SHAPES, kernel, widestGap } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'inverse-transform-sampling';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: InverseInput; expect: { nums: number[]; dens: number[]; [k: string]: unknown } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['mass-up-to-the-value'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: InverseInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: InverseInput = { edges: [0, 1, 2, 4], weights: [1, 5, 2], uniforms: [0.0625, 0.25, 0.5, 0.75, 0.875] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.uniforms.length);
    });
  }

  it('puts the right mass to the left of every value for random bars, and keeps the order of the numbers', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 12; t++) {
      const edges = [2000 * rnd() - 1000];
      const n = 1 + Math.floor(90 * rnd());
      while (edges.length <= n) edges.push(edges[edges.length - 1] + 0.001 + 10 ** (4 * rnd() - 2));
      const weights = Array.from({ length: n }, (_, i) => (i && rnd() < 0.3 ? 0 : 10 ** (6 * rnd() - 3)));
      const uniforms = Array.from({ length: 200 }, rnd).sort((a, b) => a - b);
      const { steps } = (await onDisk({ edges, weights, uniforms })).output as { steps: InverseStep[] };
      steps.forEach((s, k) => { if (k) expect(s.value).toBeGreaterThanOrEqual(steps[k - 1].value); });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof InverseInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ weights: [] }, { weights: [0, 0, 0] }, { weights: 'x' }, { weights: [1, -1, 1] }, { weights: [1, 1] }, { edges: [0, 1, 1, 2] }, { edges: [0, 1, 2, 2e6] }]) expect(failing(over)).toEqual(['edges-and-bar-weights']);
    for (const over of [{ uniforms: [1] }, { uniforms: [-0.1] }, { uniforms: 3 }]) expect(failing(over)).toEqual(['numbers-to-invert']);
  });


  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let part = u * whole;', 'let part = u;', 'mass-is-the-number'],
      ['let within = min((part - sums[low]) / input.weights[low], 1.0);', 'let within = 0.5;', 'mass-is-the-number'],
      ['if w > 0.0 { last = i; }', '', 'mass-is-the-number'],
      ['bar: low, within', 'bar: 0, within', 'value-in-a-weighted-bar'],
      ['sums.push(whole);', 'sums.push(w);', 'sums-before-each-edge'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, weights: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, weights: [1] } })).toMatch(/other bars/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [2] } })).toMatch(/of the mass on its left/);
    expect(massUpTo({ edges: [0, 1, 3], weights: [1, 1] }, 2)).toBe(0.75);
    const step = { u: 0.25, bar: 0, within: 0.25, value: 0.5 };
    const judge = (over: object) => oracle.judge({ edges: [0, 2], weights: [4], uniforms: [0.25] }, { sums: [0, 4], steps: [step], ...over }, ['mass-is-the-number', 'value-in-a-weighted-bar', 'sums-before-each-edge']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ ...step, bar: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...step, within: 0.5, value: 1 }] })).toMatch(/0.5 of the mass lies left of 1/);
    expect(judge({ steps: [{ ...step, bar: 1 }] })).toMatch(/into bar 1/);
    expect(judge({ sums: [0] })).toMatch(/1 sums for 2 edges/);
    expect(judge({ sums: [0, 5] })).toMatch(/5 is said to lie left of edge 1, it is 4/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['inverted-numbers'];
  const frames = [{ u: 0.25, bar: 0, within: 0.5, value: 0.5 }, { u: 0.75, bar: 1, within: 0.5, value: 2 }];
  it('is one frame a number, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], bar: 0.5 }])).toThrow(/trace step 0/);
  });

  it('draws the ways shown, and says each in words', () => {
    const input = { edges: [0, 1, 3], weights: [1, 1] };
    expect(view.svg(input, frames, 1).match(/data-number/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/data-number/g)).toHaveLength(2);
    expect(view.svg({ edges: ['<b>', 0], weights: 'x' }, frames, 2)).not.toMatch(/<b>|NaN|Infinity/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Number 2 of 2: 0.7500 is reached in bar 2, 0.500 of the way through, at 2.0000.');
    expect(view.caption([], 0, 'step')).toBe('No number read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 numbers in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('has functions and inverses that undo each other, and densities that are their slopes', () => {
    for (const [name, s] of Object.entries(SHAPES)) {
      for (let i = 1; i < 100; i++) {
        const u = i / 100;
        const x = s.place(u);
        expect(s.mass(x), name).toBeCloseTo(u, 12);
        expect((s.mass(x + 1e-6) - s.mass(x - 1e-6)) / 2e-6 / s.density(x), name).toBeCloseTo(1, 3);
      }
      expect(s.mass(s.lo - 1), name).toBeLessThan(0.05);
      expect(s.mass(s.hi + 1), name).toBeGreaterThan(0.95);
    }
    expect([SHAPES.waiting.density(-1), SHAPES.swing.density(2), SHAPES.ramp.density(2)]).toEqual([0, 0, 0]);
  });

  it('measures the gap of draws to a distribution', () => {
    expect(widestGap(Float64Array.of(0.75, 0.25), (x) => x)).toBe(0.25);
    expect(widestGap(Float64Array.of(1), (x) => x)).toBe(1);
  });

  it('draws one value a number, as the distribution has it, for every shape', () => {
    for (const shape of Object.keys(SHAPES)) {
      const run = trace(kernel, { ...base, shape }, 3);
      expect(run.draws).toBe(20000);
      expect(run.result.undone).toBeLessThan(1e-12);
      // beyond 2 once in 1500 seeds; the largest of 60 was 1.37
      expect(run.result.gap * Math.sqrt(20000)).toBeLessThan(2);
    }
  });
});
