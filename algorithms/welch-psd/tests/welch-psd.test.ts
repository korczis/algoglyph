// Welch's method against references of its own: the reference cases proved in Lean, random signals against the
// cosine sum of the autocorrelation, a tone in its place, planted mutations the independent oracle must name,
// the trace's view, and the plate's restlessness against Welch's own formula.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { correlated, type WelchInput, type WelchStep } from '../../../src/contract/welch-psd.mjs';
import { view } from '../../../src/contract/views/averaged-segments';
import { mulberry32 } from '../../../src/engines/signal/input';
import { BUTTERFLY, Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { density, kernel, strays } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'welch-psd';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: WelchInput; expect: { depth: number; count: number; halves: number[]; nums: number[]; dens: number[] } };
type Out = { density: number[]; power: number; steps: WelchStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['autocorrelation-of-the-segments'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: WelchInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: WelchInput = { samples: [1, 1, 3, 1, 0, -2, 1, 1, 4, 0], rate: 8, segment: 4, hop: 2, window: 'hann' };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved density and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/density/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.expect.count);
    });
  }

  it('agrees with the autocorrelation on random signals, segments and hops', async () => {
    const rnd = mulberry32(4);
    for (const segment of [2, 8, 16, 32, 128, 256]) {
      await onDisk({ samples: Array.from({ length: segment + Math.floor(300 * rnd()) }, () => 200 * rnd() - 100), rate: 10 ** (6 * rnd()), segment, hop: Math.ceil(segment / 4 + rnd() * 0.75 * segment), window: rnd() < 0.5 ? 'hann' : 'rect' });
    }
  });

  it('puts a tone in its own place, with its own power', async () => {
    const out = (await onDisk({ samples: Array.from({ length: 320 }, (_, n) => 3 * Math.cos((2 * Math.PI * 5 * n) / 64)), rate: 6400, segment: 64, hop: 32, window: 'rect' })).output as unknown as Out;
    expect(out.density[5] * 100).toBeCloseTo(4.5, 9);
    expect(out.power).toBeCloseTo(4.5, 9);
    expect(out.steps.map((s) => s.strongest)).toEqual(new Array(9).fill(5));
  });

  it('refuses what its preconditions exclude', async () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof WelchInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [1, 1] }, { samples: 'x' }, { samples: [1, 1, 1, 2e6] }, { rate: 0 }]) expect(failing(over)).toEqual(['signal-of-a-segment']);
    for (const over of [{ segment: 6 }, { segment: 1 }, { hop: 0 }, { hop: 5 }, { hop: 1.5 }, { window: 'flat' }]) expect(failing(over)).toEqual(['segment-hop-and-window']);
    expect((await judged(text('algorithm.rhai'), { ...EX, samples: [1, 1] })).status).not.toBe('ok');
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['v *= 2.0;', 'v *= 1.0;', 'density-of-the-autocorrelation'],
      ['re.push(w[from] * input.samples[start + from]);', 're.push(input.samples[start + from]);', 'density-of-the-autocorrelation'],
      ['turn_im.push(-sin(2.0 * PI() * k / size));\n    }\n    let sums', 'turn_im.push(0.0);\n    }\n    let sums', 'density-of-the-autocorrelation'],
      ['start += input.hop;', 'start += size;', 'power-of-the-segments'],
      ['power: power, steps: steps }', 'power: 0.0, steps: steps }', 'power-of-the-segments'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, hop: 3 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, count: 3 } })).toMatch(/other segments/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the autocorrelation gives/);
    const right = { density: [5, 1], power: 3, steps: [{ n: 0, start: 0, power: 1, strongest: 0 }, { n: 1, start: 2, power: 5, strongest: 0 }] };
    const judge = (over: object) => oracle.judge(c.input, { ...right, ...over }, ['density-of-the-autocorrelation', 'power-of-the-segments']).violations.map((v) => v.message).join('; ');
    const second = (over: object) => ({ steps: [right.steps[0], { ...right.steps[1], ...over }] });
    expect(judge({})).toBe('');
    expect(judge({ density: [5] })).toMatch(/1 values of the density/);
    expect(judge({ density: [5, 2] })).toMatch(/at place 1 is 2/);
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge(second({ power: 'x' }))).toMatch(/step 1/);
    expect(judge(second({ start: 1 }))).toMatch(/starts at 2/);
    expect(judge(second({ power: 4 }))).toMatch(/has the power 5/);
    expect(judge(second({ strongest: 1 }))).toMatch(/not strongest at place 1/);
    expect(judge(second({ strongest: 7 }))).toMatch(/not strongest at place 7/);
    expect(judge({ power: 1 })).toMatch(/3 on average/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['averaged-segments'];
  const frames = [{ n: 0, start: 0, power: 1, strongest: 0 }, { n: 1, start: 2, power: 5, strongest: 1 }];
  it('is one frame a segment, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], start: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the segments shown, and says each in words', () => {
    const input = { samples: [1, -1, 3, 1, 0, 0], segment: 4 };
    expect(view.svg(input, frames, 1).match(/data-segment/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<rect/g)).toHaveLength(8);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>|NaN/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Segment 2 of 2: from sample 3, power 5.000, strongest at place 1.');
    expect(view.caption([], 0, 'step')).toBe('No segment read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 segments in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('has the density the oracle has', () => {
    const rnd = mulberry32(7);
    const samples = Array.from({ length: 200 }, () => 2 * rnd() - 1);
    const m = new Meter();
    const { values, count } = density(samples, 32, 8, 'hann', m);
    correlated({ samples, rate: 1, segment: 32, hop: 8, window: 'hann' }).density.forEach((v, k) => expect(values[k]).toBeCloseTo(v, 10));
    expect(count).toBe(22);
    expect(m.get(BUTTERFLY)).toBe(22 * 16 * 5);
  });

  it('strays as far as the formula says, for every overlap', () => {
    // without overlap and window the segments are independent, and the root of their count is all there is
    expect(strays(64, 64, 'rect', 16)).toBeCloseTo(0.25, 12);
    for (const over of [{}, { window: 'rect' }, { segment: '64', overlap: '4' }, { segment: '1024', overlap: '1' }] as Params[]) {
      const v = last(over);
      expect(Math.abs(read(v, 'A value strays by (measured)') - read(v, 'By Welch’s formula')), JSON.stringify(over)).toBeLessThan(0.6);
      expect(read(v, 'Mean density of the noise')).toBeCloseTo(2, 1);
    }
    expect(read(last({}), 'The weak tone stands out by')).toBeGreaterThan(3);
  });
});
