// The CIC decimator against references of its own: the reference cases proved in Lean, random signals
// against the filter's weights in whole numbers of any size, registers that are too narrow, planted
// mutations the independent oracle must name, the trace's view, and the plate's response.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { weighted, weights } from '../../../src/contract/cic-decimator.mjs';
import { view } from '../../../src/contract/views/kept-values';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { ADDITIONS, decimate, droop, kernel, lineAt, wordLength } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'cic-decimator';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { samples: number[]; down: number; stages: number; delay: number; bits: number };
type Case = { id: string; input: Req; expect: { values: number[] } };
type Step = { m: number; sum: number; value: number };
type Out = { gain: number; needed: number; fits: boolean; wraps: number; steps: Step[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['weights-of-the-moving-sums'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: Req = { samples: Array(16).fill(1), down: 4, stages: 2, delay: 1, bits: 6 };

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

  it('is exact in a register just wide enough and right but for its size in a narrower one, at random', async () => {
    const rnd = mulberry32(12);
    const upTo = (n: number) => 1 + Math.floor(n * rnd());
    let wrapped = 0;
    for (let t = 0; t < 16; t++) {
      const input = { samples: Array.from({ length: 20 + upTo(200) }, () => upTo(255) - 128), down: upTo(9), stages: upTo(4), delay: upTo(2), bits: 40 };
      const { needed } = (await onDisk(input)).output as Out;
      const just = (await onDisk({ ...input, bits: Math.max(9, needed) })).output as Out;
      expect(just.steps.map((s) => s.value)).toEqual(weighted(input).map(Number));
      wrapped += just.wraps;
      await onDisk({ ...input, bits: 9 });
    }
    expect(wrapped).toBeGreaterThan(0);
  });

  it('gives a constant times the gain, and one bit less gives another number', async () => {
    expect(((await onDisk(EX)).output as Out).steps.at(-1)!.value).toBe(16);
    const narrow = (await onDisk({ ...EX, bits: 5 })).output as Out;
    expect(narrow.fits).toBe(false);
    expect(narrow.steps.at(-1)!.value).toBe(-16);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: [0.5] }, { samples: [32] }, { bits: 1 }]) expect(failing(over)).toEqual(['whole-samples-that-fit']);
    for (const over of [{ down: 0 }, { stages: 7 }, { delay: 3 }, { down: 64, stages: 6, delay: 2 }, { samples: [-(2 ** 47)], bits: 48, down: 16, stages: 4 }]) expect(failing(over)).toEqual(['sizes-and-gain']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string, boolean][] = [
      ['value -= before;', 'value -= 0;', 'values-are-the-weighted-sums', false],
      ['(n + 1) % down != 0', 'n % down != 0', 'values-are-the-weighted-sums', false],
      ['line.pad(delay, 0);', 'line.pad(delay + 1, 0);', 'values-are-the-weighted-sums', false],
      ['sum: sum,', 'sum: 0,', 'sums-are-the-samples-added-up', false],
      ['let needed = 1;', 'let needed = 12;', 'gain-and-width', false],
      ['m: steps.len(), sum', 'm: n, sum', 'one-output-a-block', false],
      // the package's own check cannot know how often its registers wrapped: the oracle counts them
      ['value += sums[s];', 'value += sums[s];\n            wraps += 1;', 'wraps-of-the-running-sums', true],
    ];
    for (const [find, replace, property, own] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, find).toBe(own);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, down: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { values: [1] } })).toMatch(/weights/);
    const judge = (steps: unknown) => oracle.judge(c.input, { steps }, ['one-output-a-block']).violations[0]?.message;
    const four = [0, 1, 2, 3].map((m) => ({ m, sum: 0, value: 0 }));
    expect(judge(four)).toBeUndefined();
    expect(judge([])).toMatch(/0 outputs/);
    expect(judge(four.map((s) => ({ ...s, sum: 0.5 })))).toMatch(/step 0/);
    expect(judge(four.map((s) => ({ ...s, m: 1 })))).toMatch(/numbered 1/);
    expect(judge(four.map((s) => ({ ...s, value: 32 })))).toMatch(/does not fit/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['kept-values'];
  it('is one frame an output, and anything else is refused', () => {
    expect(adapter.frames([{ m: 0, sum: 3, value: 2, more: 4 }])).toEqual([{ m: 0, sum: 3, value: 2 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ m: 0, sum: 0.5, value: 0 }])).toThrow(/trace step 0/);
  });

  it('draws the outputs shown, and says each in words', () => {
    const frames = [{ m: 0, sum: 10, value: 10 }, { m: 1, sum: -28, value: 16 }];
    expect(view.svg(EX, frames, 1).match(/data-output/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-output/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Output 2 of 2: the running sum stands at -28, the value is 16.');
    expect(view.caption([], 0, 'step')).toBe('No output made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 outputs in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('runs the oracle’s filter, and counts its additions', () => {
    const rnd = mulberry32(3);
    const samples = Array.from({ length: 300 }, () => Math.floor(256 * rnd()) - 128);
    for (const [down, stages, delay] of [[3, 4, 2], [10, 2, 1]]) {
      const m = new Meter();
      const t = decimate(Float64Array.from(samples), down, stages, delay, wordLength(down, stages, delay, 8), m);
      expect([...t.y]).toEqual(weighted({ samples, down, stages, delay, bits: 48 }).map(Number));
      expect(m.get(ADDITIONS)).toBe(stages * (300 + 300 / down));
    }
  });

  it('knows the response: the weights’ own, one at zero and none at the multiples of the new rate', () => {
    const h = weights(8, 3).map(Number);
    for (const f of [0, 0.01, 0.06, 0.2, 0.49]) {
      let re = 0;
      let im = 0;
      h.forEach((w, j) => { re += w * Math.cos(2 * Math.PI * f * j); im += w * Math.sin(2 * Math.PI * f * j); });
      expect(droop(f, 8, 3, 1)).toBeCloseTo(Math.hypot(re, im) / 512, 12);
    }
    expect(droop(1 / 8, 8, 3, 1)).toBeLessThan(1e-40);
    expect(lineAt(Float64Array.from({ length: 500 }, (_, m) => 3 * Math.cos((2 * Math.PI * 5 * m) / 480)), 5)).toBeCloseTo(3, 12);
  });

  it('measures what the response says wherever the register is wide enough', () => {
    for (const over of [{}, { spare: 2 }, { down: 2, tone: 0.45 }, { down: 32, stages: 6, delay: 2 }, { delay: 2, tone: 0.3 }, { stages: 1 }] as Params[]) {
      const v = last(over);
      expect(Math.abs(parseFloat(read(v, 'Tone in the output (measured)')) - parseFloat(read(v, 'Tone by the response'))), JSON.stringify(over)).toBeLessThan(0.02);
    }
    expect(Number(read(last({}), 'Additions that overflowed').replace(/,/g, ''))).toBeGreaterThan(1000);
  });
});
