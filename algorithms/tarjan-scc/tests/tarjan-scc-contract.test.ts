// The Algorithm Contract of the strong components (ADR 0031) against the script read from disk, run in
// the lab module (the Rust runtime in wasm) as the IDE runs it: seeded graphs, the bounds, the broken
// variants of the exercises, corrupted answers, the oracle against every small graph, and the trace view.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, predictStrongComponents, randomDigraph } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { documentedComponents, type LowLinkFrame } from '../../../src/contract/tarjan-scc.mjs';
import { viewFor } from '../../../src/contract/views';
import { linksAt } from '../../../src/contract/views/low-link-events';
import { makeGraph } from '../../../src/engines/graph/graph';
import { trace } from '../../../src/engines/graph/trace';
import { kernel, type SccResult } from '../../../src/kernels/graph/tarjan-scc';
import { testClient } from '../../../test/support/lab';

type Graph = { vertices: number; edges: number[][] };
type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/tarjan-scc/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Graph; expect: Out }[];
const props = contract.registry.properties;
const oracle = ORACLES['mutual-reachability'];
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const answer = async (input: Graph): Promise<Out> => (await run(input)).output!;
const named = (input: Graph, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const REF = cases.find((c) => c.id === 'reference-graph')!.input;
const [MUTUAL, LATER, DOCUMENTED, TRACE] = props;

describe('the script on seeded graphs and at its bounds', () => {
  it('is certified, predicted by another method and drawn frame by frame on 200 graphs', async () => {
    const tool = CERTIFIED['algoglyph_tarjan-scc'];
    let cyclic = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = randomDigraph(seed) as Graph;
      const e = await run(g);
      expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], `seed ${seed}`).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
      expect(tool.predict!(g, e.output!), `seed ${seed}`).toBe(true);
      cyclic += Number((e.output!.cyclic as number[]).length > 0);
    }
    expect(Math.min(cyclic, 200 - cyclic)).toBeGreaterThan(20);
  });

  it('numbers the components as the plate\'s kernel does, on the graphs the plate draws and on the reference request', async () => {
    const drawn = kernel.inputs.flatMap((shape) => [6, 70, 300].map((n) => makeGraph(shape, n, 3, 16 / 9, {})));
    const plain = drawn.map((g) => ({ g, input: { vertices: g.n, edges: Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e]]) } }));
    let several = 0;
    for (const { g, input } of plain) {
      const comp = (trace(kernel, g, { s: g.s, t: g.t, p: {} }).result as SccResult).comp;
      expect((await answer(input)).component, `${g.n} vertices, ${g.m} edges`).toEqual([...comp]);
      several += Number(Math.max(...comp) > 0);
    }
    expect(several).toBeGreaterThan(4);
  });

  it('holds at 300 vertices and 3000 edges: one ring of all, and the ring cut', async () => {
    const ring = Array.from({ length: 300 }, (_, v) => [v, (v + 1) % 300]);
    const chords = Array.from({ length: 2700 }, (_, i) => [i % 299, (i % 299) + 1]);
    const whole = await run({ vertices: 300, edges: [...ring, ...chords] });
    expect(whole.verdict).toEqual({ ok: true, violations: [] });
    expect(whole.output).toMatchObject({ count: 1, largest: 300, most_waiting: 300, edges_examined: 3000, cyclic: [0] });
    const cut = await run({ vertices: 300, edges: [...ring.slice(0, -1), ...chords] });
    expect(cut.verdict).toEqual({ ok: true, violations: [] });
    expect(cut.output).toMatchObject({ count: 300, largest: 1, cyclic: [], between: 2999, later: 0 });
  });

  it.each([
    [{ vertices: 0, edges: [] }, /1 to 300/], [{ vertices: 301, edges: [] }, /1 to 300/],
    [{ vertices: 2, edges: Array(3001).fill([0, 1]) }, /at most 3000/], [{ vertices: 2, edges: [[0, 1], [0, 2]] }, /edge 2 /],
  ])('refuses the request %# before the script runs', async (input, why) => {
    expect(preconditionFailures(contract.registry.validators, input)[0].message).toMatch(why);
    expect((await run(input)).status).toBe('precondition');
  });
});

describe('a broken script is refused by the oracle, outside it', () => {
  for (const x of contract.declarations.pedagogy.exercises) {
    it(`${x.id}: the oracle names exactly the properties the exercise says`, async () => {
      const e = await run(x.input, mutate(source, x.mutations!));
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict!.violations.map((v) => v.property)).toEqual(x.violates);
      expect((await run(x.input)).verdict!.ok).toBe(true);
    });
  }
  it('a check() rewritten to return true passes itself; the package\'s own check refuses the same run', async () => {
    const lie = contract.declarations.pedagogy.exercises.find((x) => x.id === 'check-lies')!;
    expect((await run(lie.input, mutate(source, lie.mutations!))).ownCheck).toBe(true);
    expect((await run(lie.input, mutate(source, lie.mutations!.slice(0, 1)))).ownCheck).toBe(false);
  });
  // each clause of check() alone, on an answer wrong in that one way
  it.each([
    ['a component left out', 'component: component,', 'component: component.extract(1),'],
    ['a wrong count', 'count: count,', 'count: count + 1,'],
    ['a vertex listed under another component', 'components: components,', 'components: { components[0] = [0]; components },'],
    ['a vertex missing from its list', 'components: components,', 'components: { components[2].pop(); components },'],
    ['an empty component', 'components: components,', 'components: { components[4] = []; components },'],
    ['edges that lead later', 'later: later,', 'later: 1,'],
    ['a cycle not named', 'cyclic: cyclic,', 'cyclic: [],'],
  ])('the package\'s own check refuses %s', async (_, find, replace) => {
    const e = await run(REF, mutate(source, [{ find, replace }]));
    expect([e.status, e.message, e.ownCheck]).toEqual(['ok', null, false]);
  });
});

describe('the oracle', () => {
  it('numbers as Kosaraju\'s order does, on all 512 graphs of three vertices', () => {
    const pairs = [0, 1, 2].flatMap((u) => [0, 1, 2].map((v) => [u, v]));
    for (let mask = 0; mask < 512; mask++) {
      const g = { vertices: 3, edges: pairs.filter((_, i) => mask & (1 << i)) };
      const s = documentedComponents(g);
      expect(s.component, JSON.stringify(g)).toEqual(predictStrongComponents(g));
      expect([s.examined, s.count]).toEqual([g.edges.length, Math.max(...s.component) + 1]);
    }
  });

  it('refuses every mutant of the certificate module', async () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const g = randomDigraph(seed) as Graph;
      for (const [name, m] of Object.entries(CERTIFIED['algoglyph_tarjan-scc'].mutants(await answer(g), g))) {
        expect(named(g, m), `seed ${seed}: ${name}`).toContain(MUTUAL);
        seen.add(name);
      }
    }
    expect(seen.size).toBe(5);
  });

  it('names the property each corrupted field breaks', async () => {
    const good = await answer(REF);
    for (const k of ['count', 'largest']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual([MUTUAL]);
    expect(named(REF, { ...good, cyclic: [0] })).toEqual([MUTUAL]);
    expect(named(REF, { ...good, components: good.components.map((c: number[]) => [...c].reverse()) })).toEqual([MUTUAL]);
    expect(named(REF, { ...good, component: good.component.slice(1) })).toContain(MUTUAL);
    for (const k of ['later', 'between']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual([LATER]);
    // the right sets, numbered the other way round: every edge between them now leads later
    const turned = { ...good, component: good.component.map((c: number) => 4 - c), components: [...good.components].reverse(), cyclic: [1, 2, 3, 4] };
    expect(named(REF, turned)).toEqual([LATER, DOCUMENTED]);
    for (const k of ['vertices', 'edges', 'searches', 'edges_examined', 'most_waiting']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual([DOCUMENTED]);
    expect(named(REF, { ...good, events: undefined })).toEqual([TRACE]);
    expect(named(REF, { ...good, events: good.events.slice(0, -1) })).toEqual([TRACE]);
    expect(named(REF, {})).toEqual(props);
  });

  it('refuses a case that is wrong, says nothing or is not a request, and the opposite of every case', () => {
    const c = cases[0];
    for (const k of cases) {
      expect(oracle.caseError(k), k.id).toBeNull();
      if (k.input.vertices > 1) expect(oracle.caseError(oracle.contradict(k)), k.id).toMatch(/refused/);
    }
    expect(oracle.caseError({ ...c, input: { vertices: 0, edges: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/must expect/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, searches: 5 } })).toMatch(/makes 3 searches/);
    const two = cases.find((k) => k.id === 'no-edges')!;
    expect(oracle.caseError({ ...two, expect: { ...two.expect, components: [[1], [0], [2], [3]] } })).toMatch(/numbers the components \[0,1,2,3\]/);
    expect(oracle.matchesCase(c, { ...c.expect, cyclic: [0] })).toMatch(/^cyclic is \[0\], expected/);
    expect(oracle.matchesCase(c, c.expect)).toBeNull();
  });
});

describe('the trace', () => {
  const adapter = ADAPTERS['low-link-events'];
  it('is the events the script emitted, numbered, and refuses a list, a kind or a field that is not one', async () => {
    const { events } = await answer(REF);
    expect(adapter.frames(events)).toEqual(events.map((e: Out, i: number) => ({ step: i + 1, ...e })));
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ event: 'jump' }])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([{ event: 'enter', vertex: '0', depth: 0, value: 0 }])).toThrow(/vertex is "0"/);
  });

  it('is drawn step by step: who waits, who is taken off, with the caption of the event', async () => {
    const view = viewFor('low-link-events');
    const out = await answer(REF);
    const frames = adapter.frames(out.events) as unknown as LowLinkFrame[];
    const count = (svg: string, what: string) => svg.split(what).length - 1;
    for (let k = 0; k <= frames.length; k++) {
      const svg = view.svg(REF, frames, k);
      const kinds = (e: string) => frames.slice(0, k).filter((f) => f.event === e).length;
      expect(svg).toContain(`data-contract-shown="${k}"`);
      expect([count(svg, 'data-state="taken off"'), count(svg, 'data-state="waiting"'), count(svg, 'data-waiting=')])
        .toEqual([kinds('take'), kinds('enter') - kinds('take'), kinds('enter') - kinds('take')]);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
    const end = linksAt(frames, frames.length);
    expect([...end.component].sort(([a], [b]) => a - b).map(([, c]) => c)).toEqual(out.component);
    expect(end.waiting).toEqual([]);
    expect(view.caption(frames, 0, 'step')).toMatch(/Before the first event/);
    expect(view.caption(frames, 1, 'step')).toBe(`Event 1 of ${frames.length}: enter vertex 0, number 0: it waits on the stack.`);
    const first = (e: string) => frames.findIndex((f) => f.event === e) + 1;
    expect(view.caption(frames, first('lower'), 'step')).toMatch(/vertex 2 sees a vertex still waiting further down: its low link drops to 0\.$/);
    expect(view.caption(frames, first('take'), 'step')).toMatch(/off the stack into component 0\.$/);
    expect([view.caption(frames, 0, 'run'), view.caption(frames.slice(0, 1), 0, 'run')].map((s) => s.slice(0, 9))).toEqual([`${frames.length} events`, '1 event i']);
    for (const bad of [{ vertices: '<b>', edges: [] }, { vertices: 2, edges: [3] }, null]) expect(view.svg(bad, frames, 3)).toMatch(/^<p class="text-xs">This request is out of range/);
  });
});
