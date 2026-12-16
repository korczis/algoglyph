// The sieve's package against oracles of its own: trial division and π(10ⁿ) from the known
// sequence (A006880), the reference cases (trial division and the closed form of the crossings,
// apart from the script), the independent contract oracle, and planted mutations of the script that
// the oracle must name. The script is read from algorithm.rhai on every run, so a broken run()
// fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { crossingRows, predict, trialPrimes } from '../../../src/contract/sieve-of-eratosthenes.mjs';
import { view } from '../../../src/contract/views/sieve-crossings';
import { testClient } from '../../../test/support/lab';
import { run } from '../../../test/support/package';

const prime = (n: number) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { n: number }; expect: Record<string, unknown> }[];
const oracle = ORACLES['sieve-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('sieve-of-eratosthenes (algorithm.rhai)', () => {
  it('finds the primes trial division finds', async () => {
    const r = await run('sieve-of-eratosthenes', { n: 500 });
    expect(r.primes).toEqual(Array.from({ length: 501 }, (_, i) => i).filter(prime));
  });

  it('counts π(10ⁿ): 4, 25, 168, 1229, 9592', async () => {
    for (const [n, pi] of [[10, 4], [100, 25], [1000, 168], [10000, 1229], [100000, 9592]]) {
      expect((await run('sieve-of-eratosthenes', { n })).count).toBe(pi);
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
      expect(e.frames).toHaveLength(crossingRows(c.input.n).length);
    });
  }

  it('reports what trial division and the closed form predict, at every n up to 60 and at 5000 (the edited-source runtime stops a cell at 5,000,000 operations)', async () => {
    for (const n of [...Array.from({ length: 59 }, (_, i) => i + 2), 5_000]) {
      const e = await judged(source(), { n });
      expect(e.verdict, `n = ${n}`).toEqual({ ok: true, violations: [] });
      const p = predict(n);
      expect([e.output!.count, e.output!.crossings, e.output!.by_prime]).toEqual([p.count, p.crossings, p.rows]);
    }
    expect(trialPrimes(30)).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
    expect(crossingRows(30)).toEqual([{ prime: 2, crossed: 14 }, { prime: 3, crossed: 8 }, { prime: 5, crossed: 2 }]);
    expect(predict(200_000).count).toBe(17984);
  });

  it('refuses what its precondition and its runtime bounds refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    for (const bad of [{ n: 1 }, { n: 0 }, { n: 200_001 }, { n: 2.5 }, { n: '10' }, {}]) expect(pre(bad)).toEqual(['sieve-n-in-range']);
    expect(pre({ n: 2 })).toEqual([]);
    expect(pre({ n: 200_000 })).toEqual([]);
    expect((await judged(source(), { n: 1 })).status).toBe('precondition');
    await expect(run('sieve-of-eratosthenes', { n: 1 })).rejects.toThrow();
    await expect(run('sieve-of-eratosthenes', { n: 200_001 })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['sieve-crossings'].frames([{ prime: 2, crossed: '3' }])).toThrow(/crossed/);
    expect(() => ADAPTERS['sieve-crossings'].frames('by_prime')).toThrow(/not a list/);
    expect(ADAPTERS['sieve-crossings'].frames([{ prime: 2, crossed: 3 }])).toEqual([{ step: 1, prime: 2, crossed: 3 }]);
  });

  it('the contract view draws one bar per shown prime and captions each step in words', async () => {
    const frames = ADAPTERS['sieve-crossings'].frames((await run('sieve-of-eratosthenes', { n: 30 })).by_prime);
    const svg = view.svg({ n: 30 }, frames, 2);
    expect(svg.match(/data-prime="/g)).toHaveLength(2);
    expect(svg).toContain('aria-label="Sieve of Eratosthenes crossings per prime"');
    expect(view.svg({ n: 3 }, [], 0)).not.toContain('data-prime');
    expect(view.caption(frames, 0, 'run')).toBe('3 crossing primes in the trace the script emitted.');
    expect(view.caption(frames, 2, 'step')).toBe('Prime 2 of 3: 3 crosses 8 multiples from 9 on');
    expect(view.caption([{ step: 1, prime: 2, crossed: 1 }], 1, 'step')).toBe('Prime 1 of 1: 2 crosses 1 multiple from 4 on');
    expect(view.caption([], 0, 'step')).toBe('No prime has crossed yet.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 crossing prime in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { n: 100 };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, primes: [...good.primes, 101] })).toEqual(['sieve-primes-by-trial-division']);
    expect(named({ ...good, primes: good.primes.map((p: number) => (p === 91 ? 91 : p === 89 ? 91 : p)) })).toEqual(['sieve-primes-by-trial-division']);
    expect(named({ ...good, primes: undefined })).toEqual(['sieve-primes-by-trial-division']);
    expect(named({ ...good, count: 26 })).toEqual(['sieve-count-is-pi']);
    expect(named({ ...good, pi: good.pi.slice(1) })).toEqual(['sieve-pi-table']);
    expect(named({ ...good, pi: good.pi.map((v: number, x: number) => (x === 50 ? v + 1 : v)) })).toEqual(['sieve-pi-table']);
    expect(named({ ...good, crossings: good.crossings + 1 })).toEqual(['sieve-crossings-closed-form', 'sieve-crossing-rows']);
    const row = (i: number, patch: Record<string, unknown>) => good.by_prime.map((r: Record<string, number>, k: number) => (k === i ? { ...r, ...patch } : r));
    expect(named({ ...good, by_prime: row(1, { crossed: 9 }) })).toEqual(['sieve-crossing-rows']);
    expect(named({ ...good, by_prime: row(1, { prime: 5 }) })).toEqual(['sieve-crossing-rows']);
    expect(named({ ...good, by_prime: row(1, { prime: 'three' }) })).toEqual(['sieve-crossing-rows']);
    expect(named({ ...good, by_prime: good.by_prime.slice(1) })).toEqual(['sieve-crossing-rows']);
    expect(named({ ...good, by_prime: undefined })).toEqual(['sieve-crossing-rows']);
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'thirty')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/trial division finds 10/);
    expect(oracle.caseError({ ...c, input: { n: 1 } })).toMatch(/no valid n/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, crossings: 1 } })).toMatch(/closed form gives 24/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, primes: [2] } })).toMatch(/expects primes/);
    expect(oracle.caseError({ ...c, expect: { count: 10 } })).toBeNull();
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, count: 9 })).toMatch(/count 9/);
    expect(oracle.matchesCase(c, { ...out, crossings: 0 })).toMatch(/crossings/);
    expect(oracle.matchesCase(c, { ...out, primes: [] })).toMatch(/primes/);
    expect(oracle.matchesCase({ ...c, expect: { count: 10 } }, { count: 10 })).toBeNull();
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: { n: 100 },
      violates: [contract.declarations.contract.walk!.editViolates] },
    { name: 'a crossing counted twice', mutations: [{ find: 'crossed += 1;', replace: 'crossed += 2;' }], input: { n: 30 },
      violates: ['sieve-crossings-closed-form', 'sieve-crossing-rows'] },
    { name: 'a prime that crosses nothing reported too', mutations: [{ find: 'if crossed > 0 {', replace: 'if crossed >= 0 {' }], input: { n: 30 },
      violates: ['sieve-crossing-rows'] },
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
