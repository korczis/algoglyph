// AM envelope detection against references of its own: the reference cases proved in Lean, random
// samples against a weighted sum, planted mutations the independent oracle must name, the trace's
// view, and the plate's distortion and noise against closed forms and a numerical integral.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { carrierAt, envelopeOf } from '../../../src/contract/am-envelope-detector.mjs';
import { view } from '../../../src/contract/views/envelope-samples';
import { mulberry32, noise } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { envelope, foldedDistortion, kernel, receive, split, station } from '../plate/signal';
import { testClient } from '../../../test/support/lab';
import { ints } from '../../../test/support/package';

const ID = 'am-envelope-detector';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { i: number[]; q: number[]; average: number };
type Case = { id: string; input: Req; expect: { envelope: number[]; carrier_num: number; carrier_den: number } };
type Step = { n: number; envelope: number; carrier: number; audio: number };
type Out = { carrier: number; peak: number; valley: number; depth: number; steps: Step[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['lengths-and-weights'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: Req = { i: [4, 6, 8, 6, 4, 2, 0, 2, 4], q: [3, 8, 15, 8, 3, 0, 1, 0, 3], average: 4 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved envelopes and carrier and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/carrier/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.i.length);
    });
  }

  it('is the oracle’s lengths and weighted sum on samples drawn at random, silence among them', async () => {
    const pick = ints(12 * 401, 20001, 5);
    for (let t = 0; t < 12; t++) {
      const row = pick.slice(401 * t, 401 * (t + 1)).map((v) => (v - 10000) / 7);
      const quiet = t % 3 ? 0 : 20;
      const input = { i: row.slice(0, 200).map((v, n) => (n < quiet ? 0 : v)), q: row.slice(200, 400).map((v, n) => (n < quiet ? 0 : v)), average: [1, 2, 7, 4096][t % 4] };
      await onDisk(input);
    }
  });

  it('gives a turned and a stronger station the same sound', async () => {
    const base = (await onDisk(EX)).output as Out;
    const turned = { i: EX.i.map((v, n) => 0.6 * v - 0.8 * EX.q[n]), q: EX.i.map((v, n) => 0.8 * v + 0.6 * EX.q[n]), average: 4 };
    const strong = { i: EX.i.map((v) => 1000 * v), q: EX.q.map((v) => 1000 * v), average: 4 };
    for (const input of [turned, strong]) {
      ((await onDisk(input)).output as Out).steps.forEach((s, n) => expect(s.audio).toBeCloseTo(base.steps[n].audio, 12));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ i: [] }, { i: [1] }, { q: [1e7] }, { q: 'x' }, { i: Array(513).fill(1), q: Array(513).fill(1) }]) expect(failing(over)).toEqual(['iq-in-pairs']);
    for (const average of [0, 1.5, 4097]) expect(failing({ average })).toEqual(['average-in-samples']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['(re * re + im * im).sqrt()', 're.abs()', 'envelopes-are-lengths'],
      ['(envelope - carrier) / input.average;', '(envelope - carrier) / (input.average + 1);', 'carriers-are-the-running-average'],
      ['(envelope - carrier) / carrier }', '(envelope - carrier) }', 'audio-is-in-carriers'],
      ['(peak - valley) / (peak + valley)', '(peak - valley) / peak', 'depth-from-peak-and-valley'],
      ['valley = min(valley, envelope);', 'valley = envelope;', 'depth-from-peak-and-valley'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, average: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, envelope: [6] } })).toMatch(/envelope/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, carrier_num: 4 } })).toMatch(/carrier/);
    expect(oracle.matchesCase(c, { carrier: 5, steps: [{ envelope: 4 }] })).toMatch(/envelope/);
    const judge = (steps: unknown, property: string, carrier = 5) => oracle.judge(c.input, { steps, carrier }, [property]).violations[0]?.message;
    const right = { n: 0, envelope: 5, carrier: 5, audio: 0 };
    expect(judge([], 'envelopes-are-lengths')).toMatch(/0 steps for 1/);
    expect(judge([{ ...right, envelope: 'x' }], 'envelopes-are-lengths')).toMatch(/step 0/);
    expect(judge([right], 'carriers-are-the-running-average', 6)).toMatch(/carrier answered is 6/);
    expect(judge([{ ...right, carrier: 0, audio: 1 }], 'audio-is-in-carriers')).toMatch(/audio 1/);
    expect(oracle.judge(c.input, { peak: 6, valley: 5 }, ['depth-from-peak-and-valley']).violations[0].message).toMatch(/peak 6/);
  });

  it('weighs every envelope since the first one above zero', () => {
    expect(envelopeOf({ i: [3, -5], q: [-4, 12], average: 2 })).toEqual([5, 13]);
    expect(carrierAt([0, 0], 4, 1)).toBe(0);
    expect(carrierAt([0, 8], 4, 0)).toBe(0);
    expect(carrierAt([0, 8, 16], 4, 2)).toBe(10);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['envelope-samples'];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ n: 0, envelope: 1, carrier: 2, audio: -0.5, more: 4 }])).toEqual([{ n: 0, envelope: 1, carrier: 2, audio: -0.5 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0, envelope: null, carrier: 0, audio: 0 }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const frames = [{ n: 0, envelope: 5, carrier: 5, audio: 0 }, { n: 1, envelope: 10, carrier: 7.5, audio: 1 / 3 }];
    expect(view.svg(EX, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.svg(null, [{ n: 0, envelope: 0, carrier: 0, audio: 0 }], 1)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: envelope 10.000, carrier 7.500, audio 0.333.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const rnd = mulberry32(3);
  const hiss = { re: noise(4096, rnd), im: noise(4096, rnd) };

  it('the closed form of the folded envelope is the integral summed finely, and nothing below a depth of 1', () => {
    expect(foldedDistortion(1)).toBe(0);
    for (const m of [1.01, 1.2, 1.5, 3]) {
      const L = 200000;
      let mean = 0; let square = 0; let along = 0;
      for (let k = 0; k < L; k++) {
        const c = Math.cos((2 * Math.PI * (k + 0.5)) / L); const e = Math.abs(1 + m * c);
        mean += e / L; square += (e * e) / L; along += (2 * e * c) / L;
      }
      expect(foldedDistortion(m)).toBeCloseTo(Math.sqrt((square - mean * mean) / (along * along / 2) - 1), 5);
      const { tone, rest } = split(envelope(station(m, 130, 1, Infinity, hiss)));
      expect(Math.sqrt(rest / tone)).toBeCloseTo(foldedDistortion(m), 3);
    }
  });

  it('a strong carrier leaves the message where the law puts it, and a weak one below it', () => {
    const above = (depth: number, cnr: number) => { const p = split(envelope(station(depth, 40, 0.3, cnr, hiss))); return 10 * Math.log10(p.tone / p.rest) - cnr - 20 * Math.log10(depth); };
    for (const depth of [0.3, 0.8]) for (const cnr of [30, 50]) expect(Math.abs(above(depth, cnr))).toBeLessThan(0.4);
    expect(above(0.8, 0)).toBeLessThan(-1);
  });

  it('counts its work, waits for a carrier, and takes the settled carrier out', () => {
    const m = new Meter();
    const env = envelope({ re: Float64Array.of(0, 3, 6), im: Float64Array.of(0, 4, 8) }, m);
    const { carrier, audio } = receive(env, 2, m);
    expect([...env]).toEqual([0, 5, 10]);
    expect([...carrier]).toEqual([0, 5, 7.5]);
    expect([...audio]).toEqual([0, 0, 1 / 3]);
    expect(m.snapshot()).toEqual({ [MUL]: 6, 'Square roots': 3, Divisions: 6 });
  });

  it('runs at every end of its controls with numbers in every readout', () => {
    const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
    for (const d of kernel.params ?? []) {
      if (d.kind !== 'range') continue;
      for (const v of [d.min, d.max]) {
        const last = recordAll(kernel.run({ ...base, [d.key]: v }, 1, new Meter())).at(-1)!;
        for (const s of last.stats) expect(s.value, `${d.key}=${v}: ${s.label}`).not.toMatch(/NaN|Infinity/);
      }
    }
  });
});
