// The allpass filter against references of its own: the reference cases proved in Lean, random signals against
// the closed answer to a click, planted mutations the independent oracle must name, the trace's view, and
// the plate's burst against the delay the filter has at its frequency.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { folded, type AllpassInput, type AllpassStep } from '../../../src/contract/allpass-filter.mjs';
import { view } from '../../../src/contract/views/line-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { allpass, kernel, late } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'allpass-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: AllpassInput; expect: { delay: number; gain_of: number[]; samples: number[]; nums: number[]; dens: number[] } };
type Out = { steps: AllpassStep[]; held: number };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['clicks-added-up'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: AllpassInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: AllpassInput = { samples: [16, 0, 0, 0, 0, 0], gain: 0.5, delay: 2 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with the added clicks on random signals, gains and lines', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 12; t++) await onDisk({ samples: Array.from({ length: 1 + Math.floor(300 * rnd()) }, () => 2000 * rnd() - 1000), gain: 1.9 * rnd() - 0.95, delay: 1 + Math.floor(40 * rnd()) });
  });

  it('gives one click back with all its energy, however it is cut up', async () => {
    const out = (await onDisk({ samples: [1, ...new Array(400).fill(0)], gain: 0.8, delay: 3 })).output as Out;
    expect(out.steps.reduce((s, u) => s + u.value ** 2, 0)).toBeCloseTo(1, 12);
    expect(out.held).toBeLessThan(1e-12);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof AllpassInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['samples-to-pass']);
    for (const over of [{ gain: 1 }, { delay: 0 }, { delay: 1.5 }, { delay: 1025 }]) expect(failing(over)).toEqual(['gain-below-one-and-a-line']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['value: end - input.gain * fed', 'value: end', 'sum-of-the-clicks'],
      ['let fed = x + input.gain * end;', 'let fed = x - input.gain * end;', 'sum-of-the-clicks'],
      ['let place = n % input.delay;', 'let place = 0;', 'sum-of-the-clicks'],
      ['fed: fed, value', 'fed: x, value', 'sum-of-the-clicks'],
      ['held: (1.0 - input.gain * input.gain) * held', 'held: held', 'no-energy-lost'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, gain: 2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, delay: 3 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the clicks add up/);
    const input = { samples: [4], gain: 0.5, delay: 1 };
    const right = { steps: [{ n: 0, end: 0, fed: 4, value: -2 }], held: 12 };
    const judge = (over: object, on = input) => oracle.judge(on, { ...right, ...over }, ['sum-of-the-clicks', 'no-energy-lost']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ ...right.steps[0], end: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], value: 1 }] })).toMatch(/the clicks add up to -2/);
    expect(judge({ steps: [{ ...right.steps[0], fed: 5 }] })).toMatch(/said to be fed in/);
    expect(judge({ held: -1 })).toMatch(/said to be held/);
    expect(judge({ steps: [{ n: 0, end: 0, fed: 3, value: 0 }], held: 16 }, { ...input, gain: 0 })).toMatch(/said to be fed in/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['line-samples'];
  const frames = [{ n: 0, end: 0, fed: 4, value: -2 }, { n: 1, end: 4, fed: 2, value: 3 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], fed: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const input = { samples: [4, 0] };
    expect(view.svg(input, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<rect/g)).toHaveLength(4);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: 4.0000 leaves the line, 2.0000 is fed in, 3.0000 goes out.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('filters as the oracle adds up', () => {
    const rnd = mulberry32(7);
    const input = { samples: Array.from({ length: 200 }, () => 2 * rnd() - 1), gain: -0.7, delay: 6 };
    const m = new Meter();
    const y = allpass(input.samples, input.gain, input.delay, m);
    folded(input).forEach((v, n) => expect(y[n]).toBeCloseTo(v, 12));
    expect(m.get(MUL)).toBe(400);
  });

  it('makes the burst as late as the formula says, and keeps its energy', () => {
    expect(late(0.2, 0, 9)).toBe(9);
    for (const over of [{}, { gain: -0.9 }, { gain: 0.3, delay: 20, tone: 0.31 }, { gain: 0, delay: 5 }] as Params[]) {
      const v = last(over);
      expect(Math.abs(read(v, 'The burst is late by (measured)') - read(v, 'By the formula'))).toBeLessThan(0.3);
      expect(read(v, 'Energy out for energy in')).toBeCloseTo(100, 3);
    }
  });
});
