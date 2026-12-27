// Rejection sampling against references of its own: the reference cases proved in Lean, random curves against
// the side of the curve every try lies on, planted mutations the independent oracle must name, the trace's
// view, and the plate's darts against the area under the curve.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { shareUnder, turnUnder, type RejectionInput } from '../../../src/contract/rejection-sampling.mjs';
import { view } from '../../../src/contract/views/tries-in-the-box';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { CURVES, areaOf, attempt, kernel, misfit } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'rejection-sampling';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: RejectionInput; expect: { nums: number[]; dens: number[]; [k: string]: unknown } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['side-of-the-curve'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: RejectionInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: RejectionInput = { heights: [0, 2, 1], bound: 2, low: 0, high: 4, uniforms: [0.25, 0.25, 0.125, 0.75, 0.5, 0.875, 0.75, 0.5, 0.875, 0.875] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.uniforms.length / 2);
    });
  }

  it('keeps the tries under random curves and no others', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 12; t++) {
      const scale = 10 ** (6 * rnd() - 3);
      const heights = Array.from({ length: 2 + Math.floor(60 * rnd()) }, () => scale * rnd());
      const low = 2000 * rnd() - 1000;
      await onDisk({ heights, bound: Math.max(...heights) * (1 + 2 * rnd()), low, high: low + 0.01 + 100 * rnd(), uniforms: Array.from({ length: 300 }, rnd) });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof RejectionInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ heights: [1] }, { heights: [0, 0] }, { heights: 'x' }, { heights: [1, -1] }, { bound: 1 }, { bound: 2e7 }, { bound: 'x' }]) expect(failing(over)).toEqual(['curve-inside-the-box']);
    for (const over of [{ low: 4 }, { high: 2e6 }, { low: 'x' }]) expect(failing(over)).toEqual(['ends-of-the-box']);
    for (const over of [{ uniforms: [1, 0] }, { uniforms: [0.5] }, { uniforms: 3 }]) expect(failing(over)).toEqual(['two-numbers-a-try']);
  });


  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let kept = (y - top).sign() < 0;', 'let kept = true;', 'kept-only-under-the-curve'],
      ['heights[i] + (z - i) * (heights[i + 1] - heights[i])', 'heights[i]', 'kept-only-under-the-curve'],
      ['let y = input.uniforms[2 * k + 1] * input.bound;', 'let y = input.uniforms[2 * k] * input.bound;', 'tries-spread-over-the-box'],
      ['if kept { drawn.push(x); }', 'drawn.push(x);', 'drawn-are-the-kept'],
      ['chance: area / (last * input.bound)', 'chance: area', 'chance-is-the-area'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, heights: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, bound: 9 } })).toMatch(/another box/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [2, 2, 3] } })).toMatch(/under the curve lie 1,2,3/);
    expect(turnUnder({ heights: [0, 2], bound: 2 }, 0.5, 0.25)).toBe(0.5);
    expect(shareUnder({ heights: [0, 2, 1], bound: 2 })).toBe(0.625);
    const step = { x: 0.5, y: 0.5, top: 1, kept: true };
    const judge = (over: object) => oracle.judge({ heights: [0, 2], bound: 2, low: 0, high: 1, uniforms: [0.5, 0.25] }, { chance: 0.5, drawn: [0.5], steps: [step], ...over }, ['tries-spread-over-the-box', 'kept-only-under-the-curve', 'drawn-are-the-kept', 'chance-is-the-area']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 tries for 2 numbers/);
    expect(judge({ steps: [{ ...step, kept: 1 }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...step, x: 0.6 }] })).toMatch(/its numbers put it at 0.5, 0.5/);
    expect(judge({ steps: [{ ...step, kept: false }], drawn: [] })).toMatch(/is under the curve by 0.5 and was thrown away/);
    expect(judge({ steps: [{ ...step, top: 2 }] })).toMatch(/said to be 2 high, it is 1/);
    expect(judge({ drawn: [] })).toMatch(/were kept/);
    expect(judge({ chance: 0.6 })).toMatch(/0.5 of the box/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['tries-in-the-box'];
  const frames = [{ x: 1, y: 0.5, top: 1, kept: true }, { x: 0.5, y: 1.5, top: 0.5, kept: false }];
  it('is one frame a try, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], kept: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the tries shown, and says each in words', () => {
    expect(view.svg(EX, frames, 1).match(/data-try/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/fill="none" stroke-width="1.5"/g)).toHaveLength(1);
    expect(view.svg({ heights: ['<b>', 1], bound: 'x', low: '<i>' }, frames, 2)).not.toMatch(/<b>|<i>|NaN|Infinity/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Try 1 of 2: at 1.0000 the curve is 1.0000 high and the try 0.5000, so it is kept.');
    expect(view.caption(frames, 2, 'step')).toBe('Try 2 of 2: at 0.5000 the curve is 0.5000 high and the try 1.5000, so it is thrown away.');
    expect(view.caption([], 0, 'step')).toBe('No try made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 tries in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('has curves that stay under their peaks, and areas that are right', () => {
    for (const [name, c] of Object.entries(CURVES)) for (let i = 0; i <= 5000; i++) {
      const y = c.at(c.lo + ((c.hi - c.lo) * i) / 5000);
      expect(y >= 0 && y <= c.peak, name).toBe(true);
    }
    expect(areaOf(CURVES.circle, -1, 1)).toBeCloseTo(Math.PI / 2, 4);
    expect(CURVES.slit.at(0)).toBe(1);
    expect(attempt(CURVES.circle, 1, 0.5, 0.99)).toBe(0);
    expect(attempt(CURVES.circle, 1, 0.01, 0.99)).toBeNull();
  });

  it('judges counts by their shares, rare places together', () => {
    expect(misfit([50, 50], [0.5, 0.5])).toBe(0);
    expect(misfit([60, 40], [0.5, 0.5])).toBe(4);
    expect(misfit([96, 3, 1], [0.96, 0.02, 0.02])).toBe(0);
    expect(misfit([10], [1])).toBe(0);
  });

  it('keeps the share under the curve and places that follow it, two numbers a try, for every curve', () => {
    for (const over of [{ curve: 'hills' }, { curve: 'circle' }, { curve: 'slit' }, { curve: 'hills', loose: 5 }] as Params[]) {
      const run = trace(kernel, { ...base, ...over }, 3);
      expect(run.draws).toBe(40000);
      expect(run.evals).toBe(20000);
      const { tries, kept, chance, chi, bins } = run.result;
      expect(bins.reduce((s, c) => s + c, 0)).toBe(kept);
      expect(Math.abs(kept / tries - chance)).toBeLessThan(5 * Math.sqrt((chance * (1 - chance)) / tries));
      // the largest of 300 seeds for each curve was 2.1
      expect(chi).toBeLessThan(2.5);
    }
  });
});
