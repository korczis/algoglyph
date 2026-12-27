// The flanger against references of its own: the reference cases proved in Lean, random sounds against the rounds
// added up, planted mutations the independent oracle must name, the trace's view, and the plate's tone against
// the strength and the pitch its moving delay gives.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { copied, type FlangerInput, type FlangerStep } from '../../../src/contract/flanger-chorus.mjs';
import { view } from '../../../src/contract/views/flanged-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { dip, flange, kernel, lateAt, pitch, strength } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'flanger-chorus';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: FlangerInput; expect: { nums: number[]; dens: number[]; samples: number[] } & Record<string, unknown> };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['rounds-of-the-moving-delay'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: FlangerInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: FlangerInput = { samples: [16, 0, 0, 0, 8, 0], delay: 1.25, sweep: 1, period: 4, mix: 0.5, feedback: 0.5 };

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

  it('agrees with the added rounds on random sounds, delays and gains', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 12; t++) await onDisk({ samples: Array.from({ length: 1 + Math.floor(300 * rnd()) }, () => 2000 * rnd() - 1000), delay: 1 + 20 * rnd(), sweep: 30 * rnd(), period: 2 + Math.floor(200 * rnd()), mix: 2 * rnd() - 1, feedback: 1.8 * rnd() - 0.9 });
  });

  it('stays within the bound Lean proves, however fast the delay moves', async () => {
    const rnd = mulberry32(9);
    const input = { samples: Array.from({ length: 600 }, () => (rnd() < 0.5 ? -1 : 1)), delay: 1, sweep: 9, period: 3, mix: 1, feedback: 0.9 };
    const { steps } = (await onDisk(input)).output as { steps: FlangerStep[] };
    expect(Math.max(...steps.map((s) => Math.abs(s.value)))).toBeLessThanOrEqual(1 + 1 / (1 - 0.9) + 1e-9);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof FlangerInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['sound-to-flange']);
    for (const over of [{ delay: 0.5 }, { sweep: -1 }, { period: 1 }, { period: 2.5 }]) expect(failing(over)).toEqual(['delay-that-sweeps']);
    for (const over of [{ mix: 1.5 }, { feedback: 1 }]) expect(failing(over)).toEqual(['mix-and-feedback-of-the-copy']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['(1.0 - part) * near + part * far', 'near', 'sound-plus-moving-copy'],
      ['x + input.feedback * copy;', 'x - input.feedback * copy;', 'sound-plus-moving-copy'],
      ['x + input.mix * copy', 'x', 'sound-plus-moving-copy'],
      ['fed: fed, value', 'fed: x, value', 'sound-plus-moving-copy'],
      ['{ period - p }', '{ p }', 'delay-on-the-triangle'],
      ['longest: longest }', 'longest: 0.0 }', 'delay-on-the-triangle'],
    ];
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('hears every round of a delay between two samples, to the last sample', () => {
    // the nearer neighbour lies one sample back though the delay is one and a half: six rounds reach sample 6
    const v = copied({ samples: [1, 0, 0, 0, 0, 0, 0], delay: 1.5, sweep: 0, period: 4, mix: 1, feedback: 0.5 } as FlangerInput);
    expect(v.map((x: number) => x * 2048)).toEqual([0, 1024, 1280, 576, 464, 260, 181]);
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, feedback: 2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, period: 3 } })).toMatch(/another flanger/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the rounds add up/);
    const right = { steps: [{ n: 0, late: 1, copy: 0, fed: 4, value: 4 }], longest: 1 };
    const judge = (over: object) => oracle.judge({ ...EX, delay: 1, samples: [4] }, { ...right, ...over }, ['sound-plus-moving-copy', 'delay-on-the-triangle']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ ...right.steps[0], copy: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], value: 1 }] })).toMatch(/the sound and its copy make 4/);
    expect(judge({ steps: [{ ...right.steps[0], fed: 5 }] })).toMatch(/is fed in, the rounds give/);
    expect(judge({ steps: [{ ...right.steps[0], late: 2 }] })).toMatch(/the triangle has 1/);
    expect(judge({ longest: 3 })).toMatch(/longest is 3/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['flanged-samples'];
  const frames = [{ n: 0, late: 1, copy: 0, fed: 4, value: 4 }, { n: 1, late: 1.5, copy: 2, fed: 1, value: -3 }];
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
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: the line is read 1.500 samples back and gives 2.0000; 1.0000 is fed in, -3.0000 goes out.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const said = (v: ReturnType<typeof last>, label: string) => String(v.stats.find((s) => s.label === label)?.value ?? '');
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(said(v, label));

  it('flanges as the oracle adds up', () => {
    const rnd = mulberry32(7);
    const input = { samples: Array.from({ length: 200 }, () => 2 * rnd() - 1), delay: 2.5, sweep: 7, period: 31, mix: 0.6, feedback: -0.7 };
    const m = new Meter();
    const { copy, y } = flange(input.samples, { ...input, back: input.feedback }, m);
    copied(input).forEach((v, n) => {
      expect(copy[n]).toBeCloseTo(v, 12);
      expect(y[n]).toBeCloseTo(input.samples[n] + 0.6 * v, 12);
    });
    expect(m.get(MUL)).toBe(800);
  });

  it('knows the triangle, the dips and the pitch', () => {
    const s = { delay: 2, sweep: 6, period: 8, mix: 1, back: 0 };
    expect([0, 2, 4, 6, 8].map((n) => lateAt(n, s))).toEqual([2, 5, 8, 5, 2]);
    expect([dip(1, 0), dip(-1, 0), dip(0, 0.5), dip(-1, 0.9)]).toEqual([0.5, 1, null, 0.5]);
    expect(strength(0.1, 5, 1, 0)).toBeCloseTo(0, 12);
    expect(strength(0.1, 10, 0.7, 0.7)).toBeCloseTo(1 / 0.3, 12);
    expect(pitch(0.03, { ...s, sweep: 20, period: 4000 })).toBeCloseTo(0.99, 4);
  });

  it('makes the tone as strong as the delay of the moment says, and the copy as low as its slope', () => {
    for (const over of [{}, { mix: -1 }, { mix: 0.4, delay: 30, sweep: 40 }, { sweep: 0 }, { tone: 0.02, delay: 60, sweep: 60, period: 12000 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Largest miss of a moment')).toBeLessThan(0.02);
      expect(Math.abs(read(v, 'Pitch of the copy while the delay grows (measured)') - read(v, 'By the slope of the delay'))).toBeLessThan(0.05);
    }
    expect(read(last({}), 'The tone is weakest at a delay of')).toBeCloseTo(12.5, 1);
    expect(parseFloat(said(last({ feedback: 0.7, mix: 0.7, sweep: 30 }), 'Weakest and strongest').split('and')[1])).toBeGreaterThan(3);
    expect(said(last({ mix: 0 }), 'The lowest notch sweeps between')).toBe('no notch');
  });
});
