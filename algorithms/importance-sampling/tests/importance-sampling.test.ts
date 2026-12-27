// Importance sampling against references of its own: the reference cases proved in Lean, random weights against
// averages by the counts of every entry, the average over all numbers against the one sought, planted mutations
// the independent oracle must name, the trace's view, and the plate's estimate against the normal tail.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { figures, sought, weighed, type ImportanceFigures, type ImportanceInput, type ImportanceStep } from '../../../src/contract/importance-sampling.mjs';
import { view } from '../../../src/contract/views/weighed-draws';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { beyond, kernel, weightAt, worth } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'importance-sampling';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Fraction = [number, number];
type Case = { id: string; input: ImportanceInput; expect: { values: number[]; target: number[]; proposal: number[]; thousandths: number[]; entries: number[]; estimate_of: Fraction; normalised_of: Fraction; effective_of: Fraction } };
type Out = ImportanceFigures & { steps: ImportanceStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['averages-by-the-counts'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: ImportanceInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: ImportanceInput = { values: [1, -2, 0, 4], target: [50, 30, 18, 2], proposal: [1, 2, 1, 1], uniforms: [0.1, 0.4, 0.7, 0.85, 0.9, 0.2] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved figures and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/estimate is/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.uniforms.length);
    });
  }

  it('agrees with the averages by the counts on random weights', async () => {
    const rnd = mulberry32(9);
    for (let t = 0; t < 10; t++) {
      const n = 1 + Math.floor(60 * rnd());
      const proposal = Array.from({ length: n }, () => 10 ** (4 * rnd() - 2));
      const target = proposal.map(() => (rnd() < 0.2 ? 0 : 10 ** (4 * rnd() - 2)));
      await onDisk({ values: [...proposal.map(() => 20 * rnd() - 10), 1], target: [...target, 1], proposal: [...proposal, 1], uniforms: Array.from({ length: 1 + Math.floor(300 * rnd()) }, rnd) });
    }
  });

  it('gives the average sought when every number of the line is used once, whatever it draws from', async () => {
    // 1000 even numbers over proposals of whole thousandths: every entry comes exactly as often as it should
    const uniforms = Array.from({ length: 1000 }, (_, k) => (k + 0.5) / 1000);
    for (const proposal of [[250, 250, 250, 250], [10, 20, 70, 900], [500, 300, 180, 20]]) {
      const input = { ...EX, proposal, uniforms };
      const out = (await onDisk(input)).output as unknown as Out;
      expect(out.estimate).toBeCloseTo(sought(input), 10);
      expect(out.normalised).toBeCloseTo(sought(input), 10);
      expect(out.effective).toBeLessThanOrEqual(1000 * (1 + 1e-12));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof ImportanceInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ values: [] }, { values: 'x' }, { values: [1, 2, 3, 2e6] }, { target: [1] }, { target: [0, 0, 0, 0] }, { proposal: [1, 1, 1, 0] }, { proposal: [1, 1, 1, -1] }]) expect(failing(over)).toEqual(['values-target-proposal']);
    for (const over of [{ uniforms: [] }, { uniforms: [1] }, { uniforms: [-0.1] }, { uniforms: 3 }]) expect(failing(over)).toEqual(['a-number-for-each-draw']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let weight = (input.target[entry] / asked) / (input.proposal[entry] / whole);', 'let weight = (input.proposal[entry] / whole) / (input.target[entry] / asked);', 'weighed-by-the-ratio'],
      ['while entry < last && (u * whole - passed).sign() >= 0 {', 'while entry < last && (u * whole - passed).sign() < 0 {', 'drawn-by-the-proposal'],
      ['effective: if squares.sign() > 0 { weights * weights / squares } else { 0.0 }', 'effective: draws.to_float()', 'figures-of-the-draws'],
      ['if weights.sign() > 0 { sum / weights } else { 0.0 }', 'estimate', 'figures-of-the-draws'],
      ['(spread / (draws - 1) / draws).sqrt()', '(spread / (draws - 1)).sqrt()', 'figures-of-the-draws'],
      ['estimate: sum / (n + 1) });', 'estimate: sum });', 'figures-of-the-draws'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, uniforms: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, target: [1] } })).toMatch(/other values/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, effective_of: [1, 1] } })).toMatch(/expects effective/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, entries: [...c.expect.entries].reverse() } })).toMatch(/does not lie on the piece/);
    const input = { values: [1, 3], target: [1, 3], proposal: [1, 1], uniforms: [0.2] };
    const right = { estimate: 0.5, normalised: 1, effective: 1, error: 0, steps: [{ entry: 0, value: 1, weight: 0.5, estimate: 0.5 }] };
    expect(oracle.matchesCase({ ...c, expect: { ...c.expect, estimate_of: [1, 2], normalised_of: [1, 1], effective_of: [1, 1], entries: [1] } }, right)).toMatch(/drew 0, expected 1/);
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, ['drawn-by-the-proposal', 'weighed-by-the-ratio', 'figures-of-the-draws']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 draws for 1/);
    expect(judge({ steps: [{ ...right.steps[0], weight: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], entry: 1 }] })).toMatch(/does not lie on the piece of entry 1/);
    expect(judge({ steps: [{ ...right.steps[0], weight: 1 }] })).toMatch(/the weight 0.5/);
    expect(judge({ steps: [{ ...right.steps[0], estimate: 1 }] })).toMatch(/after draw 0/);
    expect(judge({ error: 1 })).toMatch(/error is 1/);
    expect(figures({ values: [5, 7], target: [0, 1], proposal: [1, 1] }, [3, 0])).toEqual({ estimate: 0, normalised: 0, effective: 0, error: 0 });
    expect(weighed({ target: [0, 1], proposal: [0, 2] })).toEqual([0, 1]);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['weighed-draws'];
  const frames = [{ entry: 0, value: 0, weight: 2, estimate: 0 }, { entry: 3, value: 1, weight: 0.08, estimate: 0.04 }];
  it('is one frame a draw, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], weight: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the draws shown, and says each in words', () => {
    expect(view.svg(null, frames, 1).match(/data-draw/g)).toHaveLength(1);
    expect(view.svg(null, frames, 9).match(/data-draw/g)).toHaveLength(2);
    expect(view.svg(null, frames, 9).match(/<circle/g)).toHaveLength(1);
    expect(view.svg(null, frames, 0)).not.toMatch(/<circle/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.svg(null, [{ entry: 0, value: 1, weight: 0, estimate: 0 }], 1)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Draw 2: entry 4 with the value 1.000 counts 0.080 times; the estimate is 0.0400.');
    expect(view.caption([], 0, 'step')).toBe('Nothing drawn yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 draws in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('knows the normal tail, the weight and what a draw is worth', () => {
    expect(beyond(1)).toBeCloseTo(0.158655253931457, 12);
    expect(beyond(4) * 1e5).toBeCloseTo(3.16712418331199, 10);
    expect(weightAt(1.7, 0)).toBe(1);
    // the ratio of the two bells at one place
    expect(weightAt(3, 2)).toBeCloseTo(Math.exp(-9 / 2) / Math.exp(-1 / 2), 14);
    expect(worth(2, 0)).toBeCloseTo(1, 10);
  });

  it('finds the chance beyond the threshold, near and far, with two numbers a draw', () => {
    for (const [threshold, shift] of [[4, 4], [1, 1], [6, 6], [4, 2]]) {
      const run = trace(kernel, { ...base, threshold, shift, draws: 20000 }, 3);
      const { estimate, exact, error } = run.result;
      expect(run.draws).toBe(80000);
      expect(Math.abs(estimate - exact)).toBeLessThan(5 * error);
      expect(run.result.worth / worth(threshold, shift)).toBeGreaterThan(0.75);
      expect(run.result.worth / worth(threshold, shift)).toBeLessThan(1.3);
    }
  });

  it('shows a run in which nothing gets there', () => {
    const { estimate, error, worth: gain } = trace(kernel, { ...base, threshold: 6, shift: 0, draws: 2000 }, 1).result;
    expect([estimate, error, gain]).toEqual([0, 0, 0]);
  });
});
