// The n-queens package against oracles of its own: the published counts (OEIS A000170), the
// reference cases (a recursive reference search, apart from the script's row loop), the
// independent contract oracle (the first solution checked for attacks, the placements replayed,
// the identities of tries and backtracks), and planted mutations of the script that the oracle
// must name. The script is read from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { attackError, KNOWN, reference } from '../../../src/contract/n-queens.mjs';
import { view } from '../../../src/contract/views/queens-rows';
import { testClient } from '../../../test/support/lab';
import { run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { n: number }; expect: Record<string, unknown> }[];
const oracle = ORACLES['queens-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('n-queens (algorithm.rhai)', () => {
  it('counts 1, 0, 0, 2, 10, 4, 40, 92, 352 solutions for n = 1 … 9', async () => {
    const want = [1, 0, 0, 2, 10, 4, 40, 92, 352];
    for (let n = 1; n <= 9; n++) expect((await run('n-queens', { n })).solutions).toBe(want[n - 1]);
  });

  it('places its first solution with no two queens attacking', async () => {
    const q = (await run('n-queens', { n: 8 })).first as number[];
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
      expect(q[i]).not.toBe(q[j]);
      expect(Math.abs(q[i] - q[j])).not.toBe(j - i);
    }
  });

  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the reference answer and the oracle holds`, async () => {
      const e = await judged(source(), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.n);
    });
  }

  it('reports what the reference search reports on every board, 9 × 9 included, and the identities hold', async () => {
    for (let n = 1; n <= 9; n++) {
      const e = await judged(source(), { n });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const ref = reference(n);
      const o = e.output!;
      expect({ s: o.solutions, p: o.placements, t: o.tries, b: o.backtracks, f: o.first, on: o.placed_on, by: o.placed_by_row })
        .toEqual({ s: ref.solutions, p: ref.placements, t: ref.tries, b: ref.backtracks, f: ref.first, on: ref.placed_on, by: ref.placed_by_row });
      expect(ref.solutions).toBe(KNOWN[n - 1]);
      expect(ref.tries).toBe(n * (1 + ref.placements - ref.solutions));
    }
    expect(reference(0)).toMatchObject({ solutions: 0, tries: 0, first: [] });
  });

  it('the attack check names each kind of attack', () => {
    expect(attackError([1, 3, 0, 2], 4)).toBeNull();
    expect(attackError([1, 3, 0], 4)).toMatch(/each of 4 rows/);
    expect(attackError('1302', 4)).toMatch(/each of 4 rows/);
    expect(attackError([1, 3, 0, 4], 4)).toMatch(/off the board/);
    expect(attackError([1, 3, 0, 1.5], 4)).toMatch(/off the board/);
    expect(attackError([1, 3, 1, 2], 4)).toMatch(/share column 1/);
    expect(attackError([0, 1, 3, 2], 4)).toMatch(/share a diagonal/);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ n: 0 })).toEqual(['queens-n-from-1-to-9']);
    expect(pre({ n: 10 })).toEqual(['queens-n-from-1-to-9']);
    expect(pre({ n: 4.5 })).toEqual(['queens-n-from-1-to-9']);
    expect(pre({})).toEqual(['queens-n-from-1-to-9']);
    expect(pre({ n: 9 })).toEqual([]);
    expect((await judged(source(), { n: 10 })).status).toBe('precondition');
    await expect(run('n-queens', { n: 10 })).rejects.toThrow();
    await expect(run('n-queens', { n: 0 })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['queens-rows'].frames([1, '2'])).toThrow(/placed/);
    expect(() => ADAPTERS['queens-rows'].frames('placed_by_row')).toThrow(/not a list/);
    expect(ADAPTERS['queens-rows'].frames([4, 6])).toEqual([{ row: 1, placed: 4 }, { row: 2, placed: 6 }]);
  });

  it('the contract view draws one bar per shown row and captions each step in words', async () => {
    const frames = ADAPTERS['queens-rows'].frames((await run('n-queens', { n: 4 })).placed_by_row);
    const svg = view.svg({ n: 4 }, frames, 3);
    expect(svg.match(/data-queens-row="/g)).toHaveLength(3);
    expect(svg).toContain('aria-label="Queens placed per row"');
    expect(view.svg({}, [], 0)).not.toContain('data-queens-row');
    expect(view.caption(frames, 0, 'run')).toBe('4 rows in the trace the script emitted; the last row\'s queens are the solutions.');
    expect(view.caption(frames, 4, 'step')).toBe('Row 4 of 4: the search placed 2 queens in it');
    expect(view.caption([{ row: 1, placed: 1 }], 1, 'step')).toBe('Row 1 of 1: the search placed 1 queen in it');
    expect(view.caption([{ row: 1, placed: 1 }], 1, 'run')).toMatch(/^1 row in the trace/);
    expect(view.caption([], 0, 'step')).toBe('No row yet.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { n: 6 };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>, props = PROPS) => oracle.judge(input, out, props).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, solutions: 5 })).toEqual(['queens-count-matches-known', 'queens-placements-replay', 'queens-tries-and-backtracks']);
    expect(named({ ...good, first: [3, 5, 2, 0, 1, 4] })).toEqual(['queens-first-is-first-solution', 'queens-board-shows-first']);
    expect(named({ ...good, first: [4, 2, 0, 5, 3, 1] })).toEqual(['queens-first-is-first-solution', 'queens-board-shows-first']);
    expect(named({ ...good, board: good.board.slice(1) })).toEqual(['queens-board-shows-first']);
    expect(named({ ...good, board: good.board.map((r: number[]) => r.slice(1)) })).toEqual(['queens-board-shows-first']);
    expect(named({ ...good, board: good.board.map((r: number[], i: number) => (i === 0 ? r.map(() => 0) : r)) })).toEqual(['queens-board-shows-first']);
    // a mirror-symmetric board: reversing each row of placed_on changes nothing, so a square is moved instead
    expect(named({ ...good, placed_on: good.placed_on.map((r: number[], i: number) => (i === 2 ? [r[0] + 1, r[1] - 1, ...r.slice(2)] : r)) })).toEqual(['queens-placements-replay']);
    expect(named({ ...good, placed_by_row: [...good.placed_by_row].reverse() })).toEqual(['queens-placements-replay']);
    expect(named({ ...good, placements: good.placements + 1 })).toEqual(['queens-placements-replay', 'queens-tries-and-backtracks']);
    expect(named({ ...good, tries: good.tries - 1 })).toEqual(['queens-tries-and-backtracks']);
    expect(named({ ...good, backtracks: good.backtracks + 1 })).toEqual(['queens-tries-and-backtracks']);
    expect(oracle.judge({ n: 3 }, { ...good, first: [0, 2, 1] }, ['queens-first-is-first-solution']).violations[0].message).toMatch(/has no solution/);
    expect(oracle.judge({ n: 3 }, { first: [] }, ['queens-first-is-first-solution']).ok).toBe(true);
    expect(oracle.judge(input, { ...good, placed_on: undefined, placed_by_row: undefined }, ['queens-placements-replay']).ok).toBe(false);
    expect(oracle.judge(input, { ...good, placed_on: good.placed_on, placed_by_row: undefined }, ['queens-placements-replay']).ok).toBe(false);
    expect(oracle.judge(input, good, ['no-such-property']).violations[0].message).toBe('no such property');
    expect(oracle.judge(input, null, ['queens-count-matches-known']).ok).toBe(false);
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'board-six')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/OEIS A000170 gives 4/);
    expect(oracle.caseError({ ...c, input: { n: 10 } })).toMatch(/no valid n/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, tries: 1 } })).toMatch(/reference search makes 894/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, first: [1, 3, 5, 0, 4, 2] } })).toMatch(/expects first/);
    expect(oracle.caseError({ ...c, expect: { solutions: 4 } })).toBeNull();
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, backtracks: 0 })).toMatch(/backtracks/);
    expect(oracle.matchesCase(c, { ...out, first: [] })).toMatch(/first/);
    expect(oracle.matchesCase({ ...c, expect: { solutions: 4 } }, out)).toBeNull();
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: { n: 8 },
      violates: [contract.declarations.contract.walk!.editViolates, ...contract.declarations.contract.walk!.lieViolates] },
    { name: 'a try counted twice', mutations: [{ find: 'tries += 1;', replace: 'tries += 2;' }], input: { n: 5 },
      violates: ['queens-tries-and-backtracks'] },
    { name: 'the first solution kept as the last', mutations: [{ find: 'if first.len() == 0 {', replace: 'if true {' }], input: { n: 5 },
      violates: ['queens-first-is-first-solution'] },
    { name: 'the last column never tried', mutations: [{ find: 'while c < n {', replace: 'while c < n - 1 {' }], input: { n: 6 },
      violates: ['queens-count-matches-known', 'queens-placements-replay'] },
  ];
  for (const m of planted) {
    it(`a planted mutation is named by the oracle: ${m.name}`, async () => {
      const e = await judged(mutate(source(), m.mutations), m.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict!.ok).toBe(false);
      expect(e.verdict!.violations.map((v) => v.property)).toEqual(expect.arrayContaining(m.violates));
    });
  }
});
