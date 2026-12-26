// The digital phase-locked loop against references of its own: the reference cases proved in Lean,
// random tones against a loop run on the host's angles, planted mutations the independent oracle must
// name, the trace's view, and the plate's gains, slips and jitter.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { follow, wrap } from '../../../src/contract/digital-pll.mjs';
import { view } from '../../../src/contract/views/loop-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { gains, kernel, lock, noiseGain } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'digital-pll';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { i: number[]; q: number[]; sample_rate: number; kp: number; ki: number; start: number };
type Case = { id: string; input: Req; expect: { error: number; frequency: number; scale: number; n: number; p: number } };
type Step = { n: number; phase: number; error: number; frequency: number };
type Out = { frequency: number; damping: number; settled: number; steps: Step[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['loop-on-angles'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
/** N samples of a tone `turns` a sample fast, from `begin` turns, each of its own length. */
const tone = (N: number, turns: number, begin: number, length = (_: number) => 1) => ({
  i: Array.from({ length: N }, (_, n) => length(n) * Math.cos(2 * Math.PI * (begin + turns * n))),
  q: Array.from({ length: N }, (_, n) => length(n) * Math.sin(2 * Math.PI * (begin + turns * n))),
});
const EX: Req = { i: [1, 0, -1, 0, 1, 0, -1, 0], q: [0, 1, 0, -1, 0, 1, 0, -1], sample_rate: 8000, kp: 1, ki: 0.5, start: 0 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved error and frequency and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/frequency/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.i.length);
    });
  }

  it('is the loop on the host’s angles for tones, gains and strengths drawn at random', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 12; t++) {
      const kp = 0.05 + 1.5 * rnd();
      await onDisk({ ...tone(150, 0.3 * (rnd() - 0.5), rnd(), () => 0.01 + 1000 * rnd()), sample_rate: 48000, kp, ki: (kp * kp) / 4, start: 4800 * (rnd() - 0.5) });
    }
  });

  it('finds a tone’s frequency with no error left, and holds it through a gap', async () => {
    const out = (await onDisk({ ...tone(200, 0.1, 0.3), sample_rate: 1000, kp: 0.5, ki: 0.1, start: 0 })).output as Out;
    expect(out.frequency).toBeCloseTo(100, 8);
    expect(out.steps.at(-1)!.error).toBeCloseTo(0, 10);
    expect(out.settled).toBeGreaterThan(150);
    const gap = (await onDisk({ ...tone(200, 0.1, 0.3, (n) => (n > 100 && n < 150 ? 0 : 1)), sample_rate: 1000, kp: 0.5, ki: 0.1, start: 0 })).output as Out;
    expect(gap.steps[150].error).toBeCloseTo(0, 8);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ i: [] }, { i: [1] }, { q: 'x' }]) expect(failing(over)).toEqual(['tone-in-pairs']);
    for (const over of [{ kp: 0 }, { kp: 2 }, { ki: 0 }, { ki: 2 }]) expect(failing(over)).toEqual(['gains-that-hold']);
    for (const over of [{ sample_rate: 0 }, { start: 4001 }]) expect(failing(over)).toEqual(['start-within-the-band']);
    expect(ORACLES['loop-on-angles'].caseError({ ...cases[0], input: undefined })).toMatch(/precondition/);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['frequency += ki * error;', 'frequency += 0.0 * error;', 'phases-follow-the-gains'],
      ['phase += frequency + kp * error;', 'phase += frequency + ki * error;', 'phases-follow-the-gains'],
      ['im * o[1] - re * o[0]);', 'im * o[1] + re * o[0]);', 'errors-are-the-angle-left'],
      ['settled + 1 } else { 0 }', 'settled + 1 } else { settled }', 'damping-and-settling'],
      ['kp / (2.0 * ki.sqrt())', 'kp / ki.sqrt()', 'damping-and-settling'],
      ['frequency: frequency * rate,\n        damping', 'frequency: (frequency + 0.1) * rate,\n        damping', 'frequency-is-the-sum-of-errors'],
    ];
    const input = { ...EX, kp: 0.7, ki: 0.3, ...tone(24, 0.07, 0.001) };
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases.find((x) => x.id === 'one-sample')!;
    const but = (over: object) => oracle.caseError({ ...c, expect: { ...c.expect, ...over } });
    expect(but({ n: 1 })).toMatch(/other samples/);
    expect(but({ error: 3 })).toMatch(/error/);
    expect(but({ frequency: 1 })).toMatch(/frequency/);
    expect(oracle.matchesCase(c, { steps: [{ error: 0, frequency: 0 }] })).toMatch(/error 0/);
    const judge = (steps: unknown, property: string) => oracle.judge(c.input, { steps }, [property]).violations[0]?.message;
    const right = { n: 0, phase: 0, error: -0.1875, frequency: 0 };
    expect(judge([right], 'errors-are-the-angle-left')).toBeUndefined();
    expect(judge([], 'errors-are-the-angle-left')).toMatch(/0 steps for 1/);
    expect(judge([{ ...right, error: 'x' }], 'errors-are-the-angle-left')).toMatch(/step 0/);
    expect(judge([{ ...right, phase: 0.1 }], 'phases-follow-the-gains')).toMatch(/phase 0.1/);
    expect(judge([{ ...right, frequency: 0.1 }], 'phases-follow-the-gains')).toMatch(/frequency 0.1/);
    // half a turn may be read either way: from there on the loop may go either way too
    const half = { ...c.input, i: [-1, 1], q: [0, 0] };
    expect(oracle.judge(half, { steps: [{ ...right, error: -0.5 }, { n: 1, phase: 0.3, error: 0, frequency: 9 }] }, ['phases-follow-the-gains']).ok).toBe(true);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['loop-samples'];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ n: 0, phase: 0, error: 0.1, frequency: 5, more: 4 }])).toEqual([{ n: 0, phase: 0, error: 0.1, frequency: 5 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0, phase: 0, error: null, frequency: 0 }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const frames = [{ n: 0, phase: 0, error: 0.25, frequency: 0 }, { n: 1, phase: 0.4, error: -0.1, frequency: 1000 }];
    expect(view.svg(EX, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: error -0.1000 turns, frequency 1000.00 Hz.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('runs the oracle’s loop, and counts its work', () => {
    const { i, q } = tone(300, 0.03, 0.2);
    const m = new Meter();
    const t = lock(Float64Array.from(i), Float64Array.from(q), 0.3, 0.05, m);
    follow({ i, q, sample_rate: 1, kp: 0.3, ki: 0.05, start: 0 }).steps.forEach((s, n) => {
      expect(t.error[n]).toBeCloseTo(s.error, 9);
      expect(Math.abs(wrap(t.phase[n] - s.phase))).toBeLessThan(1e-9);
    });
    expect(m.snapshot()).toEqual({ [MUL]: 1800, Arctangents: 300 });
  });

  it('takes over all the noise of one kick with both gains at 1, and little with small ones', () => {
    // the answer to one kick with both gains 1 is 2, −1 and nothing: 5 in squares
    expect(noiseGain(1, 1)).toBeCloseTo(5, 12);
    const { kp, ki } = gains(0.01, 0.7);
    // the noise bandwidth of the loop of continuous time, ω(ζ + 1/(4ζ)) both sides of zero
    expect(noiseGain(kp, ki) / (0.01 * (0.7 + 1 / 2.8))).toBeCloseTo(1, 1);
  });

  it('measures the jitter of the linear loop for other seeds too', () => {
    for (const seed of [2, 3]) for (const snr of [20, 40]) {
      const v = last({ snr }, seed);
      const law = parseFloat(read(v, 'Phase jitter of the linear loop'));
      expect(Math.abs(parseFloat(read(v, 'Phase jitter (measured)')) - law)).toBeLessThan(0.2 * law + 0.01);
    }
  });

  it('slips turns towards a far tone, and says when it does not lock', () => {
    expect(Number(read(last({ offset: 300, snr: 60 }), 'Whole turns slipped'))).toBeGreaterThan(0);
    const far = last({ offset: 400, natural: 10 });
    expect(read(far, 'Locked after')).toBe('not locked');
    expect(read(far, 'Phase jitter (measured)')).toBe('not locked');
  });
});
