// De-emphasis against references of its own: the reference cases proved in Lean, random signals sent
// through both filters, planted mutations the independent oracle must name, the trace's view, and the
// plate's noise against the closed form.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { constantOf, received } from '../../../src/contract/de-emphasis.mjs';
import { view } from '../../../src/contract/views/emphasis-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { analogueWin, boost, kernel, powerAt, spectrum, undo } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'de-emphasis';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { samples: number[]; sample_rate: number; tau: number; boost: boolean };
type Case = { id: string; input: Req; expect: { values: number[]; up: number; p: number; q: number } };
type Step = { n: number; change: number; value: number };
type Out = { keep: number; corner: number; steps: Step[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['weights-that-shrink'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: Req = { samples: [1, 1, 1, 1, 0, 0, 0, 0], sample_rate: 60000, tau: 50, boost: false };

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

  it('gives back what the station was given, for signals, rates and constants drawn at random', async () => {
    const rnd = mulberry32(7);
    for (let t = 0; t < 8; t++) {
      const samples = Array.from({ length: 150 }, () => 1000 * (rnd() - 0.5));
      const input = { samples, sample_rate: 10 ** (4 + 2 * rnd()), tau: 5 + 95 * rnd(), boost: true };
      const sent = (await onDisk(input)).output as Out;
      const back = (await onDisk({ ...input, boost: false, samples: sent.steps.map((s) => s.value) })).output as Out;
      back.steps.forEach((s, n) => expect(s.value).toBeCloseTo(samples[n], 7));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: [NaN] }, { boost: 1 }]) expect(failing(over)).toEqual(['samples-to-emphasise']);
    for (const over of [{ sample_rate: 999 }, { tau: 0 }, { tau: 'x' }]) expect(failing(over)).toEqual(['rate-and-time-constant']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string, boolean][] = [
      ['(x + d * before)', '(x + d * last)', 'the-two-sides-undo-each-other', false],
      ['x + d * (x - last)', 'x + d * (x - before)', 'the-two-sides-undo-each-other', true],
      ['change: value - before', 'change: value', 'one-value-a-sample', false],
      ['keep: d / (1.0 + d)', 'keep: 1.0 / (1.0 + d)', 'share-and-corner', false],
      ['(2.0 * PI() * input.tau)', '(PI() * input.tau)', 'share-and-corner', false],
    ];
    for (const [find, replace, property, boosted] of planted) {
      const input = { ...EX, boost: boosted };
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, tau: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, p: 2 } })).toMatch(/constant/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, values: [1, 1, 1, 1] } })).toMatch(/stand for/);
    const judge = (steps: unknown) => oracle.judge({ ...EX, samples: [4] }, { steps }, ['one-value-a-sample']).violations[0]?.message;
    expect(judge([{ n: 0, change: 1, value: 1 }])).toBeUndefined();
    expect(judge([])).toMatch(/0 steps/);
    expect(judge([{ n: 0, change: 'x', value: 1 }])).toMatch(/step 0/);
    expect(judge([{ n: 0, change: 2, value: 1 }])).toMatch(/change 2/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['emphasis-samples'];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ n: 0, change: 1, value: 1, more: 4 }])).toEqual([{ n: 0, change: 1, value: 1 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0, change: 1, value: null }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const frames = [{ n: 0, change: 0.25, value: 0.25 }, { n: 1, change: 0.1875, value: 0.4375 }];
    expect(view.svg(EX, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: changed by 0.1875 to 0.4375.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('runs the oracle’s filter, and undoes the station’s', () => {
    const rnd = mulberry32(3);
    const x = Float64Array.from({ length: 200 }, () => rnd() - 0.5);
    const d = constantOf({ sample_rate: 192000, tau: 50 });
    const m = new Meter();
    const y = undo(x, d, m);
    received([...x], d).forEach((v, n) => expect(y[n]).toBeCloseTo(v, 13));
    expect(m.get(MUL)).toBe(400);
    boost(y, d).forEach((v, n) => expect(v).toBeCloseTo(x[n], 13));
  });

  it('knows its response, and the closed form of the analogue network', () => {
    // the gain of a tone, from the filter run on it
    const f = 0.07;
    const n = 4000;
    const y = undo(Float64Array.from({ length: n }, (_, k) => Math.sin(2 * Math.PI * f * k)), 5);
    let power = 0;
    for (let k = n - 1000; k < n; k++) power += y[k] ** 2 / 500;
    expect(power).toBeCloseTo(powerAt(f, 5), 6);
    // the closed form against the integral it stands for
    let before = 0;
    let after = 0;
    for (let k = 0; k < 20000; k++) { const g = ((k + 0.5) / 20000) * 15; before += g * g; after += (g * g) / (1 + (g / 3) ** 2); }
    expect(analogueWin(15, 3)).toBeCloseTo(before / after, 5);
  });

  it('stands 2.35 dB above the network at half the sample rate, and below it over most of the band', () => {
    const d = constantOf({ sample_rate: 48000, tau: 50 });
    const over = (f: number) => 10 * Math.log10(powerAt(f, d) * (1 + (2 * Math.PI * f * d) ** 2));
    expect(over(0.5)).toBeCloseTo(2.35, 2);
    const below = Array.from({ length: 499 }, (_, k) => over((k + 1) / 1000)).filter((v) => v < 0).length;
    expect(below).toBeGreaterThan(250);
    expect(readFileSync(resolve(__dirname, '../README.md'), 'utf8')).toContain('2.35 dB above the network');
  });

  it('finds the line of a tone in the spectrum', () => {
    const p = spectrum(Float64Array.from({ length: 2048 }, (_, k) => Math.sin((2 * Math.PI * 20 * k) / 1024)), 40);
    expect(p.indexOf(Math.max(...p))).toBe(20);
    expect(p[30] / p[20]).toBeLessThan(1e-20);
  });

  it('brings the noise down as the response says for other seeds and settings, and leaves the music alone', () => {
    for (const seed of [2, 3]) for (const over of [{}, { tau: 75 }, { rate: 96 }] as Params[]) {
      const v = last(over, seed);
      expect(Math.abs(parseFloat(read(v, 'Noise brought down (measured)')) - parseFloat(read(v, 'By the filter’s response')))).toBeLessThan(0.6);
      expect(Number(read(v, 'Largest change to the music'))).toBeLessThan(1e-13);
    }
    expect(read(last({ noise: 0 }), 'Noise brought down (measured)')).toBe('no noise');
  });
});
