// The running median against references of its own: the reference cases proved in Lean, random signals
// against windows sorted afresh, planted mutations the independent oracle must name, the trace's view, and
// the plate's clicks counted against the binomial law.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { sortedWindow, type MedianInput, type MedianStep } from '../../../src/contract/running-median-filter.mjs';
import { view } from '../../../src/contract/views/median-windows';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { kernel, mean, median, outvoted, place, SHIFTS } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'running-median-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: MedianInput; expect: { half: number; samples: number[]; values: number[] } };
type Out = { changed: number; moved: number; steps: MedianStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['windows-sorted-afresh'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: MedianInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: MedianInput = { samples: [1, 2, 30, 1, 2, 9, 10, -20, 9, 10], width: 5 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved medians and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with windows sorted afresh on random signals, with many equal values and with none', async () => {
    const rnd = mulberry32(13);
    for (let t = 0; t < 16; t++) {
      const samples = Array.from({ length: 1 + Math.floor(120 * rnd()) }, () => (t % 2 ? Math.floor(5 * rnd()) : 2e3 * rnd() - 1e3));
      const width = 1 + 2 * Math.floor(32 * rnd());
      const out = (await onDisk({ samples, width })).output as Out;
      expect(out.steps.map((s) => s.value)).toEqual([...median(Float64Array.from(samples), (width - 1) / 2)]);
    }
  });

  it('commutes with a rising curve, and keeps what only rises', async () => {
    const values = async (samples: number[]) => ((await onDisk({ ...EX, samples })).output as Out).steps.map((s) => s.value);
    expect(await values(EX.samples.map((v) => v ** 3))).toEqual((await values(EX.samples)).map((v) => v ** 3));
    const ramp = [-4, -4, 0, 1, 1, 8, 90];
    expect(await values(ramp)).toEqual(ramp);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof MedianInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: [2e9] }, { samples: 'x' }]) expect(failing(over)).toEqual(['samples-to-smooth']);
    for (const over of [{ width: 4 }, { width: 65 }, { width: -1 }, { width: 1.5 }]) expect(failing(over)).toEqual(['odd-width']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last: whether the package's own check sees it; it only bounds the values moved
    const planted: [string, string, string, boolean][] = [
      ['let value = window[half];', 'let value = window[half - 1];', 'middle-of-the-sorted-window', false],
      ['high: window[input.width - 1]', 'high: window[half]', 'middle-of-the-sorted-window', false],
      ['let left = samples[max(0, n - half - 1)];', 'let left = samples[max(0, n - half)];', 'one-out-one-in', false],
      ['moved += (from - to).abs();', 'moved += 1;', 'changes-and-shifts-counted', true],
      ['if value != samples[n] {\n            changed += 1;', 'if value > samples[n] {\n            changed += 1;', 'changes-and-shifts-counted', false],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, width: 2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, values: [1] } })).toMatch(/sorted windows give/);
    expect(sortedWindow({ samples: [5, 1, 3], width: 7 }, 0)).toEqual([1, 3, 3, 5, 5, 5, 5]);
    const judge = (steps: unknown) => oracle.judge({ samples: [1, 2], width: 1 }, { steps }, ['middle-of-the-sorted-window']).violations[0]?.message;
    const one = { n: 0, left: 1, came: 1, low: 1, high: 1, value: 1 };
    expect(judge([one])).toMatch(/1 steps/);
    expect(judge([one, { ...one, value: 'x' }])).toMatch(/step 1/);
    expect(judge([one, one])).toMatch(/sample 1: 1, the middle/);
    expect(judge([{ ...one, high: 2 }, one])).toMatch(/reaches from 1 to 1/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['median-windows'];
  const frames = [{ n: 0, left: 1, came: 2, low: 1, high: 2, value: 1 }, { n: 1, left: 1, came: -30, low: -30, high: 2, value: 1.5 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], low: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the windows shown over all the samples, and says each in words', () => {
    expect(view.svg({ samples: [1, -2] }, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg({ samples: [1, -2] }, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: 1 out, -30 in; from -30 to 2, median 1.5.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('finds places, medians and means, and counts what it shifts', () => {
    expect([0, 1, 2.5, 9].map((v) => place(Float64Array.of(1, 2, 3), 3, v))).toEqual([0, 0, 2, 3]);
    const m = new Meter();
    expect([...median(Float64Array.of(1, 9, 2, 3), 1, m)]).toEqual([1, 2, 3, 3]);
    expect(m.get(SHIFTS)).toBeGreaterThan(0);
    expect([...mean(Float64Array.of(3, 9, 0), 1)]).toEqual([5, 4, 3]);
  });

  it('knows the chance that the clicks win', () => {
    expect(outvoted(0.1, 0)).toBeCloseTo(0.1, 15);
    expect(outvoted(0.1, 1)).toBeCloseTo(3 * 0.01 * 0.9 + 0.001, 15);
    expect(outvoted(0.5, 7)).toBeCloseTo(0.5, 14);
  });

  it('counts what the law promises for other seeds and settings, and beats the mean', () => {
    for (const seed of [2, 3]) for (const over of [{}, { half: 1 }, { half: 2, clicks: 30 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(parseFloat(read(v, 'Clicks left (measured)')) - parseFloat(read(v, 'By the binomial law')))).toBeLessThan(0.8);
      // with three in ten struck, a window of five is outvoted so often that the mean is the better one
      const [median, mean] = ['Error of the median', 'Error of the mean'].map((label) => Number(read(v, label)));
      expect(median < mean).toBe(over.clicks === undefined);
    }
    expect(read(last({ half: 0 }), 'Clicks left (measured)')).toBe(read(last({ half: 0 }), 'Samples struck'));
    expect(read(last({ clicks: 0 }), 'Error without a filter')).toBe('0.0000');
  });
});
