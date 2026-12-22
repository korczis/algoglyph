// The Algorithm Contract of the paths by labels (ADR 0031) against the script read from disk, run in
// the lab module (the Rust runtime in wasm) as the IDE runs it: seeded graphs, the bounds, the broken
// variants of the exercises, corrupted answers, the oracle itself against every path of every small
// graph, and the trace view.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, randomLabelledGraph, rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { CAP, documentedRun, exactPaths, MAX_EDGES, MAX_VERTICES, reachesACycle, walkedPaths } from '../../../src/contract/dag-path-labels.mjs';
import { ADAPTERS, ORACLES, preconditionFailures, PROPERTIES } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { viewFor } from '../../../src/contract/views';
import { carriedAt, type PathLabelFrame } from '../../../src/contract/views/path-label-events';
import { testClient } from '../../../test/support/lab';
import { runFile } from '../../../test/support/package';

type Graph = { vertices: number; source: number; edges: number[][] };
type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/dag-path-labels/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Graph; expect: Out }[];
const props = contract.registry.properties;
const oracle = ORACLES['paths-pulled-exactly'];
const cert = CERTIFIED['algoglyph_dag-path-labels'];
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const answer = async (input: Graph): Promise<Out> => (await run(input)).output!;
const named = (input: Graph, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const REF = cases.find((c) => c.id === 'reference-graph')!.input;
const big = (list: [number, bigint][][]) => list.map((l) => l.map(([f, c]) => [f, `${c}`]));

describe('the script on seeded graphs and at its bounds', () => {
  it('is certified, keeps its own check and follows the documented search on 200 graphs', async () => {
    let cyclic = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = randomLabelledGraph(seed) as Graph;
      const e = await run(g);
      expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], `seed ${seed}`).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
      expect(e.frames).toHaveLength((e.output!.events as unknown[]).length);
      expect(cert.certify(g, e.output).ok, `seed ${seed}`).toBe(true);
      expect(cert.predict(g, e.output), `seed ${seed}`).toBe(true);
      if (!e.output!.acyclic) cyclic++;
    }
    expect(cyclic).toBeGreaterThan(5);
  });

  // a graph of `n` vertices and `m` edges whose paths pass every one of `flags` flags
  const crowded = (n: number, m: number, flags: number): Graph => {
    const r = rng(7);
    const edges: number[][] = Array.from({ length: n - 1 }, (_, i) => [i, i + 1, 1 << (i % flags)]);
    while (edges.length < m) {
      const [a, b] = [Math.floor(r() * n), Math.floor(r() * n)];
      if (a < b) edges.push([a, b, r() < 0.5 ? 1 << Math.floor(r() * flags) : 0]);
    }
    return { vertices: n, source: 0, edges };
  };
  const full = { reachable: MAX_VERTICES, edges_examined: MAX_EDGES, saturated: true, acyclic: true };

  it(`holds as the served tool at ${MAX_VERTICES} vertices and ${MAX_EDGES} edges with every flag, and saturates`, async () => {
    const input = crowded(MAX_VERTICES, MAX_EDGES, 8);
    const { output, check } = await runFile('dag-path-labels', input);
    expect([check, named(input, output)]).toEqual([true, []]);
    expect(output).toMatchObject(full);
  });

  // the IDE runs an edited script as a livebook cell, which stops after 5 million operations; a served call has 200 million
  it('runs in the IDE at a quarter of those sizes with every flag, and names the limit at the largest', async () => {
    const e = await run(crowded(MAX_VERTICES / 4, MAX_EDGES / 4, 8));
    expect([e.status, e.verdict, e.ownCheck], e.message ?? '').toEqual(['ok', { ok: true, violations: [] }, true]);
    const most = await run(crowded(MAX_VERTICES, MAX_EDGES, 8));
    expect([most.status, most.message]).toEqual(['error', expect.stringMatching(/operation_limit/)]);
  });

  it.each([
    [{ vertices: 0, source: 0, edges: [] }, /1 to 200/], [{ vertices: 201, source: 0, edges: [] }, /1 to 200/], [{ vertices: 2.5, source: 0, edges: [] }, /1 to 200/],
    [{ vertices: 2, source: 2, edges: [] }, /source must be a vertex, 0 to 1/], [{ vertices: 2, source: '0', edges: [] }, /source must/],
    [{ vertices: 2, source: 0, edges: 'none' }, /at most 1000/], [{ vertices: 2, source: 0, edges: Array(1001).fill([0, 1, 0]) }, /at most 1000/],
    [{ vertices: 2, source: 0, edges: [[0, 1, 0], [0, 2, 0]] }, /edge 2 /], [{ vertices: 2, source: 0, edges: [[0, 1]] }, /edge 1 /],
    [{ vertices: 2, source: 0, edges: [[0, 1, 256]] }, /edge 1 /], [{ vertices: 2, source: 0, edges: [[0, 1, -1]] }, /edge 1 /],
    [{ vertices: 2, source: 0, edges: [[0, 1, 0.5]] }, /edge 1 /], [null, /1 to 200/],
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
  it('counts as walking every path does, on every graph of four vertices whose edges point forward', () => {
    const pairs = [0, 1, 2, 3].flatMap((u) => [0, 1, 2, 3].filter((v) => v > u).map((v) => [u, v]));
    for (let mask = 0; mask < 1 << pairs.length; mask++) {
      for (const s of [0, 1]) {
        const g = { vertices: 4, source: s, edges: pairs.filter((_, i) => mask & (1 << i)).map(([u, v], i) => [u, v, i % 3 === 0 ? 1 << (i % 2) : 0]) };
        expect(reachesACycle(g)).toBe(false);
        expect(big(exactPaths(g)), `${mask} ${s}`).toEqual(big(walkedPaths(g)));
      }
    }
  });

  it('finds a cycle by peeling exactly when the documented search meets one, on 2000 graphs', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const r = rng(seed), n = 1 + Math.floor(r() * 6);
      const g = { vertices: n, source: Math.floor(r() * n), edges: Array.from({ length: Math.floor(r() * 2 * n) }, () => [Math.floor(r() * n), Math.floor(r() * n), 0]) };
      expect(reachesACycle(g), `seed ${seed}`).toBe(documentedRun(g).cycle.length > 0);
    }
  });

  it('refuses every mutant of the certificate module', async () => {
    let refused = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g = randomLabelledGraph(seed) as Graph;
      for (const [name, m] of Object.entries(cert.mutants(await answer(g), g))) {
        expect(cert.certify(g, m).ok, `seed ${seed}: ${name}`).toBe(false);
        expect(named(g, m).length, `seed ${seed}: ${name}`).toBeGreaterThan(0);
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(100);
  });

  it('names the property each corrupted field breaks', async () => {
    const good = await answer(REF);
    expect(named(REF, { ...good, paths: good.paths.map((l: number[][], v: number) => (v === 7 ? l.slice(1) : l)) })).toEqual(['paths-by-pulling']);
    expect(named(REF, { ...good, paths: good.paths.slice(1) })).toContain('paths-by-pulling');
    expect(named(REF, { ...good, total: good.total.map((t: number) => t + 1) })).toEqual(['totals-add-up']);
    expect(named(REF, { ...good, saturated: true })).toEqual(['saturated-when-exceeded']);
    expect(named(REF, { ...good, order: [...good.order].reverse() })).toEqual(['order-matches-documented']);
    expect(named(REF, { ...good, acyclic: false })).toEqual(['acyclic-by-peeling']);
    expect(named(REF, { ...good, cycle: [0] })).toEqual(['acyclic-by-peeling']);
    for (const k of ['vertices', 'edges', 'source', 'reachable', 'edges_examined', 'carried']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual(['path-counts-recount']);
    expect(named(REF, { ...good, events: undefined })).toEqual(['path-trace-replays']);
    expect(named(REF, { ...good, events: good.events.slice(0, -1) })).toEqual(['path-trace-replays']);
    expect(named(REF, {})).toEqual(props);
    const cyc = { vertices: 4, source: 0, edges: [[0, 1, 0], [1, 2, 0], [2, 1, 4], [2, 3, 0]] };
    const c = await answer(cyc);
    expect(named(cyc, { ...c, cycle: [2, 3] })).toEqual(['acyclic-by-peeling']);
    expect(named(cyc, { ...c, cycle: [] })).toEqual(['acyclic-by-peeling']);
    const away = { vertices: 4, source: 0, edges: [[0, 1, 0], [2, 3, 0], [3, 2, 0]] };
    expect(named(away, { ...(await answer(away)), acyclic: false, cycle: [2, 3], order: [], paths: [[], [], [], []], total: [0, 0, 0, 0] })).toContain('acyclic-by-peeling');
  });

  it('refuses a case that is wrong, says nothing or is not a request, and the opposite of every case', () => {
    const c = cases[0];
    for (const k of cases) {
      expect(oracle.caseError(k), k.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(k)), k.id).toMatch(/^expects reachable is/);
    }
    expect(oracle.caseError({ ...c, input: { vertices: 0, source: 0, edges: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/must expect acyclic, paths, total, reachable/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, acyclic: false } })).toMatch(/^expects acyclic is false, the definitions give true/);
    expect(oracle.matchesCase(c, { ...c.expect, reachable: 1 })).toMatch(/^reachable is 1, expected 9/);
    expect(oracle.matchesCase(c, c.expect)).toBeNull();
    expect(PROPERTIES['path-counts-recount'].title).toMatch(/independent count/);
    expect(PROPERTIES['paths-by-pulling'].check(REF, { paths: [] })).toBe(`paths holds 0 lists, the graph ${REF.vertices} vertices`);
    expect(CAP).toBe(2 ** 53 - 1);
  });
});

describe('the trace', () => {
  const adapter = ADAPTERS['path-label-events'];
  it('is the events the script emitted, numbered, and refuses a list, a kind or a field that is not one', async () => {
    const { events } = await answer(REF);
    expect(adapter.frames(events)).toEqual(events.map((e: Out, i: number) => ({ step: i + 1, ...e })));
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ event: 'jump' }])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([null])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([{ event: 'place', vertex: '0', place: 0 }])).toThrow(/vertex is "0"/);
  });

  it('is drawn step by step: the vertices placed, then the edges carrying, with the caption of the step', async () => {
    const view = viewFor('path-label-events');
    const frames = adapter.frames((await answer(REF)).events) as unknown as PathLabelFrame[];
    const count = (svg: string, what: string) => svg.split(what).length - 1;
    expect(frames).toHaveLength(9 + 12);
    for (let k = 0; k <= frames.length; k++) {
      const svg = view.svg(REF, frames, k);
      const { place, carried } = carriedAt(frames, k);
      expect(svg).toContain(`data-contract-shown="${k}"`);
      expect(count(svg, 'data-carried="yes"')).toBe(carried.length);
      expect(count(svg, 'data-state="placed"')).toBe([...place.keys()].filter((v) => v !== REF.source).length);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
    expect(view.caption(frames, 0, 'step')).toMatch(/^Before the first step/);
    expect(view.caption(frames, 1, 'step')).toBe('Step 1 of 21: vertex 0 takes place 0 in the topological order, the source.');
    const first = frames[9];
    expect(view.caption(frames, 10, 'step')).toBe(`Step 10 of 21: the edge from ${first.from} to ${first.to} carries ${first.masks} entr${first.masks === 1 ? 'y' : 'ies'} of paths by labels.`);
    expect(frames.some((f) => f.event === 'carry' && Number(f.label) > 0)).toBe(true);
    const labelled = frames.findIndex((f) => f.event === 'carry' && Number(f.label) > 0) + 1;
    expect(view.caption(frames, labelled, 'step')).toMatch(/with label \d+ carries \d+ entr/);
    expect([view.caption(frames, 0, 'run'), view.caption([], 0, 'run'), view.caption(frames.slice(0, 1), 0, 'run')].map((s) => s.slice(0, 8))).toEqual(['21 steps', '0 steps ', '1 step i']);
    const loop = { vertices: 2, source: 0, edges: [[0, 1, 0], [1, 1, 0]] };
    expect(view.svg(loop, adapter.frames((await answer(loop)).events), 3)).toMatch(/<circle[^>]*fill="none"[^>]*data-edge="1"/);
    for (const bad of [{ vertices: '<b>', source: 0, edges: [] }, { vertices: 1e9, source: 0, edges: [] }, { vertices: 2, source: 0, edges: [3] }, null]) expect(view.svg(bad, frames, 3)).toMatch(/^<p class="text-xs">This request is out of range/);
  });
});
