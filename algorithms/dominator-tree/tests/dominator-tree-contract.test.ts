// The Algorithm Contract of the dominator tree (ADR 0031) against the script read from disk, run in
// the lab module (the Rust runtime in wasm) as the IDE runs it: seeded flowgraphs, the bounds, the
// broken variants of the exercises, corrupted answers, the oracle itself against every path of every
// small graph, and the trace view.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, randomFlowgraph, rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { documentedRun, MAX_EDGES, MAX_VERTICES, semiByDefinition } from '../../../src/contract/dominator-tree.mjs';
import { ADAPTERS, ORACLES, preconditionFailures, PROPERTIES } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { viewFor } from '../../../src/contract/views';
import { dominatorsAt, type DominatorFrame } from '../../../src/contract/views/dominator-events';
import { testClient } from '../../../test/support/lab';

type Graph = { vertices: number; root: number; edges: number[][] };
type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/dominator-tree/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Graph; expect: Out }[];
const props = contract.registry.properties;
const oracle = ORACLES['dominance-by-removal'];
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const answer = async (input: Graph): Promise<Out> => (await run(input)).output!;
const named = (input: Graph, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const REF = cases.find((c) => c.id === 'reference-graph')!.input;
const SEMI = cases.find((c) => c.id === 'semidominator-is-not-idom')!.input;

/** Every simple path from the root to w, as lists of vertices: the definition the oracle is held to. */
function paths(g: Graph, w: number): number[][] {
  const out: number[][] = [];
  const walk = (p: number[]) => {
    const u = p[p.length - 1];
    if (u === w) { out.push(p); return; }
    for (const [a, b] of g.edges) if (a === u && !p.includes(b)) walk([...p, b]);
  };
  walk([g.root]);
  return out;
}

describe('the script on seeded flowgraphs and at its bounds', () => {
  it('is certified, keeps its own check and follows the documented search on 200 flowgraphs', async () => {
    let unreached = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = randomFlowgraph(seed) as Graph;
      const e = await run(g);
      expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], `seed ${seed}`).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
      expect(e.frames).toHaveLength((e.output!.events as unknown[]).length);
      expect(CERTIFIED['algoglyph_dominator-tree'].certify(g, e.output).ok, `seed ${seed}`).toBe(true);
      if ((e.output!.reachable as number) < g.vertices) unreached++;
    }
    expect(unreached).toBeGreaterThan(20);
  });

  it(`holds at ${MAX_VERTICES} vertices and ${MAX_EDGES} edges: a long chain with edges back and across`, async () => {
    const r = rng(7);
    const edges: number[][] = Array.from({ length: MAX_VERTICES - 1 }, (_, i) => [i, i + 1]);
    while (edges.length < MAX_EDGES) edges.push([Math.floor(r() * MAX_VERTICES), Math.floor(r() * MAX_VERTICES)]);
    const e = await run({ vertices: MAX_VERTICES, root: 0, edges });
    expect([e.status, e.verdict, e.ownCheck]).toEqual(['ok', { ok: true, violations: [] }, true]);
    expect(e.output).toMatchObject({ reachable: MAX_VERTICES, edges_examined: MAX_EDGES });
  });

  it.each([
    [{ vertices: 0, root: 0, edges: [] }, /1 to 200/], [{ vertices: 201, root: 0, edges: [] }, /1 to 200/], [{ vertices: 2.5, root: 0, edges: [] }, /1 to 200/],
    [{ vertices: 2, root: 2, edges: [] }, /root must be a vertex, 0 to 1/], [{ vertices: 2, root: '0', edges: [] }, /root must/],
    [{ vertices: 2, root: 0, edges: 'none' }, /at most 1000/], [{ vertices: 2, root: 0, edges: Array(1001).fill([0, 1]) }, /at most 1000/],
    [{ vertices: 2, root: 0, edges: [[0, 1], [0, 2]] }, /edge 2 /], [{ vertices: 2, root: 0, edges: [[0]] }, /edge 1 /],
    [{ vertices: 2, root: 0, edges: [[0, -1]] }, /edge 1 /], [{ vertices: 2, root: 0, edges: [3] }, /edge 1 /], [null, /1 to 200/],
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
  it('a forest without path compression gives the same answer: compression is speed, never meaning', async () => {
    const plain = mutate(source, [{ find: 'this.ancestor[y] = this.ancestor[a];', replace: 'this.ancestor[y] = a;' }]);
    for (const g of [REF, SEMI, randomFlowgraph(5) as Graph]) expect((await run(g, plain)).verdict, JSON.stringify(g)).toEqual({ ok: true, violations: [] });
  });
});

describe('the oracle', () => {
  it('decides dominance as every path does, on all 4096 graphs of four vertices rooted at 0', () => {
    const pairs = [0, 1, 2, 3].flatMap((u) => [0, 1, 2, 3].filter((v) => v !== u).map((v) => [u, v]));
    for (let mask = 0; mask < 4096; mask++) {
      const g = { vertices: 4, root: 0, edges: pairs.filter((_, i) => mask & (1 << i)) };
      const { idom, number, order } = documentedRun(g);
      for (let w = 0; w < 4; w++) {
        const ps = paths(g, w);
        if (w === 0 || !ps.length) { expect(idom[w], `${mask} ${w}`).toBe(-1); continue; }
        // the strict dominators: on every path, other than w; the immediate one is the last of them on any path
        const strict = [0, 1, 2, 3].filter((d) => d !== w && ps.every((p) => p.includes(d)));
        const p = ps[0];
        expect(idom[w], `${mask} ${w}`).toBe(strict.reduce((a, d) => (p.indexOf(d) > p.indexOf(a) ? d : a)));
        // what the Lean file proves: a dominator lies on every walk, the search tree's included
        expect(strict).toContain(idom[w]);
      }
      // a semidominator is numbered below its vertex and dominated by the immediate dominator's chain
      semiByDefinition(g, number, order).forEach((s: number, w: number) => { if (s >= 0) expect(number[s]).toBeLessThan(number[w]); });
    }
  });

  it('refuses every mutant of the certificate module', async () => {
    let refused = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = randomFlowgraph(seed) as Graph;
      for (const [name, m] of Object.entries(CERTIFIED['algoglyph_dominator-tree'].mutants(await answer(g), g))) {
        expect(CERTIFIED['algoglyph_dominator-tree'].certify(g, m).ok, `seed ${seed}: ${name}`).toBe(false);
        expect(named(g, m).length, `seed ${seed}: ${name}`).toBeGreaterThan(0);
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(60);
  });

  it('names the property each corrupted field breaks', async () => {
    const good = await answer(REF);
    expect(named(REF, { ...good, idom: good.idom.map((d: number, v: number) => (v === 10 ? 3 : d)) })).toEqual(['idom-by-removal']);
    expect(named(REF, { ...good, idom: good.idom.slice(1) })).toContain('idom-by-removal');
    expect(named(REF, { ...good, depth: good.depth.map((d: number) => d + 1) })).toEqual(['depth-in-the-tree']);
    expect(named(REF, { ...good, order: [...good.order].reverse() })).toEqual(['search-matches-documented']);
    expect(named(REF, { ...good, number: good.number.map((k: number) => k + 1) })).toEqual(['search-matches-documented']);
    expect(named(REF, { ...good, semi: good.semi.map((s: number, v: number) => (v === 12 ? 0 : s)) })).toEqual(['semi-by-definition']);
    for (const k of ['vertices', 'edges', 'root', 'reachable', 'edges_examined']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual(['dominator-counts-recount']);
    expect(named(REF, { ...good, events: undefined })).toEqual(['dominator-trace-replays']);
    expect(named(REF, { ...good, events: good.events.slice(0, -1) })).toEqual(['dominator-trace-replays']);
    expect(named(REF, {})).toEqual(props);
    // the semidominator of 5 is 1, its dominator 0: a semi read as idom breaks the tree, not the semi
    const s = await answer(SEMI);
    expect([s.semi[5], s.idom[5]]).toEqual([1, 0]);
  });

  it('refuses a case that is wrong, says nothing or is not a request, and the opposite of every case', () => {
    const c = cases[0];
    for (const k of cases) {
      expect(oracle.caseError(k), k.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(k)), k.id).toMatch(/^expects reachable is/);
    }
    expect(oracle.caseError({ ...c, input: { vertices: 0, root: 0, edges: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/must expect idom, reachable, order, edges_examined/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, edges_examined: 5 } })).toMatch(/^expects edges_examined is 5, the definitions give 21/);
    expect(oracle.matchesCase(c, { ...c.expect, order: [0] })).toMatch(/^order is \[0\], expected/);
    expect(oracle.matchesCase(c, c.expect)).toBeNull();
    expect(PROPERTIES['dominator-counts-recount'].title).toMatch(/independent count/);
    expect(PROPERTIES['idom-by-removal'].check(REF, { idom: [] })).toBe(`idom holds ${[].length} entries, the graph ${REF.vertices} vertices`);
  });
});

describe('the trace', () => {
  const adapter = ADAPTERS['dominator-events'];
  it('is the events the script emitted, numbered, and refuses a list, a kind or a field that is not one', async () => {
    const { events } = await answer(REF);
    expect(adapter.frames(events)).toEqual(events.map((e: Out, i: number) => ({ step: i + 1, ...e })));
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ event: 'jump' }])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([null])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([{ event: 'idom', vertex: '0', idom: 0 }])).toThrow(/vertex is "0"/);
  });

  it('is drawn step by step: numbers, then semidominators, then the tree, with the caption of the step', async () => {
    const view = viewFor('dominator-events');
    const frames = adapter.frames((await answer(REF)).events) as unknown as DominatorFrame[];
    const count = (svg: string, what: string) => svg.split(what).length - 1;
    expect(frames).toHaveLength(37);
    for (let k = 0; k <= frames.length; k++) {
      const svg = view.svg(REF, frames, k);
      const { number, semi, idom } = dominatorsAt(frames, k);
      expect(svg).toContain(`data-contract-shown="${k}"`);
      expect(count(svg, 'data-idom=')).toBe(idom.size);
      expect(count(svg, 'data-semi=')).toBe([...semi.keys()].filter((v) => !idom.has(v)).length);
      expect(count(svg, 'data-state="not reached yet"')).toBe(13 - Math.max(number.size, 1));
      expect(svg).not.toMatch(/NaN|undefined/);
    }
    expect(dominatorsAt(frames, 14).semi).toEqual(new Map([[frames[13].vertex, frames[13].semi!]]));
    expect(view.caption(frames, 0, 'step')).toMatch(/^Before the first step/);
    expect(view.caption(frames, 2, 'step')).toBe('Step 2 of 37: the search enters vertex 1 and gives it number 1, from vertex 0.');
    expect(view.caption(frames, 1, 'step')).toMatch(/number 0, the root\.$/);
    expect(view.caption(frames, 14, 'step')).toMatch(/^Step 14 of 37: vertex \d+ gets semidominator \d+: /);
    expect(view.caption(frames, 37, 'step')).toMatch(/^Step 37 of 37: vertex \d+ gets immediate dominator \d+: every path/);
    expect([view.caption(frames, 0, 'run'), view.caption([], 0, 'run'), view.caption(frames.slice(0, 1), 0, 'run')].map((s) => s.slice(0, 8))).toEqual(['37 steps', '0 steps ', '1 step i']);
    const loops = cases.find((c) => c.id === 'loops-and-repeats')!.input;
    expect(view.svg(loops, adapter.frames((await answer(loops)).events), 3)).toMatch(/<circle[^>]*fill="none"[^>]*data-edge="1"/);
    for (const bad of [{ vertices: '<b>', root: 0, edges: [] }, { vertices: 1e9, root: 0, edges: [] }, { vertices: 2, root: 0, edges: [3] }, null]) expect(view.svg(bad, frames, 3)).toMatch(/^<p class="text-xs">This request is out of range/);
  });
});
