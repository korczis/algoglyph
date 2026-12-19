// The Algorithm Contract of the topological sort (ADR 0031) against the script read from disk, run in
// the lab module (the Rust runtime in wasm) as the IDE runs it: seeded graphs, the bounds, the broken
// variants of the exercises, corrupted answers, the oracle itself against every order of every small
// graph, the trace view, and the Rust `topo_order` the workflow runner calls.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, randomDigraph, rng, shuffle } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { ADAPTERS, ORACLES, preconditionFailures, PROPERTIES } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { documentedSearch, kahn, MAX_EDGES, MAX_VERTICES, type SearchFrame } from '../../../src/contract/topological-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { searchAt } from '../../../src/contract/views/search-events';
import { testClient } from '../../../test/support/lab';

type Graph = { vertices: number; edges: number[][] };
type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/topological-sort/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Graph; expect: Out }[];
const props = contract.registry.properties;
const oracle = ORACLES['topological-certificate'];
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const answer = async (input: Graph): Promise<Out> => (await run(input)).output!;
const named = (input: Graph, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const REF = cases.find((c) => c.id === 'reference-graph')!.input;
const CYCLIC = cases.find((c) => c.id === 'cycle-behind-a-tail')!.input;

/** Every order of 0..n − 1. */
const orders = (n: number): number[][] => (n === 0 ? [[]]
  : orders(n - 1).flatMap((o) => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)])));
const forward = (g: Graph, o: number[]) => g.edges.every(([u, v]) => o.indexOf(u) < o.indexOf(v));

describe('the script on seeded graphs and at its bounds', () => {
  it('is certified, agrees with Kahn and follows the documented search on 200 graphs, both verdicts among them', async () => {
    const verdicts = { true: 0, false: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const g = randomDigraph(seed) as Graph;
      const e = await run(g);
      expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], `seed ${seed}`).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
      expect(e.frames).toHaveLength((e.output!.events as unknown[]).length);
      verdicts[String(e.output!.acyclic) as 'true' | 'false']++;
    }
    expect(Math.min(verdicts.true, verdicts.false)).toBeGreaterThan(20);
  });

  it('holds at 300 vertices and 3000 edges, acyclic and with one edge turned into a cycle', async () => {
    const r = rng(11);
    const rank = shuffle([...Array(MAX_VERTICES).keys()], r) as number[];
    const pick = () => Math.floor(r() * MAX_VERTICES);
    const edges: number[][] = Array.from({ length: MAX_VERTICES - 1 }, (_, i) => [rank[i], rank[i + 1]]);
    while (edges.length < MAX_EDGES) { const [a, b] = [pick(), pick()]; if (a !== b) edges.push([rank[Math.min(a, b)], rank[Math.max(a, b)]]); }
    const dag = await run({ vertices: MAX_VERTICES, edges });
    expect(dag.verdict).toEqual({ ok: true, violations: [] });
    expect(dag.output).toMatchObject({ acyclic: true, order: rank, edges_examined: MAX_EDGES });
    const cyclic = await run({ vertices: MAX_VERTICES, edges: [...edges.slice(0, -1), [rank[MAX_VERTICES - 1], rank[0]]] });
    expect(cyclic.verdict).toEqual({ ok: true, violations: [] });
    expect(cyclic.output!.acyclic).toBe(false);
  });

  it.each([
    [{ vertices: 0, edges: [] }, /1 to 300/], [{ vertices: 301, edges: [] }, /1 to 300/], [{ vertices: 2.5, edges: [] }, /1 to 300/],
    [{ vertices: 2, edges: 'none' }, /at most 3000/], [{ vertices: 2, edges: Array(3001).fill([0, 1]) }, /at most 3000/],
    [{ vertices: 2, edges: [[0, 1], [0, 2]] }, /edge 2 /], [{ vertices: 2, edges: [[0]] }, /edge 1 /],
    [{ vertices: 2, edges: [[0, -1]] }, /edge 1 /], [{ vertices: 2, edges: [3] }, /edge 1 /], [null, /1 to 300/],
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
});

describe('the oracle', () => {
  it('decides as trying every order does, on all 512 graphs of three vertices', () => {
    const pairs = [0, 1, 2].flatMap((u) => [0, 1, 2].map((v) => [u, v]));
    for (let mask = 0; mask < 512; mask++) {
      const g = { vertices: 3, edges: pairs.filter((_, i) => mask & (1 << i)) };
      const k = kahn(g);
      expect(k.left.length === 0, JSON.stringify(g)).toBe(orders(3).some((o) => forward(g, o)));
      if (!k.left.length) expect(forward(g, k.order)).toBe(true);
      // what the Lean file proves of the model: each vertex left over has a predecessor left over
      for (const v of k.left) expect(g.edges.some(([a, b]) => b === v && k.left.includes(a)), JSON.stringify(g)).toBe(true);
    }
  });

  it('refuses every mutant of the certificate module, on both verdicts', async () => {
    let refused = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = randomDigraph(seed) as Graph;
      for (const [name, m] of Object.entries(CERTIFIED['algoglyph_topological-sort'].mutants(await answer(g), g))) {
        expect(named(g, m), `seed ${seed}: ${name}`).toContain('forward-order-or-real-cycle');
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(60);
  });

  it('names the property each corrupted field breaks', async () => {
    const [good, bad] = [await answer(REF), await answer(CYCLIC)];
    const certificate = 'forward-order-or-real-cycle';
    expect(named(REF, { ...good, acyclic: 'yes' })).toContain(certificate);
    expect(named(REF, { ...good, order: good.order.map((v: number) => v + 0.5) })).toContain(certificate);
    expect(named(REF, { ...good, cycle: [0] })).toContain(certificate);
    expect(named(REF, { ...good, place: good.place.slice(1) })).toContain(certificate);
    // 0 → 1 is an edge, but 0 only leads to the cycle
    expect(named(CYCLIC, { ...bad, cycle: [0, 1, 2, 3] })).toContain('agrees-with-kahn');
    // the same cycle from another vertex is a certificate too, but not the documented search's answer
    expect(named(CYCLIC, { ...bad, cycle: [2, 3, 1] })).toEqual(['answer-matches-documented-search']);
    for (const k of ['vertices', 'edges', 'searches', 'edges_examined', 'backward']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual(['counts-recount']);
    expect(named(REF, { ...good, events: undefined })).toEqual(['search-trace-replays']);
    expect(named(REF, { ...good, events: good.events.slice(0, -1) })).toEqual(['search-trace-replays']);
    expect(named(REF, {})).toEqual(props);
  });

  it('refuses a case that is wrong, says nothing or is not a request, and the opposite of every case', () => {
    const c = cases[0];
    for (const k of cases) {
      expect(oracle.caseError(k), k.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(k)), k.id).toMatch(/^expects acyclic/);
    }
    expect(oracle.caseError({ ...c, input: { vertices: 0, edges: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/must expect/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, searches: 5 } })).toMatch(/makes 4 searches and examines 15/);
    expect(oracle.matchesCase(c, { ...c.expect, order: [0] })).toMatch(/^order is \[0\], expected/);
    expect(PROPERTIES['counts-recount'].title).toMatch(/independent count/);
  });
});

describe('the trace', () => {
  const adapter = ADAPTERS['search-events'];
  it('is the events the script emitted, numbered, and refuses a list, a kind or a field that is not one', async () => {
    const { events } = await answer(REF);
    expect(adapter.frames(events)).toEqual(events.map((e: Out, i: number) => ({ step: i + 1, ...e })));
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ event: 'jump' }])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([null])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([{ event: 'enter', vertex: '0', depth: 0, place: -1 }])).toThrow(/vertex is "0"/);
  });

  it('is drawn step by step: the path, then each vertex in its place, with the caption of the event', async () => {
    const view = viewFor('search-events');
    const frames = adapter.frames((await answer(REF)).events) as unknown as SearchFrame[];
    const count = (svg: string, what: string) => svg.split(what).length - 1;
    for (let k = 0; k <= frames.length; k++) {
      const svg = view.svg(REF, frames, k);
      const finished = frames.slice(0, k).filter((f) => f.event === 'finish').length;
      expect(svg).toContain(`data-contract-shown="${k}"`);
      expect([count(svg, 'data-state="placed"'), count(svg, 'data-placed='), count(svg, 'data-state="on the path"')]).toEqual([finished, finished, k - 2 * finished]);
    }
    expect(searchAt(frames, 3)).toEqual({ path: [0, 6, 4], place: new Map() });
    expect(view.caption(frames, 0, 'step')).toMatch(/Before the first event/);
    expect(view.caption(frames, 2, 'step')).toBe('Event 2 of 26: enter vertex 6 at depth 1.');
    expect(view.caption(frames, 4, 'step')).toMatch(/^Event 4 of 26: finish vertex 4: .* place 12\.$/);
    expect([view.caption(frames, 0, 'run'), view.caption([], 0, 'run'), view.caption(frames.slice(0, 1), 0, 'run')].map((s) => s.slice(0, 9))).toEqual(['26 events', '0 events ', '1 event i']);
    const loop = cases.find((c) => c.id === 'self-loop')!.input;
    expect(view.svg(loop, adapter.frames((await answer(loop)).events), 9)).toMatch(/<circle[^>]*fill="none"[^>]*data-edge="1"/);
    expect(view.svg(cases.at(-1)!.input, [], 0)).not.toMatch(/NaN|undefined/);
    // the panel redraws while the request is being edited: no drawing, no markup, no throw
    for (const bad of [{ vertices: '<b>', edges: [] }, { vertices: 1e9, edges: [] }, { vertices: 2, edges: [3] }, null]) expect(view.svg(bad, frames, 3)).toMatch(/^<p class="text-xs">This request is out of range/);
  });
});

// The Rust `planner::topo_order` (Kahn's algorithm, ready nodes in id order) is reached as a reader's
// page reaches it, through algoglyph.workflow.run: a plan whose `order` field is not the one its
// bindings give is refused with the order topo_order computed. The plans here are the planner's own
// comparison plan with many imports, searches and comparisons under shuffled names, sealed again with
// the plan's own identity. The catalogue's port types allow no cyclic plan, so topo_order's Err
// answer is not reached here; crates/algoglyph-kernels/src/workflow/tests.rs tests it.
describe('the Rust topo_order and the script', () => {
  const ask = async (id: string, input: unknown) => {
    const env = await lab.ask({ op: 'invoke', id, input });
    return env.ok ? { output: (env.result as { output: Out }).output } : { error: env.error as unknown as Out };
  };
  const REQUEST = JSON.parse(readFileSync('crates/algoglyph-kernels/fixtures/workflow/compare.request.json', 'utf8'));
  const port = (node: string, name: string) => ({ node, port: name });
  /** The plan in the field order the Rust struct serialises, with its identity. */
  const sealed = (p: Out): Out => {
    const bare = {
      schema: p.schema, rules_version: p.rules_version, catalogue_revision: p.catalogue_revision,
      intent: Object.fromEntries(['goal', 'start', 'target', 'compare_expansions', 'heuristic'].map((k) => [k, p.intent[k]])),
      input: Object.fromEntries(['kind', 'fixture', 'sha256', 'type', 'facts', 'vertices', 'edges'].map((k) => [k, p.input[k]])),
      nodes: p.nodes.map((x: Out) => ({ id: x.id, step: x.step, version: x.version, label: x.label, params: Object.fromEntries(Object.entries(x.params).sort()) })),
      edges: p.edges.map((e: Out) => ({ from: port(e.from.node, e.from.port), to: port(e.to.node, e.to.port), type: e.type })),
      order: p.order, result: port(p.result.node, p.result.port),
      decisions: p.decisions.map((d: Out) => ({ node: d.node, code: d.code, text: d.text, facts: d.facts })), identity: '',
    };
    return { ...bare, identity: createHash('sha256').update(JSON.stringify(bare)).digest('hex') };
  };
  /** The plan's graph with its nodes numbered in id order, the order topo_order takes ready nodes in. */
  const graphOf = (p: Out) => {
    const ids = p.nodes.map((x: Out) => x.id as string).sort();
    const edges = p.edges.filter((e: Out) => e.from.node !== 'input').map((e: Out) => [ids.indexOf(e.from.node), ids.indexOf(e.to.node)]);
    return { ids, g: { vertices: ids.length, edges } as Graph };
  };

  it('orders the planner\'s own plan as the oracle\'s Kahn does, and the script certifies the same graph', async () => {
    const { output: plan } = await ask('algoglyph.workflow.plan', REQUEST);
    expect(sealed(plan!).identity).toBe(plan!.identity);
    const { ids, g } = graphOf(plan!);
    expect(kahn(g).order.map((i) => ids[i])).toEqual(plan!.order);
    expect((await run(g)).verdict).toEqual({ ok: true, violations: [] });
  });

  it('gives a topological order on 40 larger plans: the one Kahn gives, where the script gives its own', async () => {
    const { output: plan } = await ask('algoglyph.workflow.plan', REQUEST);
    const step = (name: string) => plan!.nodes.find((x: Out) => x.step === `algoglyph.graph.${name}`);
    let differ = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = rng(seed);
      const names = shuffle([...Array(26).keys()].map((i) => `node-${String.fromCharCode(97 + i)}`), r) as string[];
      const some = (from: string[], least: number) => (shuffle(from, r) as string[]).slice(0, least + Math.floor(r() * (from.length - least + 1)));
      const [imports, searches, joins] = [names.slice(0, 4), names.slice(4, 16), names.slice(16, 20)];
      const any = (from: string[]) => from[Math.floor(r() * from.length)];
      const bind = (from: Out, to: Out, type: string) => ({ from, to, type });
      const nodes = [...imports.map((id) => ({ ...step('import-csv'), id })), ...searches.map((id) => ({ ...step(r() < 0.5 ? 'dijkstra' : 'astar'), id })), ...joins.map((id) => ({ ...step('compare-expansions'), id }))];
      const edges = [
        ...imports.map((id) => bind(port('input', 'data'), port(id, 'table'), 'EdgeTable')),
        ...[...searches, ...joins].map((id) => bind(port(any(imports), 'graph'), port(id, 'graph'), 'WeightedDigraph')),
        ...joins.flatMap((id) => some(searches, 2).map((s) => bind(port(s, 'path'), port(id, 'runs'), 'PathResult'))),
      ];
      const asked = sealed({ ...plan!, nodes: shuffle(nodes, r), edges: shuffle(edges, r), order: ['nothing'], result: port(joins[0], 'comparison') });
      const { error } = await ask('algoglyph.workflow.run', { plan: asked, input: REQUEST.input });
      const rust = /the order nothing is not (.+), the one its bindings give/.exec(error?.message ?? '')?.[1].split(', ');
      expect(rust, `seed ${seed}: ${error?.message}`).toHaveLength(20);
      const { ids, g } = graphOf(asked);
      const order = rust!.map((id) => ids.indexOf(id));
      expect(order, `seed ${seed}`).toEqual(kahn(g).order);
      expect([...order].sort((a, b) => a - b)).toEqual([...Array(20).keys()]);
      expect(forward(g, order), `seed ${seed}`).toBe(true);
      const e = await run(g);
      expect([e.verdict!.ok, e.output!.acyclic, e.output!.edges_examined]).toEqual([true, true, documentedSearch(g).examined]);
      if (`${e.output!.order}` !== `${order}`) differ++;
    }
    expect(differ).toBeGreaterThan(0);
  });
});
