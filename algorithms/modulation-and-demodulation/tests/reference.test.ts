// The reference script of modulation and demodulation (algorithm.rhai) against references of its own:
// the cases proved in Lean, messages and pushes drawn at random, planted mutations the independent
// oracle must name, refusals, and the trace's view.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { bitsOf, labels, pointOf } from '../../../src/contract/modulation-and-demodulation.mjs';
import { view } from '../../../src/contract/views/constellation-decisions';
import { testClient } from '../../../test/support/lab';
import { ints, runChecked } from '../../../test/support/package';

const ID = 'modulation-and-demodulation';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { bits_per_axis: number; bits: number[]; push_i: number; push_q: number };
type Step = { n: number; i: number; q: number; read_i: number; read_q: number };
type Case = { id: string; input: Req; expect: Record<string, number> };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['reflected-gray-table'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const EX: Req = { bits_per_axis: 2, bits: [0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0], push_i: 60, push_q: -80 };

describe('modulation-and-demodulation (algorithm.rhai)', () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved table, errors and last point, and the oracle holds`, async () => {
      const e = await judged(text('algorithm.rhai'), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/bit_errors/);
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.bits.length / (2 * c.input.bits_per_axis));
    });
  }

  it('sends the oracle’s points and reads every bit back while the push stays inside half the distance', async () => {
    for (let k = 1; k <= 5; k++) {
      const [push_i, push_q] = ints(2, 199, k).map((v) => v - 99);
      const input: Req = { bits_per_axis: k, bits: ints(80 * k, 2, 10 + k), push_i, push_q };
      const r = await runChecked(ID, input);
      expect(r.bit_errors, JSON.stringify([k, push_i, push_q])).toBe(0);
      expect(r.received).toEqual(input.bits);
      (r.steps as Step[]).forEach((s, n) => expect([s.i, s.q]).toEqual(pointOf(input, n)));
    }
  });

  it('a slip to the next level costs exactly one bit, at every level of every table', async () => {
    for (let k = 1; k <= 5; k++) {
      const bits = labels(k).flatMap((l) => [...l, ...l].map(Number));
      const r = await runChecked(ID, { bits_per_axis: k, bits, push_i: 200, push_q: 0 });
      expect(r.bit_errors).toBe(2 ** k - 1);
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ bits_per_axis: 0 }, { bits_per_axis: 6 }, { bits: 'x' }, { bits: [] }, { bits: Array(641).fill(0) }, { bits: [0, 1, 2, 0] }, { bits: [0, 1] }]) {
      expect(failing(over)).toEqual(['message-in-whole-symbols']);
    }
    for (const over of [{ push_i: 0.5 }, { push_q: 6401 }, { push_i: -6401 }]) expect(failing(over)).toEqual(['push-within-the-plane']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['2 * level_of(label) - (2 ** count - 1)', '2 * label - (2 ** count - 1)', 'points-are-gray-labelled'],
      ['steps.push(#{ n: n,', 'steps.push(#{ n: n + 1,', 'points-are-gray-labelled'],
      ['(value + 100 * levels) / 200', '(value + 100 * levels - 90) / 200', 'decisions-are-the-nearest-points'],
      ['let label = level ^ (level >> 1);', 'let label = level;', 'received-bits-name-the-decisions'],
      ['bit_errors: wrong', 'bit_errors: wrong + 1', 'received-bits-name-the-decisions'],
      ['mean_energy: 2 * (levels * levels - 1) / 3', 'mean_energy: (levels * levels - 1) / 3', 'table-energy-is-the-mean'],
      ['levels: levels,', 'levels: levels + 1,', 'table-energy-is-the-mean'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, bits: [] } })).toMatch(/precondition/);
    for (const k of ['levels', 'mean_energy', 'bit_errors', 'last_i', 'last_q']) expect(oracle.caseError({ ...c, expect: { ...c.expect, [k]: 99 } })).toMatch(new RegExp(k));
    const judge = (property: string, out: unknown) => oracle.judge(c.input, out as never, [property]).violations[0].message;
    expect(judge('points-are-gray-labelled', { steps: [] })).toMatch(/0 steps for 4/);
    expect(judge('points-are-gray-labelled', {})).toMatch(/undefined steps/);
    expect(judge('points-are-gray-labelled', { steps: Array(4).fill({ n: 0, i: 0.5, q: 1, read_i: 1, read_q: 1 }) })).toMatch(/step 0/);
    expect(judge('decisions-are-the-nearest-points', { steps: [{ n: 0, i: 1, q: 1, read_i: 2, read_q: 1 }] })).toMatch(/read as 2/);
    expect(judge('received-bits-name-the-decisions', {})).toMatch(/not the labels/);
    expect(bitsOf(c.input, [{ n: 0, i: 1, q: 1, read_i: 7, read_q: -1 }])).toEqual([0]);
  });
});

describe('modulation-and-demodulation: the trace', () => {
  const adapter = ADAPTERS['constellation-decisions'];
  const right = { n: 0, i: -1, q: 1, read_i: -1, read_q: 1 };
  const wrong = { n: 1, i: 1, q: 1, read_i: 3, read_q: 1 };

  it('is one frame a symbol, and anything else is refused', () => {
    expect(adapter.frames([{ ...right, more: 4 }])).toEqual([right]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...right, i: 0.5 }])).toThrow(/trace step 0/);
  });

  it('draws the symbols shown over the table, a wrong one in red, and says each in words', () => {
    const one = view.svg(EX, [right, wrong], 1);
    expect(one.match(/data-symbol/g)).toHaveLength(1);
    expect(one).not.toMatch(/red/);
    const both = view.svg(EX, [right, wrong], 9);
    expect(both.match(/data-symbol/g)).toHaveLength(2);
    expect(both).toMatch(/fill-red/);
    expect(both.match(/M[\d.]+ [\d.]+h/g)).toHaveLength(16);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption([right, wrong], 1, 'step')).toBe('Symbol 1 of 2: sent (-1, 1), read (-1, 1), right.');
    expect(view.caption([right, wrong], 2, 'step')).toBe('Symbol 2 of 2: sent (1, 1), read (3, 1), wrong.');
    expect(view.caption([], 0, 'step')).toBe('No symbol sent yet.');
    expect(view.caption([right], 0, 'run')).toBe('1 symbols in the trace the script emitted.');
  });
});
