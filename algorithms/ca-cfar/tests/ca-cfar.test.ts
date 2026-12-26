// Cell-averaging CFAR against references of its own: the reference cases proved in Lean, random powers against
// neighbours gathered by distance, the same hits at any loudness, planted mutations the independent oracle must
// name, the trace's view, and the plate's false alarms counted against the rate asked for.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { neighbourhood, type CfarInput, type CfarStep } from '../../../src/contract/ca-cfar.mjs';
import { view } from '../../../src/contract/views/cells-against-noise';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { kernel, thresholds } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'ca-cfar';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: CfarInput; expect: { rate_of: number[]; factors: number[]; thresholds: number[]; hits: number[] } };
type Out = { steps: CfarStep[]; hits: number[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['neighbours-by-distance'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: CfarInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: CfarInput = { powers: [1, 2, 1, 12, 90, 12, 1, 2, 1], guard: 1, train: 2, false_alarm: 0.05 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved thresholds and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/thresholds/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.powers.length);
    });
  }

  it('agrees with the neighbours gathered by distance on random powers, and finds the same at any loudness', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 8; t++) {
      const guard = Math.floor(6 * rnd());
      const input = { powers: Array.from({ length: 2 * guard + 2 + Math.floor(200 * rnd()) }, () => -Math.log(1 - rnd()) * (rnd() < 0.05 ? 50 : 1)), guard, train: 1 + Math.floor(20 * rnd()), false_alarm: 10 ** (-4 * rnd() - 0.4) };
      const hits = ((await onDisk(input)).output as unknown as Out).hits;
      expect(((await onDisk({ ...input, powers: input.powers.map((v) => 1024 * v) })).output as unknown as Out).hits).toEqual(hits);
    }
  });

  it('refuses what its preconditions exclude', async () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof CfarInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ powers: 'x' }, { powers: [1, 1, 1, 1, -1] }, { powers: [1, 1, 1, 1, 2e12] }]) expect(failing(over)).toEqual(['powers-in-cells']);
    for (const over of [{ guard: -1 }, { guard: 4 }, { guard: 0.5 }, { train: 0 }, { train: 33 }, { powers: [1, 1, 1] }]) expect(failing(over)).toEqual(['guard-leaves-neighbours']);
    for (const over of [{ false_alarm: 0 }, { false_alarm: 0.6 }]) expect(failing(over)).toEqual(['rate-of-false-alarms']);
    expect((await judged(text('algorithm.rhai'), { ...EX, guard: 4 })).status).not.toBe('ok');
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['for d in input.guard + 1..=input.guard + input.train {', 'for d in 1..=input.train {', 'threshold-from-the-neighbours'],
      ['if n + d < count {', 'if n + d < count - 1 {', 'threshold-from-the-neighbours'],
      ['** (-1.0 / m) - 1.0', '** (-1.0 / m)', 'threshold-from-the-neighbours'],
      ['let hit = x > threshold;', 'let hit = x > sum / cells;', 'hits-above-the-threshold'],
      ['steps: steps, hits: hits }', 'steps: steps, hits: [] }', 'hits-above-the-threshold'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, train: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, rate_of: [1, 5] } })).toMatch(/another rate/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, factors: [0, 1, 1] } })).toMatch(/do not give the rate/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, thresholds: [1] } })).toMatch(/the neighbours give/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, hits: [] } })).toMatch(/the thresholds give 1/);
    const right = { steps: [{ n: 0, noise: 5, cells: 1, threshold: 15, hit: false }, { n: 1, noise: 1, cells: 1, threshold: 3, hit: true }], hits: [1] };
    const judge = (over: object) => oracle.judge({ powers: [1, 5], guard: 0, train: 1, false_alarm: 0.25 }, { ...right, ...over }, ['threshold-from-the-neighbours', 'hits-above-the-threshold']).violations.map((v) => v.message).join('; ');
    const second = (over: object) => ({ steps: [right.steps[0], { ...right.steps[1], ...over }] });
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge(second({ hit: 'x' }))).toMatch(/step 1/);
    expect(judge(second({ cells: 2 }))).toMatch(/2 neighbours, it has 1/);
    expect(judge(second({ noise: 2 }))).toMatch(/the neighbours have 1/);
    expect(judge(second({ threshold: 4 }))).toMatch(/the rate asks for/);
    expect(judge(second({ hit: false }))).toMatch(/is said to be none/);
    expect(judge({ steps: [{ ...right.steps[0], hit: true }, right.steps[1]] })).toMatch(/is said to be a hit/);
    expect(judge({ hits: [] })).toMatch(/the hits are 1/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['cells-against-noise'];
  const frames = [{ n: 0, noise: 5, cells: 1, threshold: 15, hit: false }, { n: 1, noise: 1, cells: 1, threshold: 3, hit: true }];
  it('is one frame a cell, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], noise: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the cells shown, and says each in words', () => {
    const input = { powers: [1, 5] };
    expect(view.svg(input, frames, 1).match(/data-cell/g)).toHaveLength(1);
    expect(view.svg(input, frames, 1)).not.toMatch(/fill-green/);
    expect(view.svg(input, frames, 9).match(/fill-green-600/g)).toHaveLength(1);
    expect(view.svg({ powers: ['<b>'] }, frames, 2)).not.toMatch(/<b>|NaN/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Cell 1 of 2: noise 5.000 from 1 neighbours, threshold 15.00, no hit.');
    expect(view.caption(frames, 2, 'step')).toMatch(/a hit\.$/);
    expect(view.caption([], 0, 'step')).toBe('No cell read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 cells in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('sets the thresholds the oracle sets', () => {
    const rnd = mulberry32(7);
    const powers = Float64Array.from({ length: 150 }, () => 9 * rnd());
    const m = new Meter();
    const line = thresholds(powers, 3, 7, 0.01, m);
    neighbourhood({ powers: [...powers], guard: 3, train: 7, false_alarm: 0.01 }).forEach((w, n) => expect(line[n]).toBeCloseTo(w.threshold, 9));
    expect(m.get(MUL)).toBe(150);
  });

  it('lets as much noise through as was asked for, and finds the targets', () => {
    for (const [over, off] of [[{}, 0.2], [{ rate: '0.01' }, 0.08], [{ rate: '0.05', train: 2 }, 0.04]] as [Params, number][]) {
      expect(Math.abs(read(last(over), 'Measured over asked for') - 1), JSON.stringify(over)).toBeLessThan(off);
    }
    const v = last({ target: 25 });
    expect(read(v, 'Targets found')).toBe(4);
    expect(read(v, 'Other hits with the fixed threshold')).toBeGreaterThan(50);
  });
});
