// Direct digital synthesis against references of its own: the register by each sample's number, the
// reference cases proved in Lean, planted mutations the independent oracle must name, the trace's view,
// and the plate's false tones over every tuning word against the closed form of the worst one.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { entryAt, periodOf, phaseAt } from '../../../src/contract/direct-digital-synthesis.mjs';
import { view } from '../../../src/contract/views/accumulator-samples';
import { Meter, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { amplitude, windowOf } from '../../../src/kernels/signal/_fft';
import { BITS, kernel, RANGE, synthesise, table, worstCase, worstSpur } from '../plate/signal';
import { testClient } from '../../../test/support/lab';
import { ints, runChecked } from '../../../test/support/package';

const ID = 'direct-digital-synthesis';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { accumulator_bits: number; table_bits: number; output_bits: number; tuning_word: number; sample_rate: number; samples: number };
type Case = { id: string; input: Req; expect: { period: number; last_phase: number } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['phase-by-number'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const EX: Req = { accumulator_bits: 16, table_bits: 6, output_bits: 8, tuning_word: 3000, sample_rate: 48000, samples: 32 };
type Step = { n: number; phase: number; address: number; value: number };

describe('direct-digital-synthesis (algorithm.rhai)', () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved period and last phase and the oracle holds`, async () => {
      const e = await judged(text('algorithm.rhai'), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/period/);
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples);
    });
  }

  it('is the oracle’s register and table for words and widths drawn at random', async () => {
    const pick = ints(120, 2 ** 31, 7);
    for (let i = 0; i < 30; i++) {
      const accumulator_bits = 2 + (pick[4 * i] % 31);
      const input: Req = { accumulator_bits, table_bits: 1 + (pick[4 * i + 1] % Math.min(12, accumulator_bits)), output_bits: 2 + (pick[4 * i + 2] % 15),
        tuning_word: 1 + (pick[4 * i + 3] % (2 ** (accumulator_bits - 1) - 1)), sample_rate: 96000, samples: 90 };
      const r = await runChecked(ID, input);
      expect(r.period, JSON.stringify(input)).toBe(periodOf(input));
      (r.steps as Step[]).forEach((s, n) => {
        expect(s.phase).toBe(phaseAt(input, n));
        expect(s.value).toBe(entryAt(input, s.address));
      });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ table_bits: 13 }, { table_bits: 0 }, { output_bits: 1 }, { output_bits: 17 }]) expect(failing(over)).toEqual(['register-and-table-widths']);
    expect(failing({ accumulator_bits: 33 })).toContain('register-and-table-widths');
    for (const over of [{ tuning_word: 0 }, { tuning_word: 32768 }, { samples: 513 }, { sample_rate: 0 }]) expect(failing(over)).toEqual(['word-below-half-the-range']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['phase = (phase + input.tuning_word) % range;', 'phase = (phase + input.tuning_word) % range / cut * cut;', 'phases-are-multiples-of-the-word'],
      ['let address = phase / cut;', 'let address = (phase + cut - 1) / cut % (range / cut);', 'addresses-are-the-top-bits'],
      ['(top * sine + 0.5)', '(top * sine)', 'values-are-the-rounded-sine'],
      ['while word % 2 == 0 {', 'while false {', 'register-period-is-the-first-return'],
      ['resolution: rate / range', 'resolution: rate / range / 2', 'frequency-follows-from-the-word'],
      ['frequency: input.tuning_word *', 'frequency: 2 * input.tuning_word *', 'frequency-follows-from-the-word'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, samples: 0 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, period: 8 } })).toMatch(/period/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, last_phase: 4 } })).toMatch(/last phase/);
    expect(oracle.matchesCase(c, { period: 16, steps: [{ phase: 5 }] })).toMatch(/last phase/);
    const judge = (steps: unknown) => oracle.judge(c.input, { steps }, ['phases-are-multiples-of-the-word']).violations[0].message;
    expect(judge([])).toMatch(/0 steps for 20/);
    expect(judge(Array.from({ length: 20 }, () => ({ n: 0, phase: 0.5, address: 0, value: 0 })))).toMatch(/step 0/);
  });
});

describe('direct-digital-synthesis: the trace', () => {
  const adapter = ADAPTERS['accumulator-samples'];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ n: 0, phase: 1, address: 2, value: 3, more: 4 }])).toEqual([{ n: 0, phase: 1, address: 2, value: 3 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0, phase: 0.5, address: 0, value: 0 }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const frames = [{ n: 0, phase: 0, address: 0, value: 0 }, { n: 1, phase: 3000, address: 2, value: 25 }];
    expect(view.svg(EX, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(EX, frames, 9).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: phase 3000, table entry 2, value 25.');
    expect(view.caption([], 0, 'step')).toBe('No sample made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe('direct-digital-synthesis: the plate', () => {
  const spur = (word: number, p: number) => worstSpur(amplitude(synthesise(word, p, 16, RANGE).y, windowOf('rect', RANGE), RANGE), word).db;

  it('no word makes a false tone above the closed form, and the word that flips the cut bits makes it', () => {
    for (const p of [3, 5, 8]) {
      const flips = 2 ** (BITS - p - 1);
      expect(Math.abs(spur(5 * flips, p) - worstCase(p)), `p=${p}`).toBeLessThan(0.02);
      for (let word = 1; word < RANGE / 2; word += 13) expect(spur(word, p), `word ${word}, p=${p}`).toBeLessThan(worstCase(p) + 0.05);
    }
  });

  it('the table is the sine to half a step, and a whole period reads the entries the word reaches', () => {
    const t = table(6, 8);
    t.forEach((v, i) => expect(Math.abs(127 * v - 127 * Math.sin((2 * Math.PI * i) / 64))).toBeLessThanOrEqual(0.5));
    const m = new Meter();
    const { phase } = synthesise(331, 12, 16, RANGE, m);
    expect(new Set(phase).size).toBe(RANGE);
    expect(m.snapshot()).toEqual({ Additions: RANGE, 'Table look-ups': RANGE });
  });

  it('says so when nothing is cut off, and when no line stands beside the wave', () => {
    const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
    const v = recordAll(kernel.run({ ...base, p: BITS, word: RANGE / 4 }, 1, new Meter())).at(-1)!;
    const read = (label: string) => v.stats.find((s) => s.label === label)?.value;
    expect(read('Strongest any word can make')).toBe('none: no bit is cut off');
    expect(read('Period of the register')).toBe('4 samples');
    expect(worstSpur([0, 0, 1, 0], 2)).toEqual({ bin: 0, db: -Infinity });
  });
});
