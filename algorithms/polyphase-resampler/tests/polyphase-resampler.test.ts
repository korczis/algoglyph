// Polyphase resampling against references of its own: the reference cases proved in Lean, random
// ratios against a convolution with the zeros written, planted mutations the independent oracle must
// name, the trace's view, and the plate's filter, lines and false tones.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { throughZeros } from '../../../src/contract/polyphase-resampler.mjs';
import { view } from '../../../src/contract/views/resampled-outputs';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { bessel, copiesOnLines, design, kernel, lines, resample, response } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'polyphase-resampler';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { samples: number[]; up: number; down: number; filter: number[] };
type Case = { id: string; input: Req; expect: { values: number[] } };
type Step = { m: number; newest: number; phase: number; value: number };
type Out = { gains: number[]; multiplications: number; stuffed: number; steps: Step[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['zeros-written'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: Req = { samples: [0, 3, 6, 3, 0, -3, -6, -3], up: 3, down: 2, filter: [1, 2, 3, 2, 1] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.expect.values.length);
    });
  }

  it('is the convolution with the zeros written for ratios, filters and signals drawn at random', async () => {
    const rnd = mulberry32(4);
    const some = (n: number) => Array.from({ length: n }, () => 200 * (rnd() - 0.5));
    for (let t = 0; t < 14; t++) {
      await onDisk({ samples: some(1 + Math.floor(60 * rnd())), up: 1 + Math.floor(9 * rnd()), down: 1 + Math.floor(9 * rnd()), filter: some(1 + Math.floor(50 * rnd())) });
    }
  });

  it('passes a constant where every phase adds up to one', async () => {
    const filter = [...design(3, 5, 4, 60)];
    const flat = filter.map((c, j) => c / filter.reduce((s, v, k) => (k % 3 === j % 3 ? s + v : s), 0));
    const out = (await onDisk({ samples: Array(60).fill(7), up: 3, down: 5, filter: flat })).output as Out;
    out.gains.forEach((g) => expect(g).toBeCloseTo(1, 12));
    out.steps.filter((s) => s.m * 5 >= flat.length).forEach((s) => expect(s.value).toBeCloseTo(7, 11));
    expect(out.multiplications).toBeLessThan(out.stuffed / 14);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: [1e7] }, { filter: [] }, { filter: 'x' }]) expect(failing(over)).toEqual(['signal-and-filter']);
    for (const over of [{ up: 0 }, { down: 65 }, { up: 1.5 }, { samples: Array(65).fill(1), up: 64, down: 1 }]) expect(failing(over)).toEqual(['whole-ratio']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let j = phase;', 'let j = 0;', 'values-are-the-whole-convolution'],
      ['let phase = place % up;', 'let phase = (place + 1) % up;', 'places-in-the-fast-rate'],
      ['let j = r;', 'let j = 0;', 'gains-of-the-phases'],
      ['multiplications += 1;', 'multiplications += 2;', 'only-real-samples-multiplied'],
      ['stuffed: x.len() * up * h.len()', 'stuffed: x.len() * h.len()', 'only-real-samples-multiplied'],
    ];
    // a filter whose phases add up to different sums, so that a gain taken from another phase shows
    const input = { ...EX, filter: [1, 2, 3, 2, 5] };
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, up: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { values: [1] } })).toMatch(/convolution/);
    const judge = (steps: unknown) => oracle.judge(c.input, { steps }, ['places-in-the-fast-rate']).violations[0].message;
    expect(judge([])).toMatch(/0 outputs/);
    expect(judge(Array.from({ length: 6 }, () => ({ m: 0, newest: 0, phase: 0, value: null })))).toMatch(/step 0/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['resampled-outputs'];
  it('is one frame an output, and anything else is refused', () => {
    expect(adapter.frames([{ m: 0, newest: 0, phase: 1, value: 0.5, more: 4 }])).toEqual([{ m: 0, newest: 0, phase: 1, value: 0.5 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ m: 0, newest: 0.5, phase: 0, value: 0 }])).toThrow(/trace step 0/);
  });

  it('draws the outputs shown among the samples, and says each in words', () => {
    const frames = [{ m: 0, newest: 0, phase: 0, value: 1 }, { m: 1, newest: 0, phase: 2, value: -2.5 }];
    const svg = view.svg(EX, frames, 1);
    expect(svg.match(/data-output/g)).toHaveLength(1);
    expect(svg.match(/<circle/g)).toHaveLength(8);
    expect(view.svg(EX, frames, 9).match(/data-output/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Output 2 of 2: phase 2 from sample 1 back, value -2.5000.');
    expect(view.caption([], 0, 'step')).toBe('No output made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 outputs in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('runs the oracle’s convolution, and counts its products', () => {
    const rnd = mulberry32(6);
    const x = Array.from({ length: 40 }, () => rnd() - 0.5);
    const h = design(4, 3, 2, 40);
    const m = new Meter();
    const y = resample((n) => x[n] ?? 0, h, 4, 3, 50, m);
    throughZeros({ samples: x, up: 4, down: 3, filter: [...h] }).values.slice(0, 50).forEach((v, k) => expect(y[k]).toBeCloseTo(v, 12));
    expect(m.get(MUL)).toBe([...y].reduce((s, _, k) => s + Math.ceil((h.length - ((3 * k) % 4)) / 4), 0));
  });

  it('designs a filter that is symmetric, adds up to L and reaches the stopband it was asked for', () => {
    expect(bessel(0)).toBe(1);
    expect(bessel(1)).toBeCloseTo(1.2660658777520084, 14);
    for (const stop of [40, 80]) {
      const h = design(3, 2, 16, stop);
      h.forEach((v, j) => expect(v).toBeCloseTo(h[h.length - 1 - j], 14));
      expect(response(h, 0)).toBeCloseTo(3, 12);
      for (let f = 0.25; f <= 0.5; f += 0.003) expect(20 * Math.log10(response(h, f) / 3)).toBeLessThan(1 - stop);
    }
  });

  it('reads the height of a tone on a line, and of a constant', () => {
    const y = Float64Array.from({ length: 1680 }, (_, m) => 0.5 + 2 * Math.cos((2 * Math.PI * 7 * m) / 1680 + 1) + (m % 2 ? -0.25 : 0.25));
    const l = lines(y);
    expect(l[0]).toBeCloseTo(0.5, 10);
    expect(l[7]).toBeCloseTo(2, 10);
    expect(l[840]).toBeCloseTo(0.25, 10);
    expect(l[8]).toBeLessThan(1e-10);
  });

  it('adds the copies that fold onto one line with their phases', () => {
    // up by two and down by two with a single coefficient changes nothing: one line, as high as the tone
    expect([...copiesOnLines(Float64Array.of(2), 2, 2, 100)]).toEqual([[100, 2]]);
    // up by two and down by one, unfiltered: the tone and its mirror stand equally high
    const both = copiesOnLines(Float64Array.of(2), 2, 1, 100);
    expect(both.get(100)).toBeCloseTo(1, 12);
    expect(both.get(740)).toBeCloseTo(1, 12);
  });

  it('counts a constant among the false tones, though its line is number zero', () => {
    // at 6/5 a copy folds onto line 0 first and a stronger one onto a later line
    const v = last({ up: 6, down: 5, tone: 0.4, reach: 4, stop: 60 });
    expect(parseFloat(read(v, 'Strongest false tone (measured)'))).toBeCloseTo(-74.17, 1);
    expect(parseFloat(read(v, 'What the filter passes of it'))).toBeCloseTo(-74.17, 1);
  });

  it('finds the false tone where the filter’s response puts it, for every ratio', () => {
    for (let up = 1; up <= 8; up++) for (let down = 1; down <= 8; down++) {
      const v = last({ up, down, reach: 3, tone: 0.7 });
      const [measured, law] = ['Strongest false tone (measured)', 'What the filter passes of it'].map((l) => read(v, l));
      // down by a multiple of up, every copy folds onto the tone itself and no line is left over
      if (down % up === 0) expect([measured, law], `${up}/${down}`).toEqual(['none', 'none']);
      else expect(Math.abs(parseFloat(measured) - parseFloat(law)), `${up}/${down}`).toBeLessThan(0.05);
    }
  });
});
