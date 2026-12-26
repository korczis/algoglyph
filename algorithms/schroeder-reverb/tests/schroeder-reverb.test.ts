// Schroeder's reverberator against references of its own: the reference cases proved in Lean, random sounds and
// halls against the closed answer to a click, planted mutations the independent oracle must name, the trace's
// view, and the plate's measured time against the one asked for.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { hall, type ReverbInput, type ReverbStep } from '../../../src/contract/schroeder-reverb.mjs';
import { view } from '../../../src/contract/views/hall-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { kernel, reverb, sixty, toCome } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'schroeder-reverb';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: ReverbInput; expect: { combs: number[]; allpasses: number[]; decay_of: number[]; gain_of: number[]; samples: number[]; nums: number[]; dens: number[] } };
type Out = { steps: ReverbStep[]; gains: number[]; tail: number };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['clicks-in-a-hall'];
const PROPS = ['hall-of-added-echoes', 'combs-die-together', 'allpasses-add-no-energy'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: ReverbInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: ReverbInput = { samples: [16, 0, 0, 0, 0, 0, 0, 0, 0], combs: [2, 3], allpasses: [1], decay: 0.8, gain: 0.5 };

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

  it('agrees with the added echoes on random sounds and halls', async () => {
    const rnd = mulberry32(4);
    const some = (least: number, most: number) => Array.from({ length: least + Math.floor((most - least + 1) * rnd()) }, () => 1 + Math.floor(40 * rnd()));
    for (let t = 0; t < 10; t++) await onDisk({ samples: Array.from({ length: 1 + Math.floor(200 * rnd()) }, () => 2000 * rnd() - 1000), combs: some(1, 8), allpasses: some(0, 4), decay: 0.99 * rnd(), gain: 1.8 * rnd() - 0.9 });
  });

  it('counts the combs that divide the moment, all on one curve', async () => {
    const combs = [2, 3, 4];
    const out = (await onDisk({ samples: [1, ...new Array(24).fill(0)], combs, allpasses: [], decay: 0.9, gain: 0 })).output as Out;
    out.steps.forEach((s, n) => expect(s.value).toBeCloseTo((combs.filter((d) => n % d === 0).length / 3) * 0.9 ** n, 12));
    expect(0.9 ** out.tail).toBeCloseTo(0.001, 12);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof ReverbInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['dry-sound']);
    for (const over of [{ combs: [] }, { combs: 3 }, { combs: [0] }, { combs: [1.5] }, { allpasses: [2049] }, { allpasses: [1, 1, 1, 1, 1] }]) expect(failing(over)).toEqual(['delays-of-the-hall']);
    for (const over of [{ decay: 1 }, { decay: -0.1 }, { gain: 1 }]) expect(failing(over)).toEqual(['decay-and-reverb-gain']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['combs.map(|d| decay ** d)', 'combs.map(|d| decay ** 2)', 'combs-die-together'],
      ['let y = x + gains[i] * rings[i][place];', 'let y = x - gains[i] * rings[i][place];', 'hall-of-added-echoes'],
      ['let ring = sum / count;', 'let ring = sum;', 'hall-of-added-echoes'],
      ['value = end - input.gain * fed;', 'value = end + fed;', 'allpasses-add-no-energy'],
      ['value = end - input.gain * fed;', 'value = end;', 'hall-of-added-echoes'],
      ['tail: tail }', 'tail: 0.0 }', 'combs-die-together'],
    ];
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, replace).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, replace).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), replace).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, decay: 2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, combs: [3] } })).toMatch(/another hall/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the echoes add up/);
    const input = { samples: [4], combs: [1], allpasses: [1], decay: 0.1, gain: 0.5 };
    const right = { steps: [{ n: 0, ring: 4, value: -2 }], gains: [0.1], tail: 3 };
    const judge = (over: object, on = input) => oracle.judge(on, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ n: 0, ring: 'x', value: 0 }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ n: 0, ring: 3, value: -2 }] })).toMatch(/the combs are said to give 3/);
    expect(judge({ steps: [{ n: 0, ring: 4, value: 5 }] })).toMatch(/16 went into the allpass filters and 25 came out/);
    expect(judge({ gains: [] })).toMatch(/the decay gives 0.1/);
    expect(judge({ tail: 2 })).toMatch(/not a thousandth/);
    expect(judge({ gains: [0], tail: 1 }, { ...input, decay: 0 })).toMatch(/without a decay/);
    expect(judge({ gains: [0], tail: 0 }, { ...input, decay: 0 })).toBe('');
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['hall-samples'];
  const frames = [{ n: 0, ring: 4, value: -2 }, { n: 1, ring: 0, value: 3 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], ring: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    expect(view.svg({}, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg({}, frames, 9).match(/<rect/g)).toHaveLength(4);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: the combs give 0.0000, 3.0000 comes out of the hall.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('answers as the oracle adds up', () => {
    const rnd = mulberry32(7);
    const input = { samples: Array.from({ length: 200 }, () => 2 * rnd() - 1), combs: [5, 7, 11], allpasses: [3, 2], decay: 0.97, gain: 0.6 };
    const m = new Meter();
    const got = reverb(input.samples, input.combs, input.allpasses, input.decay, input.gain, m);
    const want = hall(input);
    want.ring.forEach((v, n) => expect(got.ring[n]).toBeCloseTo(v, 12));
    want.value.forEach((v, n) => expect(got.value[n]).toBeCloseTo(v, 12));
    expect(m.get(MUL)).toBe(1400);
  });

  it('reads the time off a fall it knows', () => {
    expect(sixty(toCome(Float64Array.from({ length: 4000 }, (_, n) => 1e-3 ** (n / 1000))))).toBeCloseTo(1000, 6);
  });

  it('rings as long as asked, and the allpass filters fill the hall', () => {
    for (const over of [{}, { time: 0.3 }, { time: 3, size: 0.3 }, { time: 0.3, size: 1.5, gain: 0.8 }] as Params[]) {
      const v = last(over);
      expect(Math.abs(read(v, 'Time to lose 60 dB (measured)') - read(v, 'Asked for'))).toBeLessThan(0.05);
      expect(read(v, 'Echoes in the first tenth of a second')).toBeGreaterThan(10 * read(v, 'The same without the allpass filters'));
    }
    expect(read(last({ gain: 0 }), 'Echoes in the first tenth of a second')).toBe(10);
  });
});
