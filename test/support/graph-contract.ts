// The contract suite the graph searches share (depth-first search, connected components, bridges,
// articulation points, breadth-first search on a grid): the script read from algorithm.rhai on every
// run against its reference cases, the independent oracle on seeded requests and at the declared
// bounds, its refusals, the exercises' broken variants, doctored answers, and its trace drawn step by
// step. What only one search can say is the package test's own; nothing here knows a package.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { rng } from '../../scripts/lib/mcp-certificates-core.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract, type Evaluation } from '../../src/contract/run';
import { viewFor } from '../../src/contract/views';
import { testClient } from './lab';

export type Out = Record<string, any>;
type Case = { id: string; input: Out; expect: Out };

export interface GraphSuite {
  id: string;
  /** A seeded request, small enough that every shape of it turns up. */
  seeded: (seed: number) => Out;
  /** Requests at the declared bounds. */
  bounds: Out[];
  /** Answers of the script's example with one thing wrong, and exactly the properties that must name it. */
  doctored: { name: string; edit: (good: Out) => Out; names: string[] }[];
  /** What the picture shows after the last event of the script's example: a piece of the svg and how often. */
  drawn: [string, number][];
}

/** One run under the contract; the output is a script's, so its fields are read untyped. */
export type Ran = Omit<Evaluation, 'output'> & { output: Out | null };
export interface Loaded { contract: Contract; cases: Case[]; source: string; run: (input: unknown, src?: string) => Promise<Ran>; named: (input: Out, out: unknown) => string[] }

/** `m` random edges over `n` vertices, loops and repeated edges among them. */
export function randomEdges(n: number, m: number, seed: number): number[][] {
  const r = rng(seed), p = () => Math.floor(r() * n);
  return Array.from({ length: m }, () => [p(), p()]);
}
/** A path through all the vertices, walked over again until it has `m` edges: the deepest search there is. */
export const longPath = (n: number, m: number): number[][] => Array.from({ length: m }, (_, i) => [i % (n - 1), (i % (n - 1)) + 1]);

export function graphContractSuite(s: GraphSuite): Loaded {
  const text = (f: string) => readFileSync(`algorithms/${s.id}/${f}`, 'utf8');
  const contract = JSON.parse(text('contract.json')) as Contract;
  const { cases, refused } = JSON.parse(text('cases.json')) as { cases: Case[]; refused: Case[] };
  const source = text('algorithm.rhai');
  const { registry, declarations: { pedagogy, contract: declared } } = contract;
  const oracle = ORACLES[registry.oracle], adapter = ADAPTERS[registry.adapter], view = viewFor(registry.adapter);
  const lab = testClient();
  const run = (input: unknown, src = source): Promise<Ran> => evaluate(lab, contract, src, input);
  const named = (input: Out, out: unknown) => oracle.judge(input, out, registry.properties).violations.map((v) => v.property);
  const holds = (e: Ran, what: string) => {
    expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], what).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
    expect(e.frames, what).toHaveLength(e.output!.events.length);
  };
  /** The request the page opens with: the script's own example. */
  const example = async (): Promise<Out> => {
    const env = await lab.ask({ op: 'eval', script: `${source}\nexample()`, scope: {} });
    if (!env.ok) throw new Error(env.error.message);
    return (env.result as { value: Out }).value;
  };

  it('answers every reference case, and the oracle refuses the opposite of each', async () => {
    for (const c of cases) {
      expect(oracle.caseError(c), c.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(c)), c.id).toBeTruthy();
      const e = await run(c.input);
      holds(e, c.id);
      expect(oracle.matchesCase(c, e.output), c.id).toBeNull();
    }
    expect(oracle.caseError({ ...cases[0], expect: {} })).toMatch(/must expect/);
    expect(oracle.caseError({ ...cases[0], input: {} })).toMatch(/precondition/);
  });

  it('holds on 150 seeded requests and at its bounds', async () => {
    for (let seed = 1; seed <= 150; seed++) holds(await run(s.seeded(seed)), `seed ${seed}`);
    for (const [i, input] of s.bounds.entries()) holds(await run(input), `bound ${i}`);
  }, 60_000);

  it('refuses each request its precondition refuses before the script runs', async () => {
    expect(refused.length).toBeGreaterThan(0);
    for (const input of [...refused.map((r) => r.input), null, 3, {}]) {
      expect(preconditionFailures(registry.validators, input), JSON.stringify(input)).toHaveLength(1);
      expect((await run(input)).status).toBe('precondition');
      expect(view.svg(input, [], 0)).toMatch(/^<p class="text-xs">This request is out of range/);
    }
  });

  for (const x of pedagogy.exercises) {
    it(`exercise ${x.id}: the oracle names exactly the properties it says`, async () => {
      const e = await run(x.input, mutate(source, x.mutations!));
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict!.violations.map((v) => v.property)).toEqual(x.violates);
      holds(await run(x.input), x.id);
    });
  }

  it('is caught in the browser walk\'s edit, by the script\'s own check too unless that lies', async () => {
    const walk = declared.walk!;
    const e = await run(await example(), mutate(source, [walk.edit]));
    expect(e.verdict!.violations.map((v) => v.property)).toContain(walk.editViolates);
    const lie = pedagogy.exercises.find((x) => x.id === 'check-lies')!;
    const lied = await run(lie.input, mutate(source, lie.mutations!));
    expect([lied.ownCheck, lied.verdict!.violations.map((v) => v.property)]).toEqual([true, expect.arrayContaining(walk.lieViolates)]);
    expect((await run(lie.input, mutate(source, lie.mutations!.slice(0, 1)))).ownCheck).toBe(false);
  });

  it('names the property each doctored answer breaks', async () => {
    const input = await example();
    const good = (await run(input)).output!;
    expect(named(input, good)).toEqual([]);
    for (const d of s.doctored) expect(named(input, d.edit(structuredClone(good))), d.name).toEqual(d.names);
    expect(named(input, { ...good, events: good.events.slice(1) })).toEqual([registry.properties.at(-1)]);
    expect(named(input, {})).toEqual(registry.properties);
  });

  it('draws and tells its trace step by step, and refuses a row that is not one', async () => {
    const input = await example();
    const { events } = (await run(input)).output!;
    const frames = adapter.frames(events);
    const field = Object.keys(events[0]).find((k) => Number.isInteger(events[0][k]))!;
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ event: 'jump' }])).toThrow(/unknown event/);
    expect(() => adapter.frames([{ ...events[0], [field]: '<b>' }])).toThrow(new RegExp(field));
    for (const c of cases) {
      const own = adapter.frames((await run(c.input)).output!.events);
      for (let k = 0; k <= own.length; k++) expect(view.svg(c.input, own, k), c.id).not.toMatch(/NaN|undefined|Infinity/);
    }
    frames.forEach((_, k) => {
      expect(view.svg(input, frames, k + 1)).toContain(`data-contract-shown="${k + 1}"`);
      expect(view.caption(frames, k + 1, 'step')).toMatch(new RegExp(`^Event ${k + 1} of ${frames.length}: (?!.*(NaN|undefined)).+\\.$`));
    });
    expect(view.caption(frames, 0, 'step')).toMatch(/^Before the first event: .+\.$/);
    expect([view.caption(frames, 0, 'run'), view.caption(frames.slice(0, 1), 0, 'run')]).toEqual([`${frames.length} events in the trace the script emitted.`, '1 event in the trace the script emitted.']);
    const last = view.svg(input, frames, frames.length);
    for (const [what, times] of s.drawn) expect(last.split(what).length - 1, what).toBe(times);
  });

  return { contract, cases, source, run, named };
}
