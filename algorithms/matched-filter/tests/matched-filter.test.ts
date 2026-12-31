// The matched filter against references of its own: the reference cases proved in Lean, pulses hidden in whole
// numbers and found again, filters of the same energy that all do worse, planted mutations the independent oracle
// must name, the trace's view, and the plate's measured ratio against the bound.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { byQuarterSquares, energyOf, leftAt, type MatchedInput, type MatchedStep } from '../../../src/contract/matched-filter.mjs';
import { view } from '../../../src/contract/views/pulse-along-signal';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { along, kernel, pulseOf, rises } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'matched-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: MatchedInput; expect: { energy: number; scores: number[]; at: number; amplitude_of: number[]; left_of: number[] } };
type Out = { at: number; amplitude: number; energy: number; left: number; steps: MatchedStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['pulse-taken-off'];
const PROPS = ['scores-by-quarter-squares', 'largest-score-first-place', 'least-is-left'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: MatchedInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: MatchedInput = { samples: [5, 1, 2, 4, 0], pulse: [1, 2, 3] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved scores and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/scores/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.expect.scores.length);
    });
  }

  it('finds a pulse hidden in silence at its place and strength, and nothing is left', async () => {
    const rnd = mulberry32(6);
    for (let t = 0; t < 8; t++) {
      const pulse = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => 1 + Math.floor(rnd() * 9));
      const strength = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 5));
      const at = Math.floor(rnd() * 20);
      const samples = Array.from({ length: 20 + pulse.length }, (_, n) => strength * (pulse[n - at] ?? 0));
      const out = (await onDisk({ samples, pulse })).output as Out;
      expect([out.at, out.energy]).toEqual([at, energyOf(pulse)]);
      expect(out.amplitude).toBeCloseTo(strength, 12);
      expect(out.left).toBeCloseTo(0, 12);
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof MatchedInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [1, 2] }, { samples: 'x' }, { samples: [1, 2, 2e6] }, { samples: Array(1025).fill(1) }, { pulse: Array(65).fill(1), samples: Array(80).fill(1) }]) expect(failing(over)).toEqual(['pulse-inside-signal']);
    expect(failing({ pulse: [0, 0.0005] })).toEqual(['pulse-with-energy']);
    expect(failing({ pulse: [] })).toEqual(['pulse-inside-signal', 'pulse-with-energy']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['input.samples[at + i];', 'input.samples[at + size - 1 - i];', 'scores-by-quarter-squares'],
      ['score.abs() > highest.abs()', 'score.abs() < highest.abs()', 'largest-score-first-place'],
      ['highest = score;', 'highest = score / 2.0;', 'least-is-left'],
      ['highest / energy', 'highest / sqrt(energy)', 'least-is-left'],
      ['input.samples[best + i] - amplitude * p;', 'input.samples[best + i];', 'least-is-left'],
      ['steps: steps }', 'steps: [] }', 'scores-by-quarter-squares'],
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
    const wrong = (over: object) => oracle.caseError({ ...c, expect: { ...c.expect, ...over } });
    expect(oracle.caseError({ ...c, input: { ...c.input, pulse: [0] } })).toMatch(/precondition/);
    expect(wrong({ energy: 1 })).toMatch(/an energy of 1/);
    expect(wrong({ scores: [1] })).toMatch(/quarter squares give/);
    expect(wrong({ at: 0 })).toMatch(/expects place 0/);
    expect(wrong({ amplitude_of: [2, 1] })).toMatch(/not the score over the energy/);
    expect(wrong({ left_of: [1, 1] })).toMatch(/to be left/);
    const input = { samples: [1, 1, -1], pulse: [1, 1] };
    const right = { at: 0, amplitude: 1, energy: 2, left: 0, steps: [{ at: 0, score: 2, best: 0 }, { at: 1, score: 0, best: 0 }] };
    expect(byQuarterSquares(input).map((w) => w.score)).toEqual([expect.closeTo(2, 12), expect.closeTo(0, 12)]);
    expect(leftAt(input, 0, 0.5)).toBe(0.5);
    const judge = (over: object, on: MatchedInput = input) => oracle.judge(on, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ at: 1 })).toMatch(/place 1 does not have the largest score/);
    expect(judge({ at: 0.5 })).toMatch(/place 0.5 does not/);
    expect(judge({ energy: 3 })).toMatch(/the energy of the pulse is 2, not 3/);
    expect(judge({ left: 1 })).toMatch(/0 is left, not 1/);
    expect(judge({ amplitude: 1.1, left: 0.02 })).toMatch(/the rest is not the least/);
    expect(judge({ steps: [] })).toMatch(/0 steps for 2/);
    expect(judge({ steps: [{ ...right.steps[0], score: 'x' }, right.steps[1]] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], at: 1 }, right.steps[1]] })).toMatch(/step 0 is place 1/);
    expect(judge({ steps: [{ ...right.steps[0], score: 1 }, right.steps[1]] })).toMatch(/quarter squares give 2/);
    expect(judge({ steps: [right.steps[0], { ...right.steps[1], best: 1 }] })).toMatch(/up to place 1 the best is not 1/);
    const twice = { at: 1, amplitude: 1, energy: 2, left: 0, steps: [{ at: 0, score: 2, best: 0 }, { at: 1, score: 2, best: 0 }] };
    expect(judge(twice, { samples: [1, 1, 1], pulse: [1, 1] })).toMatch(/place 1 is given, the scores say 0/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['pulse-along-signal'];
  const frames = [{ at: 0, score: 2, best: 0 }, { at: 1, score: -3.5, best: 1 }];
  const input = { samples: [1, 1, -3], pulse: [1, 1] };
  it('is one frame a place, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], best: 'a' }])).toThrow(/trace step 0/);
  });

  it('lays the pulse where it is, draws the scores so far, and says each place in words', () => {
    const bars = (svg: string, lane: string) => svg.match(new RegExp(`data-lane="${lane}"`, 'g'))?.length ?? 0;
    const counts = (upto: number) => ['signal', 'pulse', 'score'].map((l) => bars(view.svg(input, frames, upto), l));
    expect(counts(0)).toEqual([3, 0, 0]);
    expect(counts(1)).toEqual([3, 2, 1]);
    expect(counts(9)).toEqual([3, 2, 2]);
    expect(view.svg(input, frames, 2).match(/fill-green-600/g)).toHaveLength(1);
    for (const nothing of [null, {}, { samples: [0], pulse: 'x' }]) expect(view.svg(nothing, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Place 2 of 2: the pulse at sample 1 has the score -3.5000. Best so far at 1.');
    expect(view.caption([], 0, 'step')).toBe('No place yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 places in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');
  const MEASURED = 'Pulse over noise behind the filter (measured)';
  const BOUND = 'No filter gets more than';

  it('scores as the oracle does', () => {
    const m = new Meter();
    along(EX.samples, EX.pulse, m).forEach((v, n) => expect(v).toBeCloseTo(byQuarterSquares(EX)[n].score, 12));
    expect(m.get(MUL)).toBe(9);
    expect(along([1], [1, 1])).toHaveLength(0);
    expect(Array.from(pulseOf('biphase', 4))).toEqual([1, 1, -1, -1]);
    expect(Array.from(pulseOf('burst', 3))).toEqual([1, 1, 1]);
    expect(pulseOf('rounded', 4)[0]).toBeCloseTo(Math.SQRT1_2, 12);
  });

  it('no filter raises the pulse above its energy, and the pulse itself reaches it', () => {
    const rnd = mulberry32(3);
    for (const kind of ['biphase', 'burst', 'rounded']) {
      const pulse = pulseOf(kind, 24);
      const whole = energyOf(Array.from(pulse));
      expect(rises(pulse, pulse)).toBeCloseTo(whole, 10);
      expect(rises(pulse, pulse.map((v) => -3 * v))).toBeCloseTo(whole, 10);
      for (let t = 0; t < 20; t++) expect(rises(pulse, pulse.map((v) => v + rnd() - 0.5))).toBeLessThan(whole);
    }
  });

  it('measures the bound with the filter shaped like the pulse, and less with any other length', () => {
    for (const pulse of ['biphase', 'burst', 'rounded']) {
      const v = last({ pulse });
      expect(Math.abs(read(v, MEASURED) - read(v, BOUND))).toBeLessThan(0.5);
      for (const width of [0.25, 2]) { const w = last({ pulse, width }); expect(read(w, BOUND) - read(w, MEASURED)).toBeGreaterThan(2); }
    }
  });

  it('finds the pulses in noise nearly as strong as they are', () => {
    for (let seed = 1; seed <= 5; seed++) expect(read(last({}, seed), 'Pulses found')).toBe(3);
  });

  it('refuses a small fault that a wide tolerance would let through', async () => {
    const input = { samples: [0, 1, 1, 0, 1, 1], pulse: [1, 1] };
    const plant = 'out.steps[4].best = 4;';
    const source = text('algorithm.rhai').replace('fn run(input) {', `fn run(input) { let out = honest(input); ${plant} out }\n\nfn honest(input) {`);
    const got = await judged(source, input);
    expect(got.verdict?.violations.map((v) => v.property)).toEqual(['largest-score-first-place']);
    expect(got.ownCheck).toBe(false);
  });

  it('refuses a score and a rest that are off by one beside a loud signal', async () => {
    const input = { samples: [1e6, 1e6], pulse: [1e6] };
    const { output } = await onDisk(input);
    const right = output as unknown as { at: number; left: number; steps: MatchedStep[] };
    const named = (out: unknown) => oracle.judge(input, out, PROPS).violations.map((v: { property: string }) => v.property);
    expect(named({ ...right, left: -1 })).toEqual(['least-is-left']);
    expect(named({ ...right, at: 1, steps: [right.steps[0], { at: 1, score: 1e12 + 1, best: 1 }] })).toEqual(['scores-by-quarter-squares']);
  });
});
