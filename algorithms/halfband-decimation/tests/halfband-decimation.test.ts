// The half-band decimator against references of its own: the reference cases proved in Lean, random
// filters against the whole convolution with its zeros, the two gains that add up to one, planted
// mutations the independent oracle must name, the trace's view, and the plate's gains.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { halved } from '../../../src/contract/halfband-decimation.mjs';
import { view } from '../../../src/contract/views/halved-outputs';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { design, gainAt, halve, kernel } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'halfband-decimation';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { samples: number[]; side: number[] };
type Case = { id: string; input: Req; expect: { values: number[]; scale: number; mid: number; nums: number[] } };
type Step = { m: number; centre: number; pairs: number; value: number };
type Out = { passes: number; stops: number; multiplications: number; whole: number; steps: Step[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['filter-with-its-zeros'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: Req) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: Req = { samples: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5], side: [0.28125, -0.03125] };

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

  it('is the whole convolution for signals and sides drawn at random', async () => {
    const rnd = mulberry32(5);
    const some = (n: number, by: number) => Array.from({ length: 1 + Math.floor(n * rnd()) }, () => by * (rnd() - 0.5));
    for (let t = 0; t < 14; t++) await onDisk({ samples: some(120, 10 ** (6 * rnd())), side: some(20, 1) });
  });

  it('gives a signal and the same with every other sample turned round outputs that add up to the middle', async () => {
    const rnd = mulberry32(9);
    const samples = Array.from({ length: 80 }, () => rnd() - 0.5);
    const side = Array.from({ length: 5 }, () => rnd() - 0.5);
    const a = (await onDisk({ samples, side })).output as Out;
    const b = (await onDisk({ samples: samples.map((v, n) => (n % 2 ? -v : v)), side })).output as Out;
    a.steps.forEach((s, m) => expect(s.value + b.steps[m].value).toBeCloseTo(s.centre, 12));
    expect(a.passes + a.stops).toBeCloseTo(1, 14);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [1e7] }]) expect(failing(over)).toEqual(['a-signal-to-halve']);
    for (const over of [{ side: [] }, { side: Array(65).fill(0) }, { side: [Infinity] }]) expect(failing(over)).toEqual(['one-side-of-the-filter']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let away = 2 * k + 1;', 'let away = 2 * k;', 'values-are-the-whole-filter'],
      ['value: 0.5 * centre + pairs', 'value: centre + pairs', 'values-are-the-whole-filter'],
      ['let newest = 1;', 'let newest = 0;', 'one-output-a-pair'],
      ['let reach = 2 * side.len() - 1;', 'let reach = 2 * side.len();', 'one-output-a-pair'],
      ['stops: 0.5 - 2.0 * sum', 'stops: 0.5 + 2.0 * sum', 'gains-add-up-to-one'],
      ['multiplications: side.len() + 1', 'multiplications: 2 * side.len() + 1', 'half-the-products-and-half-again'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, side: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, mid: 1 } })).toMatch(/coefficients/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, values: [1] } })).toMatch(/whole filter/);
    const judge = (steps: unknown) => oracle.judge({ samples: [1, 2], side: [0.25] }, { steps }, ['one-output-a-pair']).violations[0]?.message;
    expect(judge([{ m: 0, centre: 1, pairs: 0.5, value: 1 }])).toBeUndefined();
    expect(judge([])).toMatch(/0 outputs/);
    expect(judge([{ m: 0, centre: 'x', pairs: 0, value: 0 }])).toMatch(/step 0/);
    expect(judge([{ m: 0, centre: 2, pairs: 0, value: 0 }])).toMatch(/in the middle/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['halved-outputs'];
  it('is one frame an output, and anything else is refused', () => {
    expect(adapter.frames([{ m: 0, centre: 1, pairs: 0.5, value: 1, more: 4 }])).toEqual([{ m: 0, centre: 1, pairs: 0.5, value: 1 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ m: 0, centre: 1, pairs: null, value: 0 }])).toThrow(/trace step 0/);
  });

  it('draws the outputs shown, and says each in words', () => {
    const frames = [{ m: 0, centre: 1, pairs: 0.5, value: 1 }, { m: 1, centre: 3, pairs: 1.5, value: 3 }];
    expect(view.svg(EX, frames, 1).match(/data-output/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-output/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Output 2 of 2: half of 3.0000 and 1.5000 from the pairs make 3.0000.');
    expect(view.caption([], 0, 'step')).toBe('No output made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 outputs in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('runs the oracle’s filter, and counts its products', () => {
    const rnd = mulberry32(2);
    const samples = Array.from({ length: 101 }, () => rnd() - 0.5);
    const side = design(7, 50);
    const m = new Meter();
    const y = halve(Float64Array.from(samples), side, m);
    halved({ samples, side: [...side] }).forEach((v, k) => expect(y[k]).toBeCloseTo(v, 13));
    expect(m.get(MUL)).toBe(8 * 50);
  });

  it('designs sides that pass a constant whole and reach the stopband', () => {
    for (const stop of [40, 60, 90]) {
      const side = design(24, stop);
      expect(gainAt(side, 0)).toBeCloseTo(1, 13);
      expect(gainAt(side, 0.25)).toBeCloseTo(0.5, 13);
      for (let f = 0.33; f <= 0.5; f += 0.002) expect(20 * Math.log10(Math.abs(gainAt(side, f)))).toBeLessThan(2 - stop);
    }
  });

  it('measures the two gains of the response, together one, for every setting', () => {
    for (const over of [{ side: 1 }, { side: 24, stop: 100, tone: 5 }, { tone: 23 }, { tone: 1.5, other: 0.3 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'The two gains together'), JSON.stringify(over)).toBe('1.000000');
      expect(read(v, 'Tone passes (measured)'), JSON.stringify(over)).toBe(read(v, 'By the response'));
    }
    const alone = last({ other: 0 });
    expect(read(alone, 'The two gains together')).toBe('not sent');
    expect(read(alone, 'Folding tone passes (measured)')).toBe('not sent');
  });
});
