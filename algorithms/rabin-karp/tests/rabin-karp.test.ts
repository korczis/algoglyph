// Rabin–Karp's package against oracles of its own: a naive scan of every shift, the reference
// cases (every hash recomputed by Horner's rule over BigInt, apart from the script), the
// independent contract oracle, the n + m update count, and planted mutations of the script that the
// oracle must name. The script is read from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { codes, horner, naiveMatches, reference } from '../../../src/contract/rabin-karp.mjs';
import { view } from '../../../src/contract/views/rabin-karp-hits';
import { testClient } from '../../../test/support/lab';
import { ints, run } from '../../../test/support/package';

const naive = (text: string, p: string) => Array.from({ length: Math.max(0, text.length - p.length + 1) }, (_, i) => i).filter((i) => text.startsWith(p, i));

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { text: string; pattern: string; radix: number; modulus: number };
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Req; expect: Record<string, unknown> }[];
const oracle = ORACLES['rabin-karp-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();
const EX: Req = { text: 'it has not been easy, but it has been worth it: we have been here before', pattern: 'been', radix: 256, modulus: 13 };

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('rabin-karp (algorithm.rhai)', () => {
  it('finds every match a naive scan finds', async () => {
    for (const [t, pattern] of [['abababcabababcababcababababc', 'ababc'], ['aaaaaa', 'aa'], ['the cat sat', 'dog'], ['abc', 'abc']]) {
      const r = await run('rabin-karp', { text: t, pattern, modulus: 101, radix: 256 });
      expect(r.matches).toEqual(naive(t, pattern));
      expect(r.count).toBe(naive(t, pattern).length);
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
      expect(e.frames).toHaveLength(c.expect.hash_hits as number);
    });
  }

  it('reports what the reference reports on seeded texts, collisions and every radix included', async () => {
    for (const [n, m, alphabet, radix, modulus, seed] of [[2048, 3, 2, 256, 7, 3], [500, 8, 4, 2, 13, 7], [300, 64, 1, 1024, 1000003, 11], [40, 5, 3, 31, 2, 1]]) {
      const t = ints(n, alphabet, seed).map((k) => 'acgt'[k]).join('');
      const p = t.slice(n >> 1, (n >> 1) + m);
      const input = { text: t, pattern: p, radix, modulus };
      const e = await judged(source(), input);
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const { n: _n, m: _m, ...ref } = reference(input);
      const out = e.output!;
      expect(Object.fromEntries(Object.keys(ref).map((k) => [k, out[k]]))).toEqual(ref);
      expect(out.hash_updates).toBe(n + m);
    }
  });

  it('hashes by code points: Horner over BigInt agrees with a direct sum of powers', () => {
    expect(codes('až')).toEqual([97, 382]);
    const w = [104, 105, 382];
    expect(horner(w, 256, 1000003)).toBe(Number((104n * 256n ** 2n + 105n * 256n + 382n) % 1000003n));
    expect(naiveMatches('kůň kůň', 'kůň')).toEqual([0, 4]);
  });

  it('refuses what its precondition and its runtime limits refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.message);
    expect(pre(EX)).toEqual([]);
    expect(pre({ ...EX, text: 0 })).toEqual(['text must be a string']);
    expect(pre({ ...EX, pattern: 7 })).toEqual(['pattern must be a string']);
    expect(pre({ ...EX, radix: 1 })).toEqual(['radix must be an integer from 2 to 1024']);
    expect(pre({ ...EX, radix: 1025 })).toEqual(['radix must be an integer from 2 to 1024']);
    expect(pre({ ...EX, modulus: 1.5 })).toEqual(['modulus must be an integer from 2 to 1000003']);
    expect(pre({ ...EX, modulus: 1000004 })).toEqual(['modulus must be an integer from 2 to 1000003']);
    expect(pre({ ...EX, text: 'x'.repeat(2049) })).toEqual(['text has 2049 characters, at most 2048']);
    expect(pre({ ...EX, pattern: '' })).toEqual(['pattern has 0 characters, it needs 1 to 64']);
    expect(pre({ ...EX, pattern: 'y'.repeat(65) })).toEqual(['pattern has 65 characters, it needs 1 to 64']);
    expect(pre({ ...EX, text: 'ž'.repeat(2048), pattern: 'ž'.repeat(64) })).toEqual([]);
    expect(pre(undefined)).toEqual(['text must be a string']);
    expect((await judged(source(), { ...EX, pattern: '' })).status).toBe('precondition');
    await expect(run('rabin-karp', { ...EX, pattern: '' })).rejects.toThrow();
    await expect(run('rabin-karp', { ...EX, text: 'x'.repeat(2049) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['rabin-karp-hits'].frames([{ at: 1, hash: 2, comparisons: 1, matched: 'yes' }])).toThrow(/matched/);
    expect(() => ADAPTERS['rabin-karp-hits'].frames('hits')).toThrow(/not a list/);
    expect(ADAPTERS['rabin-karp-hits'].frames([{ at: 1, hash: 2, comparisons: 1, matched: false }]))
      .toEqual([{ step: 1, at: 1, hash: 2, comparisons: 1, matched: false }]);
  });

  it('the contract view draws one row per shown hit and captions each step in words', async () => {
    const frames = ADAPTERS['rabin-karp-hits'].frames((await run('rabin-karp', EX)).hits);
    const svg = view.svg(EX, frames, 3);
    expect(svg.match(/data-hit="/g)).toHaveLength(3);
    expect(svg).toContain('data-matched="false"');
    expect(svg).toContain('data-matched="true"');
    expect(view.svg({}, [], 0)).not.toContain('data-hit');
    expect(view.caption(frames, 0, 'run')).toBe('4 hash hits in the trace the script emitted.');
    expect(view.caption(frames, 1, 'step')).toMatch(/^Hit 1 of 4: the window at \d+ hashes to \d+, \d+ comparisons?, (a match|spurious)$/);
    expect(frames.map((_f, i) => view.caption(frames, i + 1, 'step')).join(' ')).toMatch(/spurious.*a match|a match.*spurious/);
    expect(view.caption([], 0, 'step')).toBe('No hash hit yet.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 hash hit in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const good = (await judged(source(), EX)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(EX, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, matches: [11, 33] })).toEqual(['rabin-karp-matches-naive']);
    expect(named({ ...good, count: 2 })).toEqual(['rabin-karp-matches-naive']);
    expect(named({ ...good, pattern_hash: good.pattern_hash + 1 })).toEqual(['rabin-karp-hashes-are-horner']);
    expect(named({ ...good, window_hashes: good.window_hashes.slice(1) })).toEqual(['rabin-karp-hashes-are-horner']);
    expect(named({ ...good, window_hashes: undefined })).toEqual(['rabin-karp-hashes-are-horner']);
    expect(named({ ...good, window_hashes: good.window_hashes.map((h: number, i: number) => (i === 5 ? h + 1 : h)) })).toEqual(['rabin-karp-hashes-are-horner']);
    const hit = (k: string, v: unknown) => ({ ...good, hits: good.hits.map((r: Record<string, unknown>, i: number) => (i === 0 ? { ...r, [k]: v } : r)) });
    expect(named(hit('matched', 'no'))).toEqual(['rabin-karp-hits-replay']);
    expect(named(hit('at', good.hits[0].at + 1))).toEqual(['rabin-karp-hits-replay']);
    expect(named(hit('hash', good.hits[0].hash + 1))).toEqual(['rabin-karp-hits-replay']);
    expect(named(hit('matched', !good.hits[0].matched))).toEqual(['rabin-karp-hits-replay']);
    expect(named(hit('comparisons', good.hits[0].comparisons + 1))).toEqual(['rabin-karp-hits-replay']);
    expect(named({ ...good, hits: good.hits.slice(1) })).toEqual(['rabin-karp-hits-replay']);
    expect(named({ ...good, hits: undefined })).toEqual(['rabin-karp-hits-replay']);
    expect(named({ ...good, hash_hits: 9 })).toEqual(['rabin-karp-hits-replay']);
    expect(named({ ...good, spurious: 0 })).toEqual(['rabin-karp-hits-replay']);
    expect(named({ ...good, comparisons: good.comparisons + 1 })).toEqual(['rabin-karp-hits-replay']);
    expect(named({ ...good, hash_updates: good.hash_updates - 1 })).toEqual(['rabin-karp-updates-are-n-plus-m']);
    expect(named({ ...good, m: 3 })).toEqual(['rabin-karp-updates-are-n-plus-m']);
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/expects matches/);
    expect(oracle.caseError({ ...c, input: { ...c.input, radix: 1 } })).toMatch(/no valid request/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, spurious: 0 } })).toMatch(/expects spurious 0, the reference gives 1/);
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, matches: [] })).toMatch(/matches/);
    expect(oracle.matchesCase(c, { ...out, hash_hits: 0 })).toMatch(/hash_hits 0, expected 4/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: cases[0].input, violates: [contract.declarations.contract.walk!.editViolates] },
    { name: 'the leaving character weighed one power too low', mutations: [{ find: 'for i in 1..m {', replace: 'for i in 2..m {' }],
      input: { ...EX, modulus: 1000003 }, violates: ['rabin-karp-hashes-are-horner', 'rabin-karp-matches-naive'] },
    { name: 'a match reported one shift late', mutations: [{ find: 'matches.push(s);', replace: 'matches.push(s + 1);' }], input: EX,
      violates: ['rabin-karp-matches-naive'] },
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
