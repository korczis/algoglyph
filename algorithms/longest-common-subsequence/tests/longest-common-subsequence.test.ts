// The LCS package against oracles of its own: brute force (the longest subsequence of a that is
// one of b), the reference cases (a two-row programme and a traceback written apart from the
// script), the independent contract oracle (the table and the traceback replayed, the cells
// recounted), and planted mutations of the script that the oracle must name. The script is read
// from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { chars, isSubsequence, lcsLength, matchingCells } from '../../../src/contract/longest-common-subsequence.mjs';
import { view } from '../../../src/contract/views/lcs-traceback';
import { testClient } from '../../../test/support/lab';
import { ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { a: string; b: string }; expect: Record<string, unknown> }[];
const oracle = ORACLES['lcs-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

const isSub = (s: string, t: string) => { let i = 0; for (const c of t) if (c === s[i]) i++; return i === s.length; };
const brute = (a: string, b: string) => {
  let best = 0;
  for (let m = 0; m < 1 << a.length; m++) {
    const s = [...a].filter((_, i) => m & (1 << i)).join('');
    if (s.length > best && isSub(s, b)) best = s.length;
  }
  return best;
};
const word = (n: number, seed: number, alphabet = 'ACGT') => ints(n, 1 << 16, seed).map((k) => alphabet[k % alphabet.length]).join('');

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('longest-common-subsequence (algorithm.rhai)', () => {
  it('has the length brute force finds, and returns a common subsequence of it', async () => {
    for (const [a, b] of [['ABCBDAB', 'BDCABA'], ['AGGTAB', 'GXTXAYB'], ['abc', 'def'], ['banana', 'atana']]) {
      const r = await run('longest-common-subsequence', { a, b });
      expect(r.length).toBe(brute(a, b));
      expect((r.lcs as string).length).toBe(r.length);
      expect(isSub(r.lcs as string, a) && isSub(r.lcs as string, b)).toBe(true);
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
      expect(e.frames[0]).toEqual({ step: 1, row: chars(c.input.a).length, column: chars(c.input.b).length });
    });
  }

  it('the reference programme agrees with brute force, and the script with the reference on seeded strings', async () => {
    for (let seed = 1; seed <= 12; seed++) {
      const a = word(1 + (seed % 10), seed, 'ABC');
      const b = word(2 + (seed % 7), seed + 100, 'ABC');
      expect(lcsLength(a, b)).toBe(brute(a, b));
    }
    for (const [m, n, seed] of [[64, 64, 3], [64, 1, 5], [40, 17, 9], [12, 30, 2]]) {
      const input = { a: word(m, seed), b: word(n, seed + 50) };
      const e = await judged(source(), input);
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.output!.length).toBe(lcsLength(input.a, input.b));
      expect(e.output!.matching_cells).toBe(matchingCells(input.a, input.b));
    }
    expect(isSubsequence(chars('ace'), chars('abcde'))).toBe(true);
    expect(isSubsequence(chars('aec'), chars('abcde'))).toBe(false);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    const long = 'x'.repeat(65);
    expect(pre({ a: long, b: 'x' })).toEqual(['lcs-strings-at-most-64']);
    expect(pre({ a: 'x', b: long })).toEqual(['lcs-strings-at-most-64']);
    expect(pre({ a: 1, b: 'x' })).toEqual(['lcs-strings-at-most-64']);
    expect(pre({ a: 'x' })).toEqual(['lcs-strings-at-most-64']);
    expect(pre({ a: 'ž'.repeat(64), b: '' })).toEqual([]);
    expect((await judged(source(), { a: long, b: 'x' })).status).toBe('precondition');
    await expect(run('longest-common-subsequence', { a: long, b: 'x' })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped step instead of drawing it', () => {
    expect(() => ADAPTERS['lcs-traceback'].frames([[1, '2']])).toThrow(/two integers/);
    expect(() => ADAPTERS['lcs-traceback'].frames([{ row: 1, column: 2 }])).toThrow(/not a cell/);
    expect(() => ADAPTERS['lcs-traceback'].frames('path')).toThrow(/not a list/);
  });

  it('the contract view draws the cells reached so far and captions each step in words', async () => {
    const input = { a: 'ABCB', b: 'BDCB' };
    const frames = ADAPTERS['lcs-traceback'].frames((await run('longest-common-subsequence', input)).path);
    const svg = view.svg(input, frames, 2);
    expect(svg.match(/data-traceback="/g)).toHaveLength(2);
    expect(svg).toContain('fill-green-600');
    expect(view.svg(undefined, [], 0)).not.toContain('data-traceback');
    expect(view.caption(frames, 0, 'run')).toMatch(/^\d+ traceback cells, 3 diagonal steps taking a character\.$/);
    expect(view.caption(frames.slice(0, 1), 0, 'run')).toBe('1 traceback cell, 0 diagonal steps taking a character.');
    expect(view.caption(frames, 1, 'step')).toMatch(/cell row 4, column 4, the corner/);
    expect(view.caption(frames, 2, 'step')).toMatch(/diagonal step that takes a character/);
    const left = [{ step: 1, row: 1, column: 2 }, { step: 2, row: 1, column: 1 }];
    expect(view.caption(left, 2, 'step')).toMatch(/towards the larger neighbour/);
    expect(view.caption(left.slice(0, 2), 2, 'run')).toBe('2 traceback cells, 0 diagonal steps taking a character.');
    expect(view.caption([{ step: 1, row: 1, column: 1 }, { step: 2, row: 0, column: 0 }], 2, 'run')).toBe('2 traceback cells, 1 diagonal step taking a character.');
    expect(view.caption([], 0, 'step')).toBe('No traceback step yet.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { a: 'ABCBDAB', b: 'BDCABA' };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>, props = PROPS) => oracle.judge(input, out, props).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, length: 5 })).toEqual(['lcs-length-matches-reference', 'lcs-witness-is-common', 'lcs-table-replays']);
    expect(named({ ...good, lcs: 'BCAB' })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, lcs: 'BCBB' })).toEqual(['lcs-witness-is-common', 'lcs-path-replays']);
    expect(named({ ...good, lcs: 'ABBA' })).toEqual(['lcs-witness-is-common', 'lcs-path-replays']);
    expect(named({ ...good, lcs: 7 })).toEqual(['lcs-witness-is-common', 'lcs-path-replays']);
    const cell = good.table.map((r: number[], i: number) => (i === 3 ? r.map((v, j) => (j === 2 ? v + 1 : v)) : r));
    expect(named({ ...good, table: cell })).toEqual(expect.arrayContaining(['lcs-table-replays']));
    expect(named({ ...good, table: good.table.slice(1) })).toEqual(expect.arrayContaining(['lcs-table-replays']));
    expect(named({ ...good, table: good.table.map((r: number[]) => r.slice(1)) })).toEqual(expect.arrayContaining(['lcs-table-replays']));
    const corner = good.table.map((r: number[]) => [...r]);
    corner[7][6] = 4;
    expect(named({ ...good, table: corner, length: 3 })).toEqual(expect.arrayContaining(['lcs-length-matches-reference', 'lcs-table-replays']));
    expect(named({ ...good, path: [] })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, path: [[7, 6.5]] })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, path: [[6, 6], ...good.path.slice(1)] })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, path: good.path.slice(0, -1) })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, path: [...good.path, [0, 0]] })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, path: good.path.map((p: number[], i: number) => (i === 2 ? [p[0], p[1] - 1] : p)) })).toEqual(['lcs-path-replays']);
    expect(named({ ...good, cells: 41 })).toEqual(['lcs-cells-counted']);
    expect(named({ ...good, matching_cells: 11 })).toEqual(['lcs-cells-counted']);
    expect(named({ ...good, table: undefined, path: [[7, 6], [6, 5]] })).toEqual(['lcs-table-replays', 'lcs-path-replays']);
    expect(oracle.judge(input, good, ['no-such-property']).violations[0].message).toBe('no such property');
    expect(oracle.judge(input, null, ['lcs-cells-counted']).ok).toBe(false);
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'clrs-example')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/reference programme finds 4/);
    expect(oracle.caseError({ ...c, input: { a: 1, b: 'x' } })).toMatch(/no valid strings/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, lcs: 'ABBA' } })).toMatch(/not a common subsequence/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, matching_cells: 1 } })).toMatch(/strings have 12/);
    expect(oracle.caseError({ ...c, expect: { length: 4 } })).toBeNull();
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, lcs: 'BDAB' })).toMatch(/lcs/);
    expect(oracle.matchesCase(c, { ...out, length: 3 })).toMatch(/length/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: { a: 'ABCBDAB', b: 'BDCABA' },
      violates: [contract.declarations.contract.walk!.editViolates] },
    { name: 'a match counted twice', mutations: [{ find: 'matches += 1;', replace: 'matches += 2;' }], input: { a: 'ab', b: 'ba' },
      violates: ['lcs-cells-counted'] },
    { name: 'a match takes two', mutations: [{ find: 'table[i][j] = table[i - 1][j - 1] + 1;', replace: 'table[i][j] = table[i - 1][j - 1] + 2;' }],
      input: { a: 'ab', b: 'ab' }, violates: ['lcs-length-matches-reference', 'lcs-witness-is-common', 'lcs-table-replays'] },
    { name: 'the traceback stops one step early', mutations: [{ find: 'while i > 0 && j > 0 {', replace: 'while i > 1 && j > 1 {' }],
      input: { a: 'ab', b: 'ab' }, violates: ['lcs-witness-is-common', 'lcs-path-replays'] },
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
