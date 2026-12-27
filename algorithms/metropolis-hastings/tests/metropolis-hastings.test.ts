// The Metropolis–Hastings algorithm against references of its own: the reference cases proved in Lean, random rings
// against differences of logarithms, planted mutations the independent oracle must name, the trace's view, and
// the plate's walk against the area of the hills it walks on.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { logChance, type MetropolisInput } from '../../../src/contract/metropolis-hastings.mjs';
import { view } from '../../../src/contract/views/steps-around-the-ring';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { chanceToGo, hills, kernel, propose, shareOfHills } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'metropolis-hastings';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: MetropolisInput; expect: { states: number[]; nums: number[]; dens: number[]; [k: string]: unknown } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['log-of-the-flows'];
const PROPS = ['proposals-to-a-neighbour', 'chance-from-the-weights', 'visits-count-every-step'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: MetropolisInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: MetropolisInput = { weights: [1, 2, 4, 1], right: 0.75, start: 0, uniforms: [0.25, 0.25, 0.25, 0.75, 0.25, 0.5, 0.875, 0.25, 0.875, 0.75, 0.25, 0.125] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk walks as proved and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.uniforms.length / 2);
    });
  }

  it('walks random rings as the logarithms say', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 12; t++) {
      const weights = Array.from({ length: 2 + Math.floor(30 * rnd()) }, () => (rnd() < 0.15 ? 0 : 10 ** (6 * rnd() - 3)));
      weights[1] = 1;
      await onDisk({ weights, right: 0.05 + 0.9 * rnd(), start: 1, uniforms: Array.from({ length: 400 }, rnd) });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof MetropolisInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ weights: [1] }, { weights: 'x' }, { weights: [1, -1] }, { weights: [1, 1e-9] }, { start: 4 }, { start: 0.5 }, { weights: [0, 1] }]) expect(failing(over)).toEqual(['weights-around-the-ring']);
    for (const over of [{ right: 0 }, { right: 1 }, { right: 'x' }]) expect(failing(over)).toEqual(['chance-of-the-right']);
    for (const over of [{ uniforms: [1, 0] }, { uniforms: [0.5] }, { uniforms: 3 }]) expect(failing(over)).toEqual(['two-numbers-a-step']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['input.uniforms[2 * k] < input.right;\n        let there', 'input.uniforms[2 * k] >= input.right;\n        let there', 'proposals-to-a-neighbour'],
      ['if rightward { 1.0 - input.right } else { input.right };', 'forth;', 'chance-from-the-weights'],
      ['(input.uniforms[2 * k + 1] - chance).sign() < 0', 'true', 'chance-from-the-weights'],
      ['visits[here] += 1;', 'if taken { visits[here] += 1; }', 'visits-count-every-step'],
      ['moves: moves }', 'moves: steps.len() }', 'visits-count-every-step'],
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
    expect(oracle.caseError({ ...c, expect: { ...c.expect, start: 9 } })).toMatch(/another ring/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, states: [1, 2, 2, 1, 1, 1] } })).toMatch(/the weights lead to 1,2,2,1,1,2/);
    expect(logChance({ weights: [1, 1], right: 0.75 }, 0, 1, true)).toBeCloseTo(-Math.log(3), 14);
    expect(logChance({ weights: [1, 0], right: 0.5 }, 0, 1, true)).toBe(-Infinity);
    const step = { from: 0, to: 1, chance: 0.5, taken: true };
    const judge = (over: object) => oracle.judge({ weights: [2, 1, 1], right: 0.5, start: 0, uniforms: [0.25, 0.25] }, { steps: [step], visits: [0, 1, 0], moves: 1, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps for 2 numbers/);
    expect(judge({ steps: [{ ...step, taken: 1 }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...step, to: 2 }] })).toMatch(/its number leads from 0 to 1/);
    expect(judge({ steps: [{ ...step, chance: 1 }] })).toMatch(/the weights give 0.5/);
    expect(judge({ steps: [{ ...step, taken: false }], visits: [1, 0, 0], moves: 0 })).toMatch(/was not taken at 0.25/);
    expect(judge({ visits: [1, 0, 0] })).toMatch(/the walk made 0,1,0/);
    expect(judge({ moves: 2 })).toMatch(/2 moves are said to be made, 1 were/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['steps-around-the-ring'];
  const frames = [{ from: 0, to: 1, chance: 1, taken: true }, { from: 1, to: 0, chance: 0.5, taken: false }];
  it('is one frame a step, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], taken: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the steps shown, and says each in words', () => {
    const input = { weights: [1, 2] };
    expect(view.svg(input, frames, 1).match(/data-state/g)).toHaveLength(2);
    expect(view.svg(input, frames, 0)).not.toMatch(/<circle|NaN|Infinity/);
    expect(view.svg(input, frames, 9)).toMatch(/<circle[^>]*cx="480.00"/);
    expect(view.svg({ weights: ['<b>', 1] }, frames, 2)).not.toMatch(/<b>|NaN|Infinity/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Step 1 of 2: from state 0 to 1 with the chance 1.0000, taken.');
    expect(view.caption(frames, 2, 'step')).toBe('Step 2 of 2: from state 1 to 0 with the chance 0.5000, not taken.');
    expect(view.caption([], 0, 'step')).toBe('No step made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 steps in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('proposes evenly to both sides and balances every step against its way back', () => {
    expect([0, 0.375, 0.875].map((u) => propose(u, 0.75, 4))).toEqual([0, 2, -2]);
    const rnd = mulberry32(3);
    for (let i = 0; i < 200; i++) {
      const [x, by, r] = [8 * rnd() - 4, 4 * rnd(), 0.1 + 0.8 * rnd()];
      expect(hills(x) * r * chanceToGo(x, by, r, true)).toBeCloseTo(hills(x + by) * (1 - r) * chanceToGo(x + by, -by, r, true), 12);
    }
    expect(chanceToGo(0, 1, 0.8, false)).toBe(Math.min(1, hills(1) / hills(0)));
    expect(shareOfHills(-8, 9)).toBeCloseTo(1, 12);
  });

  it('spends on the left hill its share of the area, and another share when the push is not corrected', () => {
    for (const over of [{}, { right: 0.8 }, { stride: 12 }] as Params[]) {
      const { steps, left, exact, taken } = trace(kernel, { ...base, ...over }, 3).result;
      expect(steps).toBe(50000);
      expect(taken).toBeLessThan(steps);
      // the largest of 300 seeds was 2.1 points in a hundred
      expect(Math.abs(left / steps - exact)).toBeLessThan(0.03);
    }
    const wrong = trace(kernel, { ...base, right: 0.8, corrected: false }, 3).result;
    expect(wrong.left / wrong.steps).toBeLessThan(0.15);
  });
});
