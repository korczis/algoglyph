// The bilinear transform against references of its own: the reference cases proved in Lean, random filters whose
// roots are carried over one by one, planted mutations the independent oracle must name, the trace's view, and
// the plate's tones against the analog curve.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { counted, expanded, type BilinearInput, type BilinearStep } from '../../../src/contract/bilinear-transform.mjs';
import { view } from '../../../src/contract/views/transformed-coefficients';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { digital, kernel, maximallyFlat, through } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'bilinear-transform';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: BilinearInput; expect: { pull_of: number[]; above_of: number[]; below_of: number[]; top: number[]; top_dens: number[]; low: number[]; low_dens: number[] } };
type Out = { top: number[]; low: number[]; steps: BilinearStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['binomials-counted'];
const PROPS = ['coefficients-counted-out', 'sounds-like-the-analog-one', 'powers-taken-in-turn'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: BilinearInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: BilinearInput = { above: [1, 0, 0.5], below: [1, 1.4, 1], pull: 0.5 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved coefficients and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/coefficients/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength((c.input.below.length * (c.input.below.length + 1)) / 2);
    });
  }

  it('carries every real pole over by itself', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 8; t++) {
      // (s + a)(s + b)(s + c): each pole -a goes to (1 - pull a) / (1 + pull a)
      const roots = Array.from({ length: 1 + (t % 4) }, () => 0.1 + 3 * rnd());
      const pull = 0.05 + 2 * rnd();
      const times = (p: number[], r: number[]) => p.reduce((s, v, i) => { r.forEach((w, j) => { s[i + j] = (s[i + j] ?? 0) + v * w; }); return s; }, [] as number[]);
      const below = roots.reduce((p, a) => times(p, [a, 1]), [1]);
      const { low } = (await onDisk({ above: [1], below, pull })).output as Out;
      roots.reduce((p, a) => times(p, [1, -(1 - pull * a) / (1 + pull * a)]), [1]).forEach((v, k) => expect(low[k]).toBeCloseTo(v, 10));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof BilinearInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ below: [1] }, { below: 'x' }, { below: [1, -1, 1] }, { below: [1, 1, 0] }, { above: [] }, { above: [1, 1, 1, 1] }, { above: [2e6] }]) expect(failing(over)).toEqual(['analog-fraction']);
    for (const over of [{ pull: 0 }, { pull: 1001 }, { pull: '1' }]) expect(failing(over)).toEqual(['pull-of-the-match']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['low = widen(low, -1.0);', 'low = widen(low, 1.0);', 'coefficients-counted-out'],
      ['top = widen(top, -1.0);', 'top = widen(top, 1.0);', 'sounds-like-the-analog-one'],
      ['.map(|v| v * pull)', '', 'coefficients-counted-out'],
      ['let first = low[0];', 'let first = 1.0;', 'coefficients-counted-out'],
      ['steps: steps }', 'steps: [] }', 'powers-taken-in-turn'],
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
    expect([counted(1, 1, 0), counted(1, 1, 1), counted(1, 1, 2), counted(2, 0, 1)]).toEqual([1, 0, -1, -2]);
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, pull: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, pull_of: [3, 1] } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, top: [1] } })).toMatch(/the binomial theorem gives/);
    const input = { above: [1], below: [1, 1], pull: 1 };
    const right = { top: [0.5, 0.5], low: [1, 0], steps: [{ power: 1, place: 0, top: 0, low: 1 }, { power: 0, place: 0, top: 1, low: 2 }, { power: 0, place: 1, top: 1, low: 0 }] };
    expect(expanded(input).at(-1)).toMatchObject({ power: 0, top: [1, 1], low: [2, 0] });
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ top: [0.5] })).toMatch(/1 and 2 coefficients/);
    expect(judge({ top: [0.5, 0] })).toMatch(/top 1 is 0, the binomial theorem gives 0.5.*it is not the analog filter/);
    expect(judge({ steps: [] })).toMatch(/0 steps for 3/);
    expect(judge({ steps: [{ ...right.steps[0], top: 'x' }, ...right.steps.slice(1)] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], power: 0 }, ...right.steps.slice(1)] })).toMatch(/place 0 of power 0, not 0 of 1/);
    expect(judge({ steps: [{ ...right.steps[0], low: 3 }, ...right.steps.slice(1)] })).toMatch(/0 over 3/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['transformed-coefficients'];
  const frames = [{ power: 1, place: 0, top: 0, low: 1 }, { power: 0, place: 0, top: 1, low: 2 }, { power: 0, place: 1, top: 1, low: -3 }];
  it('is one frame a coefficient, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], low: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the polynomials after the last power shown, and says each coefficient in words', () => {
    expect(view.svg({}, frames, 1).match(/<rect/g)).toHaveLength(2);
    expect(view.svg({}, frames, 2).match(/<rect/g)).toHaveLength(2);
    expect(view.svg({}, frames, 9).match(/<rect/g)).toHaveLength(4);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 3, 'step')).toBe('Coefficient 3 of 3, down to power 0 of s, delay 1: 1.0000 above the line, -3.0000 below.');
    expect(view.caption([], 0, 'step')).toBe('No coefficient yet.');
    expect(view.caption(frames, 0, 'run')).toBe('3 coefficients in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('transforms as the oracle counts', () => {
    const m = new Meter();
    const input = { above: [2, -1], below: [1, 2, 3, 4], pull: 0.7 };
    const { top, low } = digital(input.above, input.below, input.pull, m);
    const want = expanded(input).at(-1)!;
    want.top.forEach((v, k) => expect(top[k]).toBeCloseTo(v / want.low[0], 12));
    want.low.forEach((v, k) => expect(low[k]).toBeCloseTo(v / want.low[0], 12));
    expect(m.get(MUL)).toBe(27);
    maximallyFlat(3).forEach((v, k) => expect(v).toBeCloseTo([1, 2, 2, 1][k], 12));
    expect(through({ top: [2], low: [1] }, 0.1, 5)).toBeCloseTo(2, 12);
  });

  it('meets the analog filter at the edge when it is matched, and only then', () => {
    for (const over of [{}, { at: 0.02, order: 4 }, { at: 0.45, order: 1 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Strength at the edge (measured)')).toBeCloseTo(Math.SQRT1_2, 3);
      expect(read(v, 'Largest miss of a tone')).toBeLessThan(1e-4);
    }
    const v = last({ matched: false });
    expect(read(v, 'Strength at the edge (measured)')).toBeLessThan(0.5);
    expect(read(v, 'The edge ends up at')).toBeCloseTo(Math.atan(0.3 * Math.PI) / Math.PI, 3);
  });
});
