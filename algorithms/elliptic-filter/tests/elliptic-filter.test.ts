// The elliptic filter against references of its own: the reference cases proved in Lean, random signals
// against the poles summed from theta series, planted mutations the independent oracle must name, the trace's
// view, and the plate's tones against the law.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { places, sectionPower, wholeFilter, type EllipticInput } from '../../../src/contract/elliptic-filter.mjs';
import { view } from '../../../src/contract/views/elliptic-sections';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { design, filter, heard, kernel, power, shape, type Section } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'elliptic-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: EllipticInput; expect: { order_of: number; high: number; p: number; q: number; r: number; t: number; u: number; v: number; samples: number[]; nums: number[]; dens: number[] } };
type Out = { selectivity: number; stop: number; sections: Section[]; steps: { n: number; first: number; value: number }[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['theta-series-poles'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: EllipticInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: EllipticInput = { samples: [1, 0, -2, 3, 0.5], sample_rate: 48000, cutoff: 6000, order: 4, ripple: 1, loss: 50, highpass: false };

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
      await onDisk({ samples: Array.from({ length: 1 + Math.floor(90 * rnd()) }, () => 100 * (2 * rnd() - 1)), sample_rate: rate, cutoff: rate * (0.02 + 0.45 * rnd()), order: 1 + (t % 8), ripple: 0.01 + 5.9 * rnd(), loss: 20 + 100 * rnd(), highpass: t > 7 });
    }
  });

  it('holds at both ends of every setting, where the numbers are worst', async () => {
    for (const share of [0.001, 0.499]) for (const order of [1, 8]) for (const highpass of [false, true]) for (const [ripple, loss] of [[0.01, 120], [6, 20]]) await onDisk({ ...EX, cutoff: share * 48000, order, highpass, ripple, loss });
  });

  it('waves over the whole ripple within the band, and up to the loss and no further beyond the gap', async () => {
    for (const order of [4, 5]) {
      const { sections, stop } = (await onDisk({ ...EX, order, ripple: 2 })).output as Out;
      const [edge, far] = [EX.cutoff, stop].map((f) => (2 * Math.PI * f) / EX.sample_rate);
      const gains = (from: number, to: number) => Array.from({ length: 4001 }, (_, i) => 10 * Math.log10(sections.reduce((p, s) => p * sectionPower(s, from + ((to - from) * i) / 4000), 1)));
      const turns = (g: number[]) => g.filter((v, i) => i > 0 && i < 4000 && (v - g[i - 1]) * (g[i + 1] - v) < 0).length;
      const band = gains(0, edge);
      expect(Math.max(...band)).toBeCloseTo(0, 4);
      expect(Math.min(...band)).toBeCloseTo(-2, 4);
      expect(turns(band)).toBe(order - 1);
      const beyond = gains(far, Math.PI);
      expect(beyond[0]).toBeCloseTo(-50, 6);
      expect(Math.max(...beyond)).toBeLessThan(-50 + 1e-6);
      expect(turns(beyond)).toBe(order - 1);
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof EllipticInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: [2e6] }, { highpass: 1 }]) expect(failing(over)).toEqual(['samples-between-two-bounds']);
    for (const over of [{ cutoff: 24000 }, { cutoff: 1 }, { sample_rate: 0 }]) expect(failing(over)).toEqual(['passband-edge-in-range']);
    for (const over of [{ ripple: 0 }, { ripple: 7 }, { loss: 19 }, { loss: 121 }, { loss: 'x' }]) expect(failing(over)).toEqual(['ripple-and-loss']);
    for (const over of [{ order: 0 }, { order: 9 }, { order: 2.5 }]) expect(failing(over)).toEqual(['one-to-eight-elliptic-poles']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last: whether the package's own check sees it; it says nothing on the order of the sections
    const planted: [string, string, string, boolean][] = [
      ['* (flat - notch),', '* (flat + notch),', 'zeros-and-poles-of-cd', false],
      ['let z = form.zeros[input.order / 2 - 1 - back];', 'let z = form.zeros[back];', 'zeros-and-poles-of-cd', true],
      ['let nome = (small[2] / 4.0) ** (0.25 / order);', 'let nome = (small[2] / 4.0) ** (0.2 / order);', 'narrowest-gap', false],
      ['{ k / form.selectivity };', '{ k };', 'narrowest-gap', false],
      ['if input.order % 2 == 0 {', 'if input.order % 2 == 2 {', 'zeros-and-poles-of-cd', false],
      ['lone = (1.0 + v) * lone / (1.0 - v * lone * lone);', 'lone = lone / (1.0 - v * lone * lone);', 'zeros-and-poles-of-cd', false],
      ['kept[i][1] = s.b2 * v - s.a2 * y;', 'kept[i][1] = s.b2 * v + s.a2 * y;', 'signal-obeys-the-elliptic-filter', false],
      ['if i == 0 {\n                first = y;', 'if i == 1 {\n                first = y;', 'signal-obeys-the-elliptic-filter', false],
    ];
    for (const [find, replace, property, own] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, find).toBe(own);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', async () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, order: 9 } })).toMatch(/precondition/);
    for (const over of [{ p: 2 }, { r: 3 }, { u: 5 }, { order_of: 1 }]) expect(oracle.caseError({ ...c, expect: { ...c.expect, ...over } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the poles give/);
    const out = (await onDisk(EX)).output as Out;
    const judge = (o: unknown, id: string) => oracle.judge(EX, o, [id]).violations[0]?.message;
    expect(judge({ ...out, selectivity: 0.9 }, 'narrowest-gap')).toMatch(/the nome gives/);
    expect(judge({ ...out, stop: 7000 }, 'narrowest-gap')).toMatch(/not 7000/);
    expect(judge({ ...out, sections: [] }, 'zeros-and-poles-of-cd')).toMatch(/0 sections/);
    expect(judge({ ...out, sections: out.sections.map((s) => ({ ...s, a1: 0 })) }, 'zeros-and-poles-of-cd')).toMatch(/of the poles is/);
    expect(judge({ ...out, sections: out.sections.map((s) => ({ ...s, b1: 0 })) }, 'zeros-and-poles-of-cd')).toMatch(/zeros/);
    expect(judge({ ...out, sections: [...out.sections].reverse() }, 'zeros-and-poles-of-cd')).toMatch(/rings more/);
    expect(judge({ ...out, steps: [] }, 'signal-obeys-the-elliptic-filter')).toMatch(/0 steps/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, value: 'x' })) }, 'signal-obeys-the-elliptic-filter')).toMatch(/step 0/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, n: 0 })) }, 'signal-obeys-the-elliptic-filter')).toMatch(/step 1 says it is 0/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, first: s.first + 1 })) }, 'signal-obeys-the-elliptic-filter')).toMatch(/first section/);
    expect(judge({ ...out, steps: out.steps.map((s) => ({ ...s, value: s.value + 1 })) }, 'signal-obeys-the-elliptic-filter')).toMatch(/whole filter/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['elliptic-sections'];
  const frames = [{ n: 0, first: 0.5, value: 0.25 }, { n: 1, first: -1, value: 0.125 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0, first: 'a', value: 1 }])).toThrow(/trace step 0/);
  });

  it('draws the values shown in two lanes over all the samples, and says each in words', () => {
    expect(view.svg({ samples: [1, -2] }, frames, 1).match(/data-part/g)).toHaveLength(2);
    expect(view.svg({ samples: [1, -2] }, frames, 9).match(/data-part="value"/g)).toHaveLength(2);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: -1.0000 after the first section, 0.1250 after the last.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('designs the filter whose poles the oracle multiplies out, and its law is that filter’s gain', () => {
    for (let order = 1; order <= 8; order++) for (const high of [false, true]) {
      const form = shape(order, 0.7, 45);
      const sections = design(0.11, order, form, high);
      const { low, narrow } = wholeFilter({ sample_rate: 1, cutoff: 0.11, order, ripple: 0.7, loss: 45, highpass: high });
      expect(form.selectivity).toBeCloseTo(narrow, 12);
      expect(sections.reduce((p, s) => p + s.a1, 0)).toBeCloseTo(low[1], 9);
      for (const f of [0.03, 0.09, 0.11, 0.3]) expect(sections.reduce((p, s) => p * sectionPower(s, 2 * Math.PI * f), 1) / power(f, 0.11, order, form, high)).toBeCloseTo(1, 6);
    }
    // the poles lie to the left, in mirrored pairs
    const { poles } = places({ order: 5, ripple: 1, loss: 60 });
    expect(poles.every(([re]) => re < 0)).toBe(true);
    expect(poles.reduce((s, [, im]) => s + im, 0)).toBeCloseTo(0, 12);
  });

  it('counts five multiplications a section and sample', () => {
    const m = new Meter();
    filter(new Float64Array(10), design(0.1, 5, shape(5, 1, 50), false), m);
    expect(m.get(MUL)).toBe(5 * 3 * 10);
  });

  it('hears of every tone what the law says, and of one at a zero nothing', () => {
    const form = shape(4, 1, 50);
    const sections = design(0.1, 4, form, false);
    for (const f of [0.02, 0.09, 0.13, 0.4]) expect(heard(f, sections)).toBeCloseTo(power(f, 0.1, 4, form, false), 8);
    const zero = Math.atan(Math.tan(0.1 * Math.PI) / (form.selectivity * Math.sqrt(form.zeros[0]))) / Math.PI;
    expect(heard(zero, sections)).toBeLessThan(1e-14);
  });

  it('measures both bounds at both edges, for other settings too', () => {
    for (const over of [{}, { order: 1 }, { order: 6, high: true }, { cutoff: 8000, ripple: 2, loss: 40 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Gain of a tone at the edge (measured)')).toBe(read(v, 'By the law'));
      expect(read(v, 'Loudest tone in the stop band (measured)')).toBe(read(v, 'The loss asked for'));
      expect(parseFloat(read(v, 'Largest miss of a tone'))).toBeLessThan(1e-5);
    }
    expect(parseFloat(read(last({}), 'The stop band begins at'))).toBeLessThan(parseFloat(read(last({}), 'A Chebyshev filter is as far down at')));
  });
});
