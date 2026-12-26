// Spectral subtraction against references of its own: the reference cases proved in Lean, random signals against
// frequencies summed one by one, planted mutations the independent oracle must name, the trace's view, and the
// plate's law of the noise that is left.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { subtracted, type SpectralSubtractionInput } from '../../../src/contract/spectral-subtraction.mjs';
import { view } from '../../../src/contract/views/cleaned-frames';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { cleaned, kernel, leftOf } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'spectral-subtraction';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: SpectralSubtractionInput; expect: { over_of: number[]; nums: number[]; dens: number[] } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['frequencies-summed-one-by-one'];
const PROPERTIES = ['noise-from-the-quiet-start', 'values-less-the-noise', 'energy-of-every-frame'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: SpectralSubtractionInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: SpectralSubtractionInput = { samples: [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18], frame: 4, quiet: 8, over: 2, floor: 0.25 };
/** What the script itself says to a request that no precondition has stopped. */
const alone = async (input: unknown) => {
  const env = await lab.ask({ op: 'eval', script: `${text('algorithm.rhai')}\nrun(input)`, scope: { input } });
  return env.ok ? '' : env.error.message;
};

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(Math.ceil(c.input.samples.length / 2) + 1);
    });
  }

  it('agrees with the plain sums on random signals, frames and settings', async () => {
    const rnd = mulberry32(5);
    for (let t = 0; t < 8; t++) {
      const frame = 2 ** (2 + (t % 4));
      const quiet = frame + Math.floor(40 * rnd());
      await onDisk({ samples: Array.from({ length: quiet + Math.floor(150 * rnd()) }, (_, n) => (n < quiet ? 1 : 20) * (2 * rnd() - 1)), frame, quiet, over: 3 * rnd(), floor: rnd() / 2 });
    }
  });

  it('refuses what its preconditions exclude, and so does the script', async () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof SpectralSubtractionInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [0, 0, 0, 2e6], quiet: 4 }, { quiet: 3 }, { quiet: 13 }]) expect(failing(over)).toEqual(['samples-with-a-quiet-start']);
    for (const over of [{ frame: 6 }, { over: -1 }, { over: 11 }, { floor: 2 }, { floor: 'x' }]) expect(failing(over)).toEqual(['frame-and-what-is-taken']);
    expect(await alone({ ...EX, frame: 6 })).toMatch(/power of two/);
    expect(await alone({ ...EX, quiet: 20 })).toMatch(/quiet part/);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    // the last column says whether the package's own check, which has no transform, sees it too
    const planted: [string, string, string, boolean][] = [
      ['max(input.floor.to_float(), 1.0 - input.over * noise[k] / mag)', '1.0 - input.over * noise[k] / mag', 'values-less-the-noise', false],
      ['1.0 - input.over * noise[k] / mag', '1.0 - noise[k] / mag', 'values-less-the-noise', false],
      ['noise[k] /= heard;', 'noise[k] /= heard + 1;', 'noise-from-the-quiet-start', false],
      ['values[n] += y[i] / size;', 'values[n] += 3.0 * y[i] / size;', 'values-less-the-noise', true],
      ['before: before, after: after', 'before: before, after: 2.0 * before', 'energy-of-every-frame', true],
      ['let from = -half;', 'let from = 0;', 'energy-of-every-frame', true],
    ];
    for (const [find, replace, property, seen] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck === true, find).toBe(!seen);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[2];
    expect(oracle.caseError({ ...c, input: { ...c.input, frame: 5 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, over_of: [1, 2] } })).toMatch(/another share/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the frequencies give/);
    const right = subtracted(EX);
    const judge = (over: object) => oracle.judge(EX, { ...right, ...over }, PROPERTIES).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ noise: [1] })).toMatch(/1 frequencies of noise/);
    expect(judge({ noise: [2, 3, 2] })).toMatch(/frequency 1 is said to have 3/);
    expect(judge({ values: [1] })).toMatch(/1 values/);
    expect(judge({ values: right.values.map((v) => v + 1) })).toMatch(/value 0 is/);
    expect(judge({ steps: [] })).toMatch(/0 frames/);
    const other = (over: object) => judge({ steps: right.steps.map((s, k) => (k ? s : { ...s, ...over })) });
    expect(other({ after: 'x' })).toMatch(/step 0/);
    expect(other({ from: 0 })).toMatch(/starts at 0, not -2/);
    expect(other({ after: 9 })).toMatch(/9 after/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['cleaned-frames'];
  const frames = [{ frame: 0, from: -2, before: 4, after: 1 }, { frame: 1, from: 0, before: 16, after: 9 }];
  it('is one frame for every frame of the signal, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], from: 0.5 }])).toThrow(/trace step 0/);
  });

  it('draws the frames shown, and says each in words', () => {
    const input = { samples: [1, -2, 3, 4] };
    expect(view.svg(input, frames, 1).match(/data-frame/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<rect/g)).toHaveLength(8);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>|NaN/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Frame 2 of 2, from place 0: energy 16.0000, and 9.0000 once the noise is taken.');
    expect(view.caption([], 0, 'step')).toBe('No frame read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 frames in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 4242, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('cleans as the plain sums say', () => {
    const { values, noise } = subtracted(EX);
    const { y, noise: learnt } = cleaned(Float64Array.from(EX.samples), EX.frame, EX.quiet, EX.over, EX.floor);
    values.forEach((v, n) => expect(y[n]).toBeCloseTo(v, 12));
    noise.forEach((v, k) => expect(learnt[k]).toBeCloseTo(v, 12));
  });

  it('knows how much of white noise is left', () => {
    // nothing taken leaves all of it, and everything taken leaves the floor's square
    expect(leftOf(0, 0)).toBeCloseTo(1, 9);
    expect(leftOf(8, 0.5)).toBeCloseTo(0.25, 9);
    // by parts: the integral of (r - m)² r exp(-r²/2) from m on is 2 exp(-m²/2) - m √(2π) erfc(m/√2), and m² is π/2
    expect(leftOf(1, 0)).toBeCloseTo(0.1259, 3);
  });

  it('leaves what the law says in the pauses, and brings the voice nearer to the clean one', () => {
    for (const over of [{}, { over: 2 }, { over: 0.5 }, { frame: '64' }] as Params[]) {
      const v = last(over);
      expect(Math.abs(read(v, 'Noise left in the pauses (measured)') - read(v, 'By the law of white noise'))).toBeLessThan(3);
      expect(read(v, 'Voice over error after')).toBeGreaterThan(read(v, 'Voice over error before') + 1);
    }
    const still = last({ over: 0 });
    expect(read(still, 'Voice over error after')).toBe(read(still, 'Voice over error before'));
  });
});
