// The ziggurat against references of its own: the reference cases proved in Lean, random numbers against every
// try as a point of the plane, planted mutations the independent oracle must name, the trace's view, and the
// plate's table and draws against the moments of the two curves.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { replay, tailBeyond, type ZigguratInput, type ZigguratTry } from '../../../src/contract/ziggurat.mjs';
import { view } from '../../../src/contract/views/ziggurat-tries';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { atOnce, beyond, build, draw, kernel, type Shape, type Tries } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'ziggurat';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: ZigguratInput; expect: { normal: number; layers: number; area: number; edges: number[] } };
type Out = { area: number; edges: number[]; steps: ZigguratTry[]; drawn: number[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['points-under-the-curve'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: ZigguratInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: ZigguratInput = { shape: 'normal', layers: 8, uniforms: [0.3, 0.5, 0.95, 0.2, 0.3, 0.95, 0.6, 0.9, 0.03, 0.99, 0.4, 0.3, 0.65, 0.1] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved layers and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/edges/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength((e.output as Out).steps.length);
    });
  }

  it('makes one try of every kind of the example', async () => {
    const out = (await onDisk(EX)).output as Out;
    expect(out.steps.map((s) => s.how)).toEqual(['inside', 'edge', 'missed', 'tail', 'inside']);
    expect(out.drawn).toHaveLength(4);
  });

  it('takes the points under the curve and no others, for random tables and numbers', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 8; t++) await onDisk({ shape: t % 2 ? 'normal' : 'exponential', layers: 4 + Math.floor((t < 4 ? 8 : 250) * rnd()), uniforms: Array.from({ length: Math.floor(600 * rnd()) }, rnd) });
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof ZigguratInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ shape: 'cauchy' }, { layers: 3 }, { layers: 8.5 }, { layers: 257 }]) expect(failing(over)).toEqual(['curve-and-layers']);
    for (const over of [{ uniforms: [1] }, { uniforms: [-0.1] }, { uniforms: 3 }]) expect(failing(over)).toEqual(['numbers-for-the-tries']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['if y < height(normal, x) { "edge" } else { "missed" }', '"edge"', 'tries-under-the-curve'],
      ['if how != "missed" { drawn.push(x); }', 'drawn.push(x);', 'taken-in-order'],
      ['for k in 0..52 {', 'for k in 0..12 {', 'layers-of-one-area'],
      ['if pick % sides == 1 { x = -x; }', '', 'tries-under-the-curve'],
      ['a /= edges[1];', 'a /= edges[2];', 'tries-under-the-curve'],
      ['at += used;', 'at += 2;', 'tries-under-the-curve'],
    ];
    for (const [find, replace, property] of planted) {
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
    // the package's own check sees all of them but the wrong slope of the tail, whose draw it does not make again
    for (const [find, replace] of planted) expect((await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX)).ownCheck, find).toBe(find.startsWith('a /='));
  });

  it('refuses a case or an answer that is not what it says', async () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, layers: 1 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, layers: 9 } })).toMatch(/another curve/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, edges: [1] } })).toMatch(/no table/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, area: 1 } })).toMatch(/off the stated area/);
    const right = (await onDisk(EX)).output as Out;
    const judge = (over: object) => oracle.judge(EX, { ...right, ...over }, ['layers-of-one-area', 'tries-under-the-curve', 'taken-in-order']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ edges: [1, 0] })).toMatch(/not 9 falling ends/);
    expect(judge({ area: 0.2 })).toMatch(/layer 0 has the area/);
    const wide = right.edges.map((v, i) => (i ? v : right.area / Math.exp(-(right.edges[1] ** 2) / 2)));
    expect(judge({ edges: wide })).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 tries, the numbers give 5/);
    expect(judge({ steps: right.steps.map((s) => ({ ...s, how: 'x' })) })).toMatch(/step 0/);
    expect(judge({ steps: right.steps.map((s) => ({ ...s, used: 7 })) })).toMatch(/try 0/);
    expect(judge({ drawn: [] })).toMatch(/drawn is/);
  });

  it('stops where the numbers run out, in every part of a try', () => {
    const e8 = cases.find((c) => c.id === 'normal-eight')!.expect.edges.map((v) => v / 1e9);
    const of = (uniforms: number[]) => replay({ shape: 'normal', layers: 8, uniforms }, e8).length;
    expect([of([]), of([0.3]), of([0.3, 0.5]), of([0.95, 0.9]), of([0.03, 0.99]), of([0.03, 0.99, 0.4]), of([0.03, 0.99, 0.4, 0.3])]).toEqual([0, 0, 1, 0, 0, 0, 1]);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['ziggurat-tries'];
  const frames = [{ layer: 2, x: 0.5, how: 'inside', used: 2 }, { layer: 7, x: -0.4, how: 'missed', used: 3 }, { layer: 0, x: 3.1, how: 'tail', used: 4 }];
  it('is one frame a try, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], how: 'maybe' }])).toThrow(/trace step 0/);
  });

  it('draws the tries shown, and says each in words', () => {
    const input = { layers: 8 };
    expect(view.svg(input, frames, 1).match(/data-try/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/data-try="missed"/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<line/g)).toHaveLength(10);
    expect(view.svg({ layers: 200 }, [frames[0]], 9).match(/<line/g)).toHaveLength(1);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Layer 3 from the foot, at 0.5000: taken at once, for 2 numbers.');
    expect(view.caption(frames, 2, 'step')).toBe('Layer 8 from the foot, at -0.4000: above the curve, missed, for 3 numbers.');
    expect(view.caption([{ ...frames[0], how: 'x' }], 1, 'step')).toMatch(/unknown/);
    expect(view.caption([], 0, 'step')).toBe('No try yet.');
    expect(view.caption(frames, 0, 'run')).toBe('3 tries in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('builds the proved tables and draws as the oracle does', () => {
    for (const c of cases) {
      const t = build(c.input.shape, c.input.layers);
      c.expect.edges.forEach((v, i) => expect(t.edges[i]).toBeCloseTo(v / 1e9, 7));
      expect(beyond(c.input.shape, t.edges[1])).toBeCloseTo(tailBeyond(c.input.shape, t.edges[1]), 10);
      const rnd = mulberry32(3);
      const uniforms = Array.from({ length: 3000 }, rnd);
      const want = replay({ ...c.input, uniforms }, [...t.edges]).filter((s) => s.how !== 'missed');
      let at = 0;
      const tries: Tries = { inside: 0, edge: 0, missed: 0, tail: 0 };
      for (const w of want) expect(draw(t, () => uniforms[at++], tries)).toBeCloseTo(w.x, 12);
    }
  });

  it('has the mean and the spread of its curve, and decides at once as often as its layers say', () => {
    for (const shape of ['normal', 'exponential'] as Shape[]) for (const layers of [4, 64]) {
      const { mean, variance, chi, tries, table } = trace(kernel, { ...base, shape, layers, draws: 20000 }, 5).result;
      // five standard errors of 20000 draws
      expect(Math.abs(mean - (shape === 'normal' ? 0 : 1))).toBeLessThan(0.036);
      expect(Math.abs(variance - 1)).toBeLessThan(shape === 'normal' ? 0.05 : 0.1);
      // nine degrees of freedom: beyond 3.6 less than once in five thousand
      expect(chi).toBeLessThan(3.6);
      const all = tries.inside + tries.edge + tries.missed + tries.tail;
      expect(all - tries.missed).toBe(20000);
      expect(Math.abs(tries.inside / all - atOnce(table))).toBeLessThan(0.018);
    }
  });
});
