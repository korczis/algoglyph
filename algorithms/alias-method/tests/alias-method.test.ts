// The alias method against references of its own: the reference cases proved in Lean, random weights against
// the lengths every entry has of the line, planted mutations the independent oracle must name, the trace's
// view, and the plate's table and throws.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { drawOf, shares, type AliasInput } from '../../../src/contract/alias-method.mjs';
import { view } from '../../../src/contract/views/filled-columns';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { build, draw, given, kernel } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'alias-method';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: AliasInput; expect: { weights: number[]; keeps: number[]; others: number[] } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['lengths-on-the-line'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: AliasInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: AliasInput = { weights: [1, 2, 3, 4], uniforms: [0.05, 0.2, 0.3, 0.55, 0.7, 0.95] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives every entry its proved share and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/shares/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.weights.length);
    });
  }

  it('gives random weights their shares, however uneven', async () => {
    const rnd = mulberry32(6);
    for (let t = 0; t < 12; t++) {
      const weights = Array.from({ length: 1 + Math.floor(120 * rnd()) }, () => (rnd() < 0.1 ? 0 : 10 ** (12 * rnd() - 4)));
      await onDisk({ weights: [...weights, 1], uniforms: Array.from({ length: 100 }, rnd) });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof AliasInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ weights: [] }, { weights: [0, 0] }, { weights: 'x' }, { weights: [1, -1] }]) expect(failing(over)).toEqual(['weights-of-a-die']);
    for (const over of [{ uniforms: [1] }, { uniforms: [-0.1] }, { uniforms: 3 }]) expect(failing(over)).toEqual(['uniforms-below-one']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last: whether the package's own check sees it; it does not judge what the payer has left
    const planted: [string, string, string, boolean][] = [
      ['left[l] -= 1.0 - left[s];', '', 'shares-of-the-weights', false],
      ['if (place - column - keep[column]).sign() < 0 { column }', 'if (place - column - keep[column]).sign() >= 0 { column }', 'draws-by-the-table', false],
      ['keep[s] = left[s];', 'keep[s] = 1.0 - left[s];', 'shares-of-the-weights', false],
      ['steps.push(#{ column: i, keep: 1.0, alias: i, left: 0.0 });', '', 'every-column-once', false],
      ['alias: l, left: left[l] });', 'alias: l, left: -left[l] });', 'every-column-once', false],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, weights: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, weights: [1] } })).toMatch(/other weights/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, keeps: [10, 10, 10, 10] } })).toMatch(/entry 0 is drawn from 0.25/);
    const input = { weights: [1, 3], uniforms: [0.1] };
    const right = { keep: [0.5, 1], alias: [1, 1], drawn: [0], steps: [{ column: 0, keep: 0.5, alias: 1, left: 1 }, { column: 1, keep: 1, alias: 1, left: 0 }] };
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, ['shares-of-the-weights', 'every-column-once', 'draws-by-the-table']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ keep: [2, 1] })).toMatch(/not a table/);
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ ...right.steps[0], left: 'x' }, right.steps[1]] })).toMatch(/step 0/);
    expect(judge({ steps: [right.steps[0], right.steps[0]] })).toMatch(/fills column 0 again/);
    expect(judge({ steps: [{ ...right.steps[0], left: -1 }, right.steps[1]] })).toMatch(/is said to have -1 left/);
    expect(judge({ drawn: [1] })).toMatch(/falls on 0, 1 was drawn/);
    expect(judge({ drawn: [] })).toMatch(/0 draws/);
    expect([0, 0.49, 0.5, 0.999].map((u) => drawOf(right, u))).toEqual([0, 0.49, 0.5, 0.999].map((u) => { const i = Math.floor(2 * u); return 2 * u - i < right.keep[i] ? i : right.alias[i]; }));
    expect(shares(right)).toEqual([0.25, 0.75]);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['filled-columns'];
  const frames = [{ column: 0, keep: 0.5, alias: 1, left: 1 }, { column: 1, keep: 1, alias: 1, left: 0 }];
  it('is one frame a column, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], keep: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the columns filled, and says each in words', () => {
    expect(view.svg(null, frames, 1).match(/data-column/g)).toHaveLength(1);
    expect(view.svg(null, frames, 9).match(/<rect class/g)).toHaveLength(3);
    expect(view.svg(null, frames, 9).match(/<text/g)).toHaveLength(3);
    expect(view.svg(null, Array.from({ length: 60 }, () => frames[0]), 60)).not.toMatch(/<text/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Column 1 of 2 to be filled, number 1: entry 1 fills 0.500 of it, entry 2 the rest and has 1.000 left.');
    expect(view.caption(frames, 2, 'step')).toBe('Column 2 of 2 to be filled, number 2: entry 2 fills it alone.');
    expect(view.caption([], 0, 'step')).toBe('No column filled yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 columns in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('has the shares of its weights and draws as the oracle does', () => {
    const rnd = mulberry32(2);
    for (let t = 0; t < 20; t++) {
      const weights = Array.from({ length: 1 + Math.floor(40 * rnd()) }, () => rnd() ** 4 + 1e-6);
      const table = build(weights);
      const sum = weights.reduce((s, w) => s + w, 0);
      const plain = { keep: [...table.keep], alias: [...table.alias] };
      given(table).forEach((v, i) => expect(v).toBeCloseTo(weights[i] / sum, 12));
      shares(plain).forEach((v, i) => expect(v).toBeCloseTo(weights[i] / sum, 12));
      for (let k = 0; k < 50; k++) { const u = rnd(); expect(draw(table, u)).toBe(drawOf(plain, u)); }
    }
  });

  it('throws as often as it says, one number a throw, and as the weights have it for every shape', () => {
    for (const shape of ['dice', 'rank', 'chance']) {
      const run = trace(kernel, { ...base, shape, throws: 20000 }, 3);
      const { counts, share, chi } = run.result;
      expect(counts.reduce((s, c) => s + c, 0)).toBe(20000);
      expect(run.draws).toBe(20000 + (shape === 'chance' ? counts.length : 0));
      // ten degrees of freedom: beyond 3 once in a thousand
      expect(chi).toBeLessThan(3);
      counts.forEach((c, i) => expect(Math.abs(c / 20000 - share[i])).toBeLessThan(5 * Math.sqrt(share[i] / 20000)));
    }
  });
});
