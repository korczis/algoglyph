// Dither against references of its own: the reference cases proved in Lean, the mean and the power that belong to a
// place, planted mutations the independent oracle must name, the trace's view, and the plate against the theory.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { means, noiseOf, type DitherInput } from '../../../src/contract/tpdf-dither.mjs';
import { view } from '../../../src/contract/views/dithered-samples';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { kernel, theory, toLevel, type Kind } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

/** What every value of one place between two levels gives for certain: the mean error and its power, in steps. */
function expected(kind: string, place: number) {
  const f = place - Math.floor(place);
  if (kind === 'triangle') return { mean: 0, power: 0.25 };
  if (kind === 'even') return { mean: 0, power: f * (1 - f) };
  const e = f < 0.5 ? -f : 1 - f;
  return { mean: e, power: e * e };
}

const ID = 'tpdf-dither';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: DitherInput; expect: { kind_of: number; levels: number[]; [k: string]: unknown } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['no-level-is-nearer'];
const PROPS = ['noise-from-its-numbers', 'nearest-level', 'errors-averaged'];
const KINDS: Kind[] = ['none', 'even', 'triangle'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: DitherInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: DitherInput = { samples: [0.5, 1.25, -2, 3.75], step: 2, kind: 'triangle', uniforms: [0.875, 0.625, 0.25, 0.5, 0.5, 0.625, 0.125, 0.75] };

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

  it('gives every place the mean and the power that belong to it, over evenly spread numbers', async () => {
    // all pairs of the middles of 33 parts, and places on that grid
    const m = 33;
    const middle = (i: number) => (i + 0.5) / m;
    const uniforms = Array.from({ length: m * m }, (_, i) => [middle(i % m), middle(Math.floor(i / m))]).flat();
    for (const kind of KINDS) for (const k of [0, 5, 16, 29]) {
      const out = (await onDisk({ samples: new Array(m * m).fill(k / m), step: 1, kind, uniforms })).output as { mean: number; power: number };
      const want = expected(kind, k / m);
      expect(out.mean).toBeCloseTo(want.mean, 9);
      // the triangle is short of a quarter by the share of the grid, as proved
      expect(out.power).toBeCloseTo(kind === 'triangle' ? (1 - 1 / (m * m)) / 4 : want.power, 9);
    }
  });

  it('takes the nearest level for random samples and steps of any size', async () => {
    const rnd = mulberry32(4);
    for (const [t, step] of [1e-9, 0.003, 1, 700, 1e6].entries()) {
      await onDisk({ samples: Array.from({ length: 200 }, () => step * (2 * rnd() - 1) * 10 ** (6 * rnd())), step, kind: KINDS[t % 3], uniforms: Array.from({ length: 400 }, rnd) });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof DitherInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ step: 2e6 }, { step: 'x' }, { kind: 'bell' }]) expect(failing(over)).toEqual(['steps-to-round-to']);
    for (const over of [{ samples: [3e6, 0, 0, 0] }, { samples: ['x', 0, 0, 0] }]) expect(failing(over)).toEqual(['samples-within-a-million-steps']);
    for (const over of [{ uniforms: [0, 0] }, { uniforms: 3 }, { uniforms: [1, 0, 0, 0, 0, 0, 0, 0] }]) expect(failing(over)).toEqual(['two-numbers-a-sample']);
  });

  it('the script itself refuses no samples, no step, a missing number and a dither it does not know', async () => {
    for (const [over, why] of [[{ samples: [] }, /no samples/], [{ step: 0 }, /higher than nought/], [{ uniforms: [0] }, /needs two numbers/], [{ kind: 'bell' }, /none, even or triangle/]] as const) {
      // past the preconditions, which would refuse these inputs first
      const said = await lab.ask({ op: 'eval', script: `${text('algorithm.rhai')}\nrun(parse_json(\`${JSON.stringify({ ...EX, ...over })}\`))` });
      expect(said.ok).toBe(false);
      expect(JSON.stringify(said)).toMatch(why);
    }
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['dither = one + two - 1.0;', 'dither = one + one - 1.0;', 'noise-from-its-numbers'],
      ['dither + 0.5).floor()', 'dither).floor()', 'nearest-level'],
      ['let value = level * input.step;', 'let value = level;', 'nearest-level'],
      ['let error = value - sample;', 'let error = sample - value;', 'nearest-level'],
      ['mean: sum / count', 'mean: sum', 'errors-averaged'],
      ['squares += error * error;', 'squares += error;', 'errors-averaged'],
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
    expect(oracle.caseError({ ...c, expect: { ...c.expect, kind_of: 1 } })).toMatch(/another dither/);
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/the nearest are/);
    expect(noiseOf({ kind: 'even', uniforms: [0.5, 0.5, 0.75, 0] }, 1)).toBe(0.25);
    expect(means({ samples: [1, 4], step: 2 }, [1, 1])).toEqual({ mean: -0.25, power: 0.625 });
    expect([expected('none', 2.25), expected('none', -0.25), expected('even', 0.5)]).toEqual([{ mean: -0.25, power: 0.0625 }, { mean: 0.25, power: 0.0625 }, { mean: 0, power: 0.25 }]);
    const input = { samples: [1.5], step: 2, kind: 'triangle', uniforms: [0.5, 0.25] };
    const step = { n: 0, dither: -0.25, level: 1, value: 2, error: 0.5 };
    const judge = (over: object, whole: object = {}) => oracle.judge(input, { steps: [{ ...step, ...over }], mean: 0.5, power: 0.25, ...whole }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({}, { steps: undefined })).toMatch(/undefined steps for 1/);
    expect(judge({ value: 'x' })).toMatch(/step 0/);
    expect(judge({ n: 1 })).toMatch(/says it is sample 1/);
    expect(judge({ dither: 0 })).toMatch(/a noise of 0, its numbers give -0.25/);
    expect(judge({ level: 2 })).toMatch(/level 1 is 0.5 from the sample with its noise, level 2 is 1.5/);
    expect(judge({ value: 3 })).toMatch(/level 1 is worth 2, not 3/);
    expect(judge({ error: 0 })).toMatch(/do not make 2/);
    expect(judge({}, { mean: 1 })).toMatch(/a mean of 1, the errors have 0.5/);
    expect(judge({}, { power: 1 })).toMatch(/a power of 1, the errors have 0.25/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['dithered-samples'];
  const frames = [{ n: 0, dither: 0.5, level: 1, value: 2, error: 1.5 }, { n: 1, dither: -0.25, level: 0, value: 0, error: -1.25 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], level: 0.5 }])).toThrow(/trace step 0/);
  });

  it('draws every sample shown on its level, and says each in words', () => {
    expect(view.svg({ samples: [0.5, 1.25], step: 2 }, frames, 1).match(/data-level/g)).toHaveLength(1);
    expect(view.svg({ samples: [0.5, 1.25], step: 2 }, frames, 9).match(/<circle/g)).toHaveLength(4);
    expect(view.svg({ samples: [1e6, -1e6], step: 1 }, frames, 0).match(/<line/g)!.length).toBeLessThan(30);
    expect(view.svg({ samples: ['<b>', 1], step: '<i>' }, frames, 2)).not.toMatch(/<b>|<i>|NaN|Infinity/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: with a noise of -0.2500 steps it goes to level 0, an error of -1.2500.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('rounds as the oracle does, and has its theory', () => {
    const rnd = mulberry32(9);
    for (const kind of KINDS) for (let t = 0; t < 300; t++) {
      const [x, u, v] = [8 * rnd() - 4, rnd(), rnd()];
      const place = x + noiseOf({ kind, uniforms: [u, v] }, 0);
      expect(Math.abs(toLevel(kind, x, u, v) - place)).toBeLessThanOrEqual(0.5 + 1e-12);
      expect(theory(kind, x - Math.floor(x))).toEqual(Object.values(expected(kind, x)));
    }
  });

  it('lets go of the mean with one number and of the power with two, and keeps the quiet tone', () => {
    for (const kind of KINDS) {
      const run = trace(kernel, { ...base, dither: kind }, 3);
      expect(run.evals).toBe(33 * 4000 + 16384);
      expect(run.draws).toBe(2 * run.evals);
      const { mean, power, left } = run.result;
      mean.forEach((v, i) => {
        const [m, p] = theory(kind, (i + 0.5) / 33);
        // the spread of the error is at most half a step, that of its square at most four tenths: six times over
        expect(Math.abs(v - m)).toBeLessThan((6 * 0.5) / Math.sqrt(4000));
        expect(Math.abs(power[i] - p)).toBeLessThan((6 * 0.4) / Math.sqrt(4000));
      });
      // the farthest of 300 seeds was 4 hundredths from the whole tone
      if (kind === 'none') expect(left).toBe(0);
      else expect(Math.abs(left - 1)).toBeLessThan(0.08);
    }
  });

  it('refuses a small fault that a wide tolerance would let through', async () => {
    const input = { samples: [0.500000001], step: 1, kind: 'triangle', uniforms: [0.5, 0.5] };
    const plant = 'let s = out.steps[0]; s.level = 0; s.value = 0.0; s.error = -0.500000001; out.steps[0] = s; out.mean = s.error; out.power = s.error * s.error;';
    const source = text('algorithm.rhai').replace('fn run(input) {', `fn run(input) { let out = honest(input); ${plant} out }\n\nfn honest(input) {`);
    const got = await judged(source, input);
    expect(got.verdict?.violations.map((v) => v.property)).toEqual(['nearest-level']);
    expect(got.ownCheck).toBe(false);
  });

  it('takes the upper level half-way also when a number it does not use is no round one', () => {
    const input = { samples: [0.5], step: 1, kind: 'none', uniforms: [2 ** -21, 0] };
    const out = { steps: [{ n: 0, dither: 0, level: 0, value: 0, error: -0.5 }], mean: -0.5, power: 0.25 };
    expect(oracle.judge(input, out, PROPS).violations.map((v: { property: string }) => v.property)).toEqual(['nearest-level']);
  });
});
