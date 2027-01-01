// Gibbs sampling against references of its own: the reference cases proved in Lean, random tables against what
// each number leaves over of its line, planted mutations the independent oracle must name, the trace's view, and
// the plate's walk against the correlation that was set and its square.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { lineOf, placeInLine, type GibbsInput } from '../../../src/contract/gibbs-sampling.mjs';
import { view } from '../../../src/contract/views/draws-over-the-table';
import { mulberry32 } from '../../../src/core/random';
import { trace } from '../../../src/engines/stochastic/trace';
import type { Params } from '../../../src/core/plate';
import { bell, given, kernel, Pairs } from '../plate/stochastic';
import { testClient } from '../../../test/support/lab';

const ID = 'gibbs-sampling';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: GibbsInput; expect: { rows: number[]; cols: number[]; nums: number[]; dens: number[]; [k: string]: unknown } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['counted-from-the-far-end'];
const PROPS = ['coordinates-in-turn', 'drawn-from-its-line', 'visits-count-the-draws'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: GibbsInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: GibbsInput = { table: [[4, 1, 0], [1, 2, 2], [0, 1, 5]], row: 0, col: 0, uniforms: [0.875, 0.5, 0.75, 0.625, 0.25, 0.125] };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk walks as proved and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.uniforms.length);
    });
  }

  it('draws from random tables what each number leaves over', async () => {
    const rnd = mulberry32(8);
    for (let t = 0; t < 12; t++) {
      const [rows, cols] = [1 + Math.floor(12 * rnd()), 1 + Math.floor(12 * rnd())];
      const table = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rnd() < 0.2 ? 0 : 10 ** (6 * rnd() - 3))));
      table[0][0] = 1;
      await onDisk({ table, row: 0, col: 0, uniforms: Array.from({ length: 200 }, rnd) });
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof GibbsInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ table: [[1, 1], [1]] }, { table: [[1, -1]] }, { table: [[1, 1e-9]] }]) expect(failing(over)).toEqual(['table-of-weights']);
    for (const over of [{ table: [] }, { table: 'x' }]) expect(failing(over)).toEqual(['table-of-weights', 'begins-on-a-weight']);
    for (const over of [{ row: 3 }, { col: 0.5 }, { col: 2 }]) expect(failing(over)).toEqual(['begins-on-a-weight']);
    for (const over of [{ uniforms: [1] }, { uniforms: 3 }, { uniforms: [-0.1] }]) expect(failing(over)).toEqual(['one-number-a-draw']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let across = k % 2 == 0;\n        let line', 'let across = true;\n        let line', 'coordinates-in-turn'],
      ['let target = u * sum;', 'let target = u * u * sum;', 'drawn-from-its-line'],
      ['below += w;', 'below += sum / line.len();', 'drawn-from-its-line'],
      ['share: line[picked] / sum', 'share: line[picked]', 'drawn-from-its-line'],
      ['visits[row][col] += 1;', 'if across { visits[row][col] += 1; }', 'visits-count-the-draws'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, table: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, row: 9 } })).toMatch(/another table/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, rows: [] } })).toMatch(/expects 0 cells for 6 numbers/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, rows: [0, 0, 1, 2, 2, 1] } })).toMatch(/draw 1 does not lead to 0, 1/);
    expect(placeInLine([1, 2, 5], 1)).toEqual({ own: 0.25, beyond: 0.625 });
    expect(lineOf([[1, 2], [3, 4]], false, 0, 1)).toEqual([2, 4]);
    const step = { turn: 'column', row: 0, col: 1, share: 0.75 };
    const judge = (over: object) => oracle.judge({ table: [[1, 3], [0, 2]], row: 0, col: 0, uniforms: [0.5] }, { steps: [step], visits: [[0, 1], [0, 0]], ...over }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 draws for 1 numbers/);
    expect(judge({ steps: [{ ...step, share: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...step, turn: 'row' }] })).toMatch(/it is the turn of the column/);
    expect(judge({ steps: [{ ...step, row: 1 }] })).toMatch(/goes from 0, 0 to 1, 1/);
    expect(judge({ steps: [{ ...step, col: 2 }] })).toMatch(/where there is no weight/);
    expect(judge({ steps: [{ ...step, col: 0, share: 0.25 }] })).toMatch(/leaves 0.5 of the line over/);
    expect(judge({ steps: [{ ...step, share: 0.5 }] })).toMatch(/the cell has 0.75 of its line/);
    expect(judge({ visits: [[1, 0], [0, 0]] })).toMatch(/the draws made/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['draws-over-the-table'];
  const frames = [{ turn: 'column', row: 0, col: 1, share: 0.75 }, { turn: 'row', row: 1, col: 1, share: 0.4 }];
  it('is one frame a draw, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], turn: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the table and the walk so far, and says each draw in words', () => {
    const input = { table: [[1, 3], [0, 2]], row: 0, col: 0 };
    expect(view.svg(input, frames, 1).match(/data-cell/g)).toHaveLength(4);
    expect(view.svg(input, frames, 1).match(/fill-green-600/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9)).toMatch(/points="255.00,65.00 385.00,65.00 385.00,195.00"/);
    expect(view.svg({ table: [['<b>', 1], 'x'], row: '<i>' }, frames, 2)).not.toMatch(/<b>|<i>|NaN|Infinity/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 1, 'step')).toBe('Draw 1 of 2: a new column, to row 0, column 1, which has 75.00 % of its line.');
    expect(view.caption(frames, 2, 'step')).toBe('Draw 2 of 2: a new row, to row 1, column 1, which has 40.00 % of its line.');
    expect(view.caption([], 0, 'step')).toBe('No draw made yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 draws in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));

  it('draws one value from what the other leaves open', () => {
    expect(bell(0, 0.3)).toBeCloseTo(0, 15);
    expect(bell(1 - Math.exp(-2), 0.5)).toBeCloseTo(-2, 14);
    expect(given(2, 0.6, 1)).toBeCloseTo(2, 14);
    expect(given(5, 0, -1)).toBe(-1);
    const p = new Pairs();
    expect(p.correlation).toBe(0);
    for (const [x, y] of [[1, 3], [2, 1], [3, 2]]) p.add(x, y);
    expect(p.correlation).toBeCloseTo(-0.5, 14);
  });

  it('has the bond that was set and keeps its square from round to round', () => {
    for (const rho of [0.9, 0, -0.95]) {
      const run = trace(kernel, { ...base, rho }, 3);
      expect(run.draws).toBe(80000);
      expect(run.evals).toBe(40000);
      // the largest miss of 300 seeds was 0.018 for the bond and 0.021 for its square
      expect(Math.abs(run.result.bond - rho)).toBeLessThan(0.03);
      expect(Math.abs(run.result.memory - rho * rho)).toBeLessThan(0.03);
    }
  });
});
