// The Chebyshev filter against references of its own: the reference cases proved in Lean, random signals
// against the poles multiplied into one filter, planted mutations the independent oracle must name, the
// trace's view, and the plate's noise and tones measured against the law.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { chebyshev as byAngle, sectionPower, wholeFilter, type ChebyshevInput } from '../../../src/contract/chebyshev-filter.mjs';
import { view } from '../../../src/contract/views/section-waves';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { chebyshev, design, filter, kernel, power, spectrum, toneGain, type Section } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'chebyshev-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: ChebyshevInput; expect: { order: number; high: number; p: number; q: number; r: number; t: number; samples: number[]; nums: number[]; dens: number[] } };
type Out = { width: number; sections: Section[]; steps: { n: number; first: number; value: number }[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['poles-on-the-ellipse'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: ChebyshevInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: ChebyshevInput = { samples: [1, 0, -2, 3, 0.5], sample_rate: 48000, cutoff: 6000, order: 4, ripple: 1, highpass: false };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved fractions and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with the poles multiplied out, on random signals for every order and both sides', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 16; t++) {
      const rate = 10 ** (1 + 6 * rnd());
      await onDisk({ samples: Array.from({ length: 1 + Math.floor(90 * rnd()) }, () => 100 * (2 * rnd() - 1)), sample_rate: rate, cutoff: rate * (0.02 + 0.45 * rnd()), order: 1 + (t % 8), ripple: 0.01 + 5.9 * rnd(), highpass: t > 7 });
    }
  });

  it('holds at both ends of the cut-off, where the numbers are worst', async () => {
    for (const share of [0.001, 0.499]) for (const order of [1, 8]) for (const highpass of [false, true]) await onDisk({ ...EX, cutoff: share * 48000, order, highpass });
  });

  it('lets the gain swing over the whole ripple and no further, as often as its order says', async () => {
    for (const order of [4, 5]) {
      const { sections } = (await onDisk({ ...EX, order, ripple: 2 })).output as Out;
      const edge = 2 * Math.PI * EX.cutoff / EX.sample_rate;
      const gains = Array.from({ length: 4001 }, (_, i) => 10 * Math.log10(sections.reduce((p, s) => p * sectionPower(s, (edge * i) / 4000), 1)));
      expect(Math.max(...gains)).toBeCloseTo(0, 4);
      expect(Math.min(...gains)).toBeCloseTo(-2, 4);
      const turns = gains.filter((g, i) => i > 0 && i < 4000 && (g - gains[i - 1]) * (gains[i + 1] - g) < 0);
      expect(turns).toHaveLength(order - 1);
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof ChebyshevInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: [2e6] }, { highpass: 1 }]) expect(failing(over)).toEqual(['samples-to-ripple']);
    for (const over of [{ cutoff: 24000 }, { cutoff: 1 }, { sample_rate: 0 }]) expect(failing(over)).toEqual(['edge-below-half-the-rate']);
    for (const over of [{ ripple: 0 }, { ripple: 7 }]) expect(failing(over)).toEqual(['ripple-in-decibels']);
    for (const over of [{ order: 0 }, { order: 9 }, { order: 2.5 }]) expect(failing(over)).toEqual(['one-to-eight-rippled-poles']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last: whether the package's own check sees it; it says nothing on the order of the sections
    const planted: [string, string, string, ChebyshevInput, boolean][] = [
      ['+ at[1] * at[1];', '+ at[0] * at[0];', 'waves-within-the-ripple', EX, false],
      ['let i = input.order / 2 - 1 - back;', 'let i = back;', 'poles-from-the-ellipse', EX, true],
      ['if input.order % 2 == 0 {', 'if input.order % 2 == 2 {', 'waves-within-the-ripple', EX, false],
      ['#{ width: half_width(input.order, input.ripple)', '#{ width: 2.0 * half_width(input.order, input.ripple)', 'waves-within-the-ripple', EX, false],
      ['kept[i][1] = s.b2 * v - s.a2 * y;', 'kept[i][1] = s.b2 * v + s.a2 * y;', 'signal-obeys-the-rippled-filter', EX, false],
      ['if i == 0 {\n                first = y;', 'if i == 1 {\n                first = y;', 'signal-obeys-the-rippled-filter', EX, false],
      ['let k = edge[0] / edge[1];', 'let k = PI() * input.cutoff / input.sample_rate;', 'waves-within-the-ripple', EX, false],
      // the sine's series with a sign lost
      ['term = -term * r * r / ((2 * m) * (2 * m + 1));', 'term = term * r * r / ((2 * m) * (2 * m + 1));', 'waves-within-the-ripple', EX, false],
      // the logarithm's series and the exponential's with a wrong divisor
      ['1.0 / (23 - 2 * k)', '1.0 / (24 - 2 * k)', 'waves-within-the-ripple', EX, false],
      ['sum * r / (14 - m)', 'sum * r / (15 - m)', 'waves-within-the-ripple', EX, false],
    ];
    for (const [find, replace, property, input, own] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(own);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', async () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, order: 9 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, p: 2 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, r: 3 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the poles give/);
    const out = (await onDisk(EX)).output as Out;
    const judge = (o: unknown, id: string) => oracle.judge(EX, o, [id]).violations[0]?.message;
    expect(judge({ ...out, sections: [] }, 'waves-within-the-ripple')).toMatch(/0 sections/);
    expect(judge({ ...out, width: 1 }, 'waves-within-the-ripple')).toMatch(/the ellipse is/);
    expect(judge({ ...out, sections: out.sections.map((s) => ({ ...s, b1: 0 })) }, 'poles-from-the-ellipse')).toMatch(/zeros/);
    expect(judge({ ...out, sections: out.sections.map((s) => ({ ...s, b0: -s.b0, b1: -s.b1, b2: -s.b2 })) }, 'poles-from-the-ellipse')).toMatch(/steady end|zeros/);
    expect(judge({ ...out, steps: [] }, 'signal-obeys-the-rippled-filter')).toMatch(/0 steps/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, value: 'x' })) }, 'signal-obeys-the-rippled-filter')).toMatch(/step 0/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, n: 0 })) }, 'signal-obeys-the-rippled-filter')).toMatch(/step 1 says it is 0/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, value: s.value + 1 })) }, 'signal-obeys-the-rippled-filter')).toMatch(/whole filter/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['section-waves'];
  const frames = [{ n: 0, first: 0.5, value: 0.25 }, { n: 1, first: -1, value: 0.125 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0, first: 'a', value: 1 }])).toThrow(/trace step 0/);
  });

  it('draws the values shown over all the samples, and says each in words', () => {
    expect(view.svg({ samples: [1, -2] }, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg({ samples: [1, -2] }, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: -1.0000 after the first section, 0.1250 after the last.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('designs the filter whose poles the oracle multiplies out, and its law is that filter’s gain', () => {
    for (let order = 1; order <= 8; order++) for (const high of [false, true]) {
      const sections = design(0.11, order, 0.7, high);
      const { low } = wholeFilter({ sample_rate: 1, cutoff: 0.11, order, ripple: 0.7, highpass: high });
      expect(sections.reduce((p, s) => p + s.a1, 0)).toBeCloseTo(low[1], 10);
      for (const f of [0.03, 0.09, 0.11, 0.3]) expect(sections.reduce((p, s) => p * sectionPower(s, 2 * Math.PI * f), 1) / power(f, 0.11, order, 0.7, high)).toBeCloseTo(1, 7);
      for (const w of [0.1, 0.3, 1, 2.5]) expect(chebyshev(order, w) / byAngle(order, w)).toBeCloseTo(1, 9);
    }
  });

  it('counts five multiplications a section and sample', () => {
    const m = new Meter();
    filter(new Float64Array(10), design(0.1, 5, 1, false), m);
    expect(m.get(MUL)).toBe(5 * 3 * 10);
  });

  it('finds the line of a tone, and what a filter keeps of one', () => {
    const p = spectrum(Float64Array.from({ length: 2048 }, (_, n) => Math.cos((2 * Math.PI * 100 * n) / 1024)));
    expect(p.indexOf(Math.max(...p))).toBe(100);
    for (const f of [1000, 3000, 6000]) expect(toneGain(f / 48000, design(3000 / 48000, 4, 1, false)) / power(f / 48000, 3000 / 48000, 4, 1, false)).toBeCloseTo(1, 6);
  });

  it('measures the law at the edge and within the band for other seeds and settings', () => {
    for (const seed of [2, 3]) for (const over of [{}, { order: 1 }, { order: 6, high: true }, { cutoff: 8000, ripple: 3 }] as Params[]) {
      const v = last(over, seed);
      expect(read(v, 'Gain of a tone at the edge (measured)')).toBe(read(v, 'By the law'));
      expect(parseFloat(read(v, 'Noise off the law within the band, at most'))).toBeLessThan(0.8);
    }
    expect(read(last({ order: 1 }), 'Overshoot of a low-pass at an edge')).toBe('0.0 %');
    expect(read(last({ high: true }), 'Gain an octave below')).toMatch(/^-3\d\.\d\d dB$/);
  });
});
