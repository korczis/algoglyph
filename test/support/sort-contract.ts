// The contract suite every elementary sort's package test runs (algorithms/<id>/tests/<id>.test.ts):
// the script read from algorithm.rhai on every run (so a broken run() fails here) against its
// reference cases, the independent oracle on seeded inputs with negative and repeated keys, its
// precondition and runtime limit, its trace adapter, doctored outputs and planted mutations (the
// exercises' own broken variants and the walk's edit). What only one sort can say is the package
// test's own; nothing here knows a package.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { evaluate, mutate, type Contract, type Evaluation } from '../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../src/contract/registry.mjs';
import { testClient } from './lab';
import { ints, run } from './package';

type Out = Record<string, any>;
type Case = { id: string; input: { keys: number[] }; expect: Record<string, unknown> };
export type Planted = { name: string; mutations: { find: string; replace: string }[]; input: { keys: number[] }; violates: string[] };

export interface SortSuite {
  /** The package folder (algorithms/<id>). */
  dir: string;
  id: string;
  /** The oracle's own prediction of every count and row. */
  predict: (keys: readonly number[]) => Out;
  /** The counts compared with the prediction on seeded inputs. */
  counts: string[];
  /** The package's declared key limit. */
  max: number;
  /** Doctored outputs of the reference request and the exact properties the oracle must name. */
  doctored: { name: string; edit: (good: Out) => Out; names: string[] }[];
  /** Mutations a reader could plausibly make, beyond the exercises'. */
  planted: Planted[];
}

export interface Loaded {
  source: () => string;
  contract: Contract;
  cases: Case[];
  judged: (src: string, input: unknown) => Promise<Evaluation>;
}

/** The package's files and a judge that runs a source in the lab runtime under its contract. */
export function load(dir: string): Loaded {
  const text = (p: string) => readFileSync(resolve(dir, p), 'utf8');
  const contract = JSON.parse(text('contract.json')) as Contract;
  const lab = testClient();
  return {
    source: () => text('algorithm.rhai'),
    contract,
    cases: JSON.parse(text('cases.json')).cases as Case[],
    judged: (src, input) => evaluate(lab, contract, src, input),
  };
}

/** Register the shared contract tests of one sort inside the caller's describe(). */
export function sortContractSuite(s: SortSuite): Loaded {
  const l = load(s.dir);
  const { source, contract, cases, judged } = l;
  const oracle = ORACLES[contract.registry.oracle];
  const PROPS = contract.registry.properties;
  const validator = contract.registry.validators[0];
  const adapter = ADAPTERS[contract.registry.adapter];

  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the reference answer and the oracle holds`, async () => {
      expect(oracle.caseError(c)).toBeNull();
      const e = await judged(source(), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(s.predict(c.input.keys).steps.length);
    });
  }

  it('reports what the oracle predicts on seeded inputs, negative and repeated keys included', async () => {
    for (const [n, max, seed] of [[s.max, 1000, 3], [s.max, 4, 7], [40, 40, 11], [2, 2, 1], [97, 9, 5]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const p = s.predict(keys);
      expect(Object.fromEntries(s.counts.map((k) => [k, e.output![k]]))).toEqual(Object.fromEntries(s.counts.map((k) => [k, p[k]])));
      expect(e.output!.steps).toEqual(p.steps);
    }
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: s.max + 1 }, (_, i) => i) })).toEqual([validator]);
    expect(pre({ keys: [1, 2.5] })).toEqual([validator]);
    expect(pre({ keys: 'abc' })).toEqual([validator]);
    expect(pre({})).toEqual([validator]);
    expect(pre({ keys: Array.from({ length: s.max }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run(s.id, { keys: Array.from({ length: s.max + 1 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', async () => {
    const rows = ((await judged(source(), contract.declarations.pedagogy.exercises[1].input)).output as Out).steps as Out[];
    expect(adapter.frames(rows)).toHaveLength(rows.length);
    const field = Object.keys(rows[0]).find((k) => Number.isInteger(rows[0][k]))!;
    expect(() => adapter.frames([{ ...rows[0], [field]: String(rows[0][field]) }])).toThrow(new RegExp(field));
    expect(() => adapter.frames([{ ...rows[0], [field]: undefined }])).toThrow(new RegExp(field));
    expect(() => adapter.frames('steps')).toThrow(/not a list/);
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Out;
    const named = (out: Out) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    for (const d of s.doctored) expect(named(d.edit(good)), d.name).toEqual(d.names);
    expect(named({ ...good, steps: good.steps.slice(1) })).toContain(PROPS.at(-1));
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
    expect(named({ ...good, sorted: good.sorted.slice(1) })).toEqual(['sorted-is-permutation', 'agrees-with-reference-sort']);
  });

  it('the walk edit on the reference request is named by the oracle, and a lying check() does not hide it', async () => {
    const walk = contract.declarations.contract.walk!;
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const e = await judged(mutate(source(), [walk.edit]), input);
    expect(e.status, e.message ?? '').toBe('ok');
    expect(e.verdict!.violations.map((v) => v.property)).toContain(walk.editViolates);
    const lie = contract.declarations.pedagogy.exercises.find((x) => x.id === 'check-lies')!;
    const l2 = await judged(mutate(source(), lie.mutations!), lie.input);
    expect(l2.ownCheck).toBe(true);
    expect(l2.verdict!.violations.map((v) => v.property)).toEqual(expect.arrayContaining(walk.lieViolates));
  });

  const planted: Planted[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input as { keys: number[] }, violates: x.violates! })),
    ...s.planted,
  ];
  for (const m of planted) {
    it(`a planted mutation is named by the oracle: ${m.name}`, async () => {
      const e = await judged(mutate(source(), m.mutations), m.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict!.ok).toBe(false);
      expect(e.verdict!.violations.map((v) => v.property)).toEqual(expect.arrayContaining(m.violates));
    });
  }

  it('every exercise without a mutation runs clean: the prediction it asks for is the oracle\'s', async () => {
    for (const x of contract.declarations.pedagogy.exercises.filter((y) => !y.mutations?.length)) {
      const e = await judged(source(), x.input);
      expect(e.verdict, x.id).toEqual({ ok: true, violations: [] });
    }
  });
  return l;
}

/** Inversions counted pair by pair: a third method beside the oracle's Fenwick tree and the Rhai. */
export const pairInversions = (a: readonly number[]) => a.reduce((s, x, i) => s + a.slice(i + 1).filter((y) => y < x).length, 0);
