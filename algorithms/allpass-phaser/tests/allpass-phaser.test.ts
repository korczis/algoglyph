// The phaser against references of its own: the reference cases proved in Lean, random sounds against the stages
// taken one after another, planted mutations the independent oracle must name, the trace's view, and the notches
// the plate finds by tones against where the phase of the chain puts them.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { chained, type PhaserInput, type PhaserStep } from '../../../src/contract/allpass-phaser.mjs';
import { view } from '../../../src/contract/views/phased-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { chain, findNotch, gainAt, kernel, measured, notch, strength, turn } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'allpass-phaser';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: PhaserInput; expect: { nums: number[]; dens: number[]; samples: number[] } & Record<string, unknown> };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['stage-after-stage'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: PhaserInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: PhaserInput = { samples: [8, 0, 0, 4, 0, 0], stages: 2, low: 0, high: 0.5, period: 4, mix: 0.5 };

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

  it('agrees with stage after stage on random sounds, gains and sweeps', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 12; t++) {
      const low = 1.8 * rnd() - 0.9;
      await onDisk({ samples: Array.from({ length: 1 + Math.floor(300 * rnd()) }, () => 2000 * rnd() - 1000), stages: 1 + Math.floor(12 * rnd()), low, high: low + (0.9 - low) * rnd(), period: 2 + Math.floor(200 * rnd()), mix: 2 * rnd() - 1 });
    }
  });

  it('keeps all energy while the gain stands still, as Lean proves', async () => {
    const samples = [1, -2, 3, 0, 0, 5];
    const { steps, kept } = (await onDisk({ samples, stages: 5, low: 0.6, high: 0.6, period: 2, mix: 1 })).output as { steps: PhaserStep[]; kept: number[] };
    const energy = (v: number[]) => v.reduce((s, u) => s + u * u, 0);
    expect(energy(steps.map((s) => s.chain)) + (1 - 0.36) * energy(kept)).toBeCloseTo(energy(samples), 10);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof PhaserInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['sound-to-phase']);
    for (const over of [{ stages: 0 }, { stages: 1.5 }, { stages: 13 }, { mix: 2 }]) expect(failing(over)).toEqual(['stages-and-mix-of-the-chain']);
    for (const over of [{ low: -1 }, { low: 0.6 }, { high: 1 }, { period: 1 }, { period: 2.5 }]) expect(failing(over)).toEqual(['gain-that-sweeps']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['v = old - gain * now;', 'v = old;', 'sound-plus-turned-copy'],
      ['let now = v + gain * old;', 'let now = v - gain * old;', 'sound-plus-turned-copy'],
      ['x + input.mix * v }', 'x }', 'sound-plus-turned-copy'],
      ['{ input.period - p }', '{ p }', 'gain-on-the-triangle'],
      ['kept: kept }', 'kept: [] }', 'kept-in-every-stage'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, mix: 2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, stages: 3 } })).toMatch(/another phaser/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/stage after stage gives/);
    const right = { steps: [{ n: 0, gain: 0.5, chain: -2, value: 2 }], kept: [4] };
    const judge = (over: object) => oracle.judge({ samples: [4], stages: 1, low: 0.5, high: 0.5, period: 2, mix: 1 }, { ...right, ...over }, ['sound-plus-turned-copy', 'gain-on-the-triangle', 'kept-in-every-stage']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ ...right.steps[0], chain: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], value: 1 }] })).toMatch(/the sound and the chain make 2/);
    expect(judge({ steps: [{ ...right.steps[0], chain: 5 }] })).toMatch(/said to leave the chain/);
    expect(judge({ steps: [{ ...right.steps[0], gain: 0 }] })).toMatch(/the triangle has 0.5/);
    expect(judge({ kept: [3] })).toMatch(/kept is 3/);
    expect(judge({ kept: ['4'] })).toMatch(/kept is 4/); // a text is no number
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['phased-samples'];
  const frames = [{ n: 0, gain: 0, chain: 0, value: 4 }, { n: 1, gain: 0.25, chain: 2, value: -3 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], value: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const input = { samples: [4, 0] };
    expect(view.svg(input, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<rect/g)).toHaveLength(4);
    expect(view.svg(input, frames, 2)).toMatch(/points="160.00,176.00 480.00,144.00"/);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: at a gain of 0.250 the chain gives 2.0000; -3.0000 goes out.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const said = (v: ReturnType<typeof last>, label: string) => String(v.stats.find((s) => s.label === label)?.value ?? '');
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(said(v, label));

  it('chains as the oracle does, one whole stage after another', () => {
    const rnd = mulberry32(7);
    const input = { samples: Array.from({ length: 200 }, () => 2 * rnd() - 1), stages: 5, low: -0.6, high: 0.7, period: 31, mix: 1 };
    const m = new Meter();
    const y = chain(input.samples, 5, (n) => gainAt(n, -0.6, 0.7, 31), m);
    chained(input).chain.forEach((v, n) => expect(y[n]).toBeCloseTo(v, 12));
    expect(m.get(MUL)).toBe(2000);
  });

  it('turns a tone by up to half a turn a stage, and cancels it where the chain has made half a turn', () => {
    expect(turn(0, 0.5)).toBe(0);
    expect(turn(0.5, 0.5)).toBeCloseTo(Math.PI, 12);
    expect(turn(0.2, 0)).toBeCloseTo(0.4 * Math.PI, 12);
    expect(turn(notch(1, 4, 0.3, 1), 0.3)).toBeCloseTo((3 * Math.PI) / 4, 12);
    for (const k of [0, 1]) expect(strength(notch(k, 4, 0.3, 1), 4, 0.3, 1)).toBeCloseTo(0, 12);
    expect(measured(0.13, 4, 0.3, 0.8)).toBeCloseTo(strength(0.13, 4, 0.3, 0.8), 4);
    expect(findNotch(6, -0.4, 1).left).toBeLessThan(1e-3);
  });

  it('finds the notches by tones where the phase puts them', () => {
    for (const over of [{}, { mix: -1 }, { stages: 3 }, { stages: 12, low: -0.8 }, { stages: 2, low: -0.8, high: -0.8 }, { low: 0.5, high: 0 }] as Params[]) {
      const v = last(over);
      expect(Math.abs(read(v, 'Lowest notch at the start (measured)') - read(v, 'By the phase, at the start'))).toBeLessThan(3e-4);
      expect(Math.abs(read(v, 'Lowest notch in the middle (measured)') - read(v, 'By the phase, in the middle'))).toBeLessThan(3e-4);
      expect(read(v, 'What is left there')).toBeLessThan(0.01);
    }
    expect([read(last({ stages: 12 }), 'Notches'), read(last({ mix: -1 }), 'Notches')]).toEqual([6, 3]);
    expect(said(last({ mix: 0 }), 'What is left there')).toBe('all of it');
  });
});
