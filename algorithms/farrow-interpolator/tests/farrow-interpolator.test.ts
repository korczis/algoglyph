// The moving delay against references of its own: the reference cases proved in Lean, random delays, planted
// mutations the independent oracle must name, the trace's view, and the plate's tone read between its samples.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { around, readAt, weights, type FarrowInput, type FarrowStep } from '../../../src/contract/farrow-interpolator.mjs';
import { view } from '../../../src/contract/views/moving-delay-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { kernel, lostHalfWay, readCubic, readLine, vibrato } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'farrow-interpolator';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: FarrowInput; expect: { delays_of: number[]; over: number; values: number[]; value_dens: number[] } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['weights-for-every-delay'];
const PROPS = ['delay-cut-in-two', 'cubic-through-four-samples', 'read-with-the-weights-of-the-delay'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: FarrowInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const values = (e: { output?: unknown }) => (e.output as { steps: FarrowStep[] }).steps.map((s) => s.value);
const EX: FarrowInput = { samples: [2, 0, 5, 8, 1, -3], delays: [1, 1.25, 1.5, 2.75, 1.5, 3.25] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('reads under random delays, and one delay changes one value', async () => {
    const rnd = mulberry32(5);
    for (const wide of [1, 6, 60]) {
      const samples = Array.from({ length: 120 }, () => 2e6 * rnd() - 1e6);
      const delays = samples.map(() => 1 + wide * rnd());
      const before = values(await onDisk({ samples, delays }));
      const after = values(await onDisk({ samples, delays: delays.map((d, n) => (n === 70 ? d + 0.5 : d)) }));
      expect(before.flatMap((v, n) => (v === after[n] ? [] : [n]))).toEqual([70]);
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof FarrowInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [2e6, 0, 0, 0, 0, 0] }, { samples: [0, 0, 0, 0, 0, 'x'] }]) expect(failing(over)).toEqual(['signal-to-delay']);
    expect(failing({ samples: [] })).toEqual(['signal-to-delay', 'delay-for-every-sample']);
    for (const over of [{ delays: [1] }, { delays: 'x' }, { delays: [1, 1, 1, 1, 1, 0.5] }, { delays: [1, 1, 1, 1, 1, 2049] }]) expect(failing(over)).toEqual(['delay-for-every-sample']);
  });

  it('the script itself refuses no samples, a missing delay and one out of reach', async () => {
    for (const [over, why] of [[{ samples: [], delays: [] }, /no samples/], [{ delays: [1] }, /delay of its own/], [{ delays: [0, 1, 1, 1, 1, 1] }, /between 1 and 2048/]] as const) {
      // past the preconditions, which would refuse these inputs first
      const said = await lab.ask({ op: 'eval', script: `${text('algorithm.rhai')}\nrun(parse_json(\`${JSON.stringify({ ...EX, ...over })}\`))` });
      expect(said.ok).toBe(false);
      expect(JSON.stringify(said)).toMatch(why);
    }
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let part = delay - whole;', 'let part = 0.0;', 'delay-cut-in-two'],
      ['let at = n - whole;', 'let at = n - whole + 1;', 'delay-cut-in-two'],
      ['let before = sample_at(input.samples, at - 2);', 'let before = far;', 'cubic-through-four-samples'],
      ['let c3 = (before - after) / 6.0 + (near - far) / 2.0;', 'let c3 = (before - after) / 6.0;', 'cubic-through-four-samples'],
      ['let value = ((c3 * part + c2) * part + c1) * part + c0;', 'let value = (c2 * part + c1) * part + c0;', 'read-with-the-weights-of-the-delay'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, samples: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, over: 3 } })).toMatch(/other delays/);
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/the weights give/);
    expect(weights(0.5)).toEqual([-0.0625, 0.5625, 0.5625, -0.0625]);
    const input = { samples: [16, 32], delays: [1, 1.5] };
    expect(around(input, 1)).toEqual({ from: 0, part: 0.5, four: [32, 16, 0, 0] });
    expect(readAt(input, 1)).toBe(7);
    const right = [{ n: 0, from: -1, part: 0, c0: 0, c1: -16 / 3, c2: 8, c3: -16 / 6, value: 0 }, { n: 1, from: 0, part: 0.5, c0: 16, c1: -56 / 3, c2: 0, c3: 8 / 3, value: 7 }];
    const judge = (over: object) => oracle.judge(input, { steps: [right[0], { ...right[1], ...over }] }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(oracle.judge(input, {}, PROPS).violations[0].message).toMatch(/undefined steps for 2/);
    expect(judge({ part: 'x' })).toMatch(/step 1/);
    expect(judge({ n: 0 })).toMatch(/says it is sample 0/);
    expect(judge({ part: 0.25 })).toMatch(/reads 0.25 past sample 0, a delay of 1.5 leads 0.5 past 0/);
    expect(judge({ c1: 0 })).toMatch(/the cubic is .* the sample there is 32/);
    expect(judge({ value: 8 })).toMatch(/is 8, the weights of its delay give 7/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['moving-delay-samples'];
  const frames = [{ n: 0, from: -1, part: 0, c0: 0, c1: -4, c2: 8, c3: -2, value: 0 }, { n: 1, from: 0, part: 0.5, c0: 16, c1: -18, c2: 0, c3: 2, value: 7 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], value: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the cubic of the sample shown and what came out so far, and says each sample in words', () => {
    const svg = view.svg({ samples: [16, 32] }, frames, 1);
    expect(svg.match(/data-out/g)).toHaveLength(1);
    expect(svg.match(/<polyline/g)).toHaveLength(1);
    expect(view.svg({}, frames, 9).match(/data-out/g)).toHaveLength(2);
    expect(view.svg({ samples: ['<b>', 1] }, frames, 0)).not.toMatch(/<b>|<polyline|NaN/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: a delay of 1.5000 reads the cubic at 0.5000, which gives 7.0000.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('reads as the oracle does', () => {
    const m = new Meter();
    const rnd = mulberry32(3);
    const samples = Array.from({ length: 50 }, () => rnd() - 0.5);
    const delays = samples.map(() => 1 + 9 * rnd());
    for (let n = 15; n < 50; n++) {
      const { from, part } = around({ samples, delays }, n);
      expect(readCubic(samples, from, part, m)).toBeCloseTo(readAt({ samples, delays }, n), 12);
    }
    expect(m.get(MUL)).toBe(35 * 9);
    expect(readLine([4, 8], 1, 0.25)).toBe(7);
  });

  it('misses a tone by no more than half-way loses, and by less than a straight line', () => {
    for (const over of [{}, { pitch: 0.02 }, { pitch: 0.3 }, { pitch: 0.4, depth: 40, swings: 6 }, { depth: 1, swings: 1 }] as Params[]) {
      const v = last(over);
      const can = read(v, 'Largest it can be, half-way');
      expect(read(v, 'Largest miss of the cubic')).toBeLessThanOrEqual(can + 0.001);
      expect(read(v, 'Largest miss of the cubic')).toBeLessThan(read(v, 'Largest miss of a straight line'));
      expect(can).toBeCloseTo(100 * lostHalfWay(Number(over.pitch ?? base.pitch), true), 2);
      expect(read(v, 'Multiplications a sample')).toBe(9);
    }
    // sixteen times less for half the pitch: the miss goes with the fourth power
    expect(lostHalfWay(0.02, true) / lostHalfWay(0.01, true)).toBeCloseTo(16, 1);
  });

  it('bends the pitch as steeply as the delay swings', () => {
    const { delay } = vibrato(480, 0.1, 8, 2);
    expect(Math.min(...delay)).toBe(1);
    expect(Math.max(...delay)).toBeCloseTo(9, 9);
    expect(read(last({}), 'Pitch bent by up to')).toBeCloseTo((100 * 8 * 2 * Math.PI) / 480, 1);
  });

  it('refuses a small fault that a wide tolerance would let through', async () => {
    const input = { samples: [1, 2, 3, 4], delays: [1, 1, 1, 1] };
    const plant = 'out.steps[2].part = -1e-10;';
    const source = text('algorithm.rhai').replace('fn run(input) {', `fn run(input) { let out = honest(input); ${plant} out }\n\nfn honest(input) {`);
    const got = await judged(source, input);
    expect(got.verdict?.violations.map((v) => v.property)).toEqual(['delay-cut-in-two']);
    expect(got.ownCheck).toBe(false);
  });
});
