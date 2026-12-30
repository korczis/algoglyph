// The compressor against references of its own: the reference cases proved in Lean, random sounds against a
// sum over the past, planted mutations the independent oracle must name, the trace's view, and the plate's
// settled level and attack time measured against what was set.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { askedOf, levelOf, reductions, type CompressorInput } from '../../../src/contract/dynamic-range-compressor.mjs';
import { view } from '../../../src/contract/views/reduction-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { compress, kernel, share } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'dynamic-range-compressor';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: CompressorInput; expect: { threshold: number; ratio_of: number[]; attack_of: number[]; release_of: number[]; levels: number[]; nums: number[]; dens: number[] } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['sum-over-the-past'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: CompressorInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: CompressorInput = { samples: [0.1, 1, -1, 1, 0.1, -0.1], threshold: -20, ratio: 4, attack: 0.5, release: 0.75 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved reductions and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/reductions/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with a sum over the past on random sounds', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 12; t++) {
      await onDisk({ samples: Array.from({ length: 1 + Math.floor(200 * rnd()) }, () => (2 * rnd() - 1) * 10 ** (4 * rnd() - 3)), threshold: 60 * rnd() - 50, ratio: 1 + 20 * rnd() ** 2, attack: 0.999 * rnd(), release: 0.999 * rnd() });
    }
  });

  it('turns nothing down below the threshold and never turns the order of two levels round', async () => {
    const out = (await onDisk({ samples: Array.from({ length: 60 }, (_, i) => 10 ** ((i - 40) / 20)), threshold: -15, ratio: 8, attack: 0, release: 0 })).output as { steps: { asked: number; value: number }[] };
    out.steps.forEach((s, i) => {
      if (i - 40 < -15) expect(s.asked).toBe(0);
      if (i) expect(s.value).toBeGreaterThan(out.steps[i - 1].value);
    });
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof CompressorInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [1001] }]) expect(failing(over)).toEqual(['samples-of-a-sound']);
    for (const over of [{ threshold: -81 }, { ratio: 0.5 }, { attack: 1 }, { release: -0.1 }]) expect(failing(over)).toEqual(['curve-and-shares']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['if held < asked { input.attack } else { input.release }', 'if held < asked { input.release } else { input.attack }', 'reduction-from-the-past'],
      ['gain_of(-held)', 'gain_of(held)', 'gain-of-the-reduction'],
      // the exponential's series and the logarithm's with a wrong divisor
      ['sum * r / (14 - m)', 'sum * r / (15 - m)', 'gain-of-the-reduction'],
      ['1.0 / (23 - 2 * k)', '1.0 / (24 - 2 * k)', 'reduction-from-the-past'],
      ['(1.0 - 1.0 / input.ratio)', '(1.0 / input.ratio)', 'reduction-from-the-past'],
      ['20.0 * ln(size)', '10.0 * ln(size)', 'reduction-from-the-past'],
      ['if level <= input.threshold { 0.0 } else { (level', 'if false { 0.0 } else { (level', 'reduction-from-the-past'],
    ];
    for (const [find, replace, property] of planted) {
      const input = { ...EX, samples: [0.01, ...EX.samples] };
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, ratio: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, ratio_of: [3, 1] } })).toMatch(/another curve/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the past gives/);
    const input = { samples: [1], threshold: -20, ratio: 4, attack: 0.5, release: 0.5 };
    const right = { n: 0, level: 0, asked: 15, held: 7.5, value: 10 ** (-7.5 / 20) };
    const judge = (steps: unknown, property = 'reduction-from-the-past') => oracle.judge(input, { steps }, [property]).violations[0]?.message;
    expect(judge([right])).toBeUndefined();
    expect(judge([right], 'gain-of-the-reduction')).toBeUndefined();
    expect(judge([])).toMatch(/0 steps/);
    expect(judge([{ ...right, held: 'x' }])).toMatch(/step 0/);
    expect(judge([{ ...right, asked: 14 }])).toMatch(/asks for 14/);
    expect(judge([{ ...right, held: 8 }])).toMatch(/the past adds up/);
    expect(judge([{ ...right, value: 1 }], 'gain-of-the-reduction')).toMatch(/turned down by/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['reduction-samples'];
  const frames = [{ n: 0, level: 0, asked: 15, held: 7.5, value: 0.42 }, { n: 1, level: -20, asked: 0, held: 3.75, value: 0.06 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], held: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    expect(view.svg(null, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(null, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Sample 1 of 2: a level of 0.00 dB asks for 15.00 dB less, 7.50 dB are in force.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('has the reductions of the oracle on a random sound', () => {
    const rnd = mulberry32(3);
    const input = { samples: Array.from({ length: 300 }, () => 2 * rnd() - 1), threshold: -18, ratio: 5, attack: 0.6, release: 0.97 };
    const m = new Meter();
    const { y, held } = compress(Float64Array.from(input.samples), input, m);
    reductions(input).held.forEach((h, n) => expect(held[n]).toBeCloseTo(h, 8));
    input.samples.forEach((x, n) => expect(y[n]).toBeCloseTo(x * 10 ** (-held[n] / 20), 12));
    expect(m.get(MUL)).toBe(1200);
    expect(askedOf(levelOf(0), input)).toBe(0);
    expect(share(10) ** 80).toBeCloseTo(Math.exp(-1), 12);
  });

  it('settles on the curve and keeps its attack time, for every setting tried', () => {
    for (const over of [{}, { attack: 50 }, { attack: 2, ratio: 20 }, { threshold: -10, release: 300 }] as Params[]) {
      const v = last(over, 4);
      expect(Math.abs(parseFloat(read(v, 'Loud level going out (measured)')) - parseFloat(read(v, 'By the curve')))).toBeLessThan(0.02);
      expect(Math.abs(parseFloat(read(v, '63 % of the way after (measured)')) - Number({ ...base, ...over }.attack))).toBeLessThan(0.2);
    }
  });

  it('has nothing to turn down at the threshold or with a ratio of one', () => {
    for (const over of [{ loud: -20 }, { ratio: 1 }] as Params[]) expect(read(last(over), '63 % of the way after (measured)')).toBe('nothing to turn down');
  });
});
