// The Algorithm Contract of the parallel waves (ADR 0031) against the script read from disk, run in
// the lab module (the Rust runtime in wasm) as the IDE runs it: seeded graphs, the bounds, the plate's
// kernel, the broken variants of the exercises, corrupted answers, the oracle against every small
// graph, and the trace view.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, longestChains, randomDigraph } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { documentedWaves, type WaveFrame } from '../../../src/contract/kahn-waves.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { viewFor } from '../../../src/contract/views';
import { wavesAt } from '../../../src/contract/views/wave-events';
import { makeGraph } from '../../../src/engines/graph/graph';
import { trace } from '../../../src/engines/graph/trace';
import { kernel, type WavesResult } from '../../../src/kernels/graph/kahn-waves';
import { testClient } from '../../../test/support/lab';

type Graph = { vertices: number; edges: number[][] };
type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/kahn-waves/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Graph; expect: Out }[];
const props = contract.registry.properties;
const oracle = ORACLES['longest-dependency-chain'];
const tool = CERTIFIED['algoglyph_kahn-waves'];
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const answer = async (input: Graph): Promise<Out> => (await run(input)).output!;
const named = (input: Graph, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const REF = cases.find((c) => c.id === 'reference-graph')!.input;
const RING = cases.find((c) => c.id === 'behind-a-ring')!.input;
const [CHAIN, WAITS, WALK, TRACE] = props;

describe('the script on seeded graphs and at its bounds', () => {
  it('is certified and predicted, and its trace is read, on 200 graphs', async () => {
    let cyclic = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = randomDigraph(seed) as Graph;
      const e = await run(g);
      expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], `seed ${seed}`).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
      expect(tool.predict!(g, e.output!), `seed ${seed}`).toBe(true);
      cyclic += Number(!e.output!.acyclic);
    }
    expect(Math.min(cyclic, 200 - cyclic)).toBeGreaterThan(20);
  });

  it('gives the waves the plate\'s kernel gives, on the graphs the plate draws', async () => {
    let several = 0;
    for (const shape of kernel.inputs) {
      for (const n of [6, 60, 300]) {
        const g = makeGraph(shape, n, 3, 16 / 9, {});
        const { wave } = trace(kernel, g, { s: g.s, t: g.t, p: {} }).result as WavesResult;
        expect((await answer({ vertices: g.n, edges: Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e]]) })).wave, `${shape} ${n}`).toEqual([...wave]);
        several += Number(Math.max(...wave) > 1);
      }
    }
    expect(several).toBeGreaterThan(3);
  });

  it('holds at 300 vertices and 3000 edges: one chain of all, and the chain closed', async () => {
    const steps = Array.from({ length: 299 }, (_, v) => [v, v + 1]);
    const chords = Array.from({ length: 2700 }, (_, i) => [i % 290, (i % 290) + 1 + (i % 9)]);
    const open = await run({ vertices: 300, edges: [...steps, ...chords] });
    expect(open.verdict).toEqual({ ok: true, violations: [] });
    expect(open.output).toMatchObject({ acyclic: true, count: 300, widest: 1, removed: 300, edges_examined: 2999, left: [], cycle: [] });
    const closed = await run({ vertices: 300, edges: [...steps, ...chords, [299, 0]] });
    expect(closed.verdict).toEqual({ ok: true, violations: [] });
    expect(closed.output).toMatchObject({ acyclic: false, count: 0, widest: 0, removed: 0, edges_examined: 0 });
    expect(closed.output!.left).toHaveLength(300);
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
      expect(e.ownCheck).toBe(x.id === 'check-lies');
      expect((await run(x.input)).verdict!.ok).toBe(true);
    });
  }
  // each clause of check() alone, on an answer wrong in that one way
  it.each([
    ['a wave left out', REF, 'wave: wave,', 'wave: wave.extract(1),'],
    ['a wrong count', REF, 'count: waves.len(),', 'count: waves.len() + 1,'],
    ['a wrong width', REF, 'widest: widest,', 'widest: widest + 1,'],
    ['a wrong number removed', REF, 'removed: removed,', 'removed: removed - 1,'],
    ['the other verdict', REF, 'acyclic: left.len() == 0,', 'acyclic: left.len() != 0,'],
    ['a vertex listed in another wave', REF, 'waves: waves,', 'waves: { waves[3] = [6]; waves },'],
    ['an empty wave', REF, 'waves: waves,', 'waves: { waves[3] = []; waves },'],
    ['a vertex missing from its wave', REF, 'waves: waves,', 'waves: { waves[1].pop(); waves },'],
    ['a vertex left and taken', RING, 'left: left,', 'left: [0, 2, 3, 4],'],
    ['a vertex one wave late', RING, 'wave[v] = w + 1;', 'wave[v] = w + 1; if v == 5 { wave[v] = 0; }'],
    ['no cycle where one is', RING, 'cycle: cycle,', 'cycle: [],'],
    ['a cycle of edges that are not there', RING, 'cycle: cycle,', 'cycle: [3, 2, 1],'],
    ['a cycle that goes round twice', RING, 'cycle: cycle,', 'cycle: cycle + cycle,'],
  ])('the package\'s own check refuses %s', async (_, input, find, replace) => {
    const e = await run(input, mutate(source, [{ find, replace }]));
    expect([e.status, e.message, e.ownCheck]).toEqual(['ok', null, false]);
  });
});

describe('the oracle', () => {
  it('finds the longest chain by relaxing edges as the rounds do, on all 512 graphs of three vertices', () => {
    const pairs = [0, 1, 2].flatMap((u) => [0, 1, 2].map((v) => [u, v]));
    for (let mask = 0; mask < 512; mask++) {
      const g = { vertices: 3, edges: pairs.filter((_, i) => mask & (1 << i)) };
      const wave = [-1, -1, -1];
      for (const e of documentedWaves(g).events) if (e.event === 'take') wave[e.vertex] = e.wave;
      expect(longestChains(g), JSON.stringify(g)).toEqual(wave);
    }
  });

  it('refuses every mutant of the certificate module', async () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const g = randomDigraph(seed) as Graph;
      for (const [name, m] of Object.entries(tool.mutants(await answer(g), g))) {
        expect(named(g, m), `seed ${seed}: ${name}`).toContain(CHAIN);
        seen.add(name);
      }
    }
    expect(seen.size).toBe(5);
  });

  it('names the property each corrupted field breaks', async () => {
    const good = await answer(REF);
    for (const k of ['count', 'widest', 'removed']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual([CHAIN]);
    expect(named(REF, { ...good, waves: good.waves.map((w: number[]) => [...w].reverse()) })).toEqual([CHAIN]);
    expect(named(REF, { ...good, left: [9] })).toEqual([CHAIN]);
    expect(named(REF, { ...good, wave: good.wave.slice(0, -1) })).toContain(CHAIN);
    expect(named(REF, { ...good, wave: good.wave.map((w: number, v: number) => (v === 7 ? 4 : w)) })).toEqual([CHAIN, WAITS]);
    for (const k of ['vertices', 'edges', 'edges_examined']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual([WALK]);
    expect(named(REF, { ...good, events: undefined })).toEqual([TRACE]);
    expect(named(REF, { ...good, events: good.events.slice(0, -1) })).toEqual([TRACE]);
    expect(named(REF, {})).toEqual(props);
    // the same cycle from another vertex is a cycle too, but not the documented one
    const ring = await answer(RING);
    expect(named(RING, { ...ring, cycle: [2, 3, 1] })).toEqual([WALK]);
    expect(named(RING, { ...ring, cycle: [] })).toEqual([CHAIN, WALK]);
    expect(named(REF, { ...good, cycle: [0] })).toEqual([CHAIN, WALK]);
  });

  it('refuses a case that is wrong, says nothing or is not a request, and the opposite of every case', () => {
    const c = cases[0];
    for (const k of cases) {
      expect(oracle.caseError(k), k.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(k)), k.id).toMatch(/refused/);
    }
    expect(oracle.caseError({ ...c, input: { vertices: 0, edges: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/must expect/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, edges_examined: 5 } })).toMatch(/examine 12 edges/);
    const ring = cases.find((k) => k.id === 'behind-a-ring')!;
    expect(oracle.caseError({ ...ring, expect: { ...ring.expect, cycle: [2, 3, 1] } })).toMatch(/finds the cycle \[1,2,3\]/);
    expect(oracle.matchesCase(c, { ...c.expect, left: [0] })).toMatch(/^left is \[0\], expected/);
    expect(oracle.matchesCase(c, c.expect)).toBeNull();
  });
});

describe('the trace', () => {
  const adapter = ADAPTERS['wave-events'];
  it('is the events the script emitted, numbered, and refuses a list, a kind or a field that is not one', async () => {
    const { events } = await answer(REF);
    expect(adapter.frames(events)).toEqual(events.map((e: Out, i: number) => ({ step: i + 1, ...e })));
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ event: 'jump' }])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([{ event: 'free', vertex: '0', wave: 0 }])).toThrow(/vertex is "0"/);
  });

  it('is drawn step by step: who is free, who is taken and who is held back, with the caption of the event', async () => {
    const view = viewFor('wave-events');
    const count = (svg: string, what: string) => svg.split(what).length - 1;
    for (const input of [REF, RING]) {
      const out = await answer(input);
      const frames = adapter.frames(out.events) as unknown as WaveFrame[];
      for (let k = 0; k <= frames.length; k++) {
        const svg = view.svg(input, frames, k);
        const kinds = (e: string) => frames.slice(0, k).filter((f) => f.event === e).length;
        expect(svg).toContain(`data-contract-shown="${k}"`);
        expect([count(svg, 'data-state="taken"'), count(svg, 'data-state="free"'), count(svg, 'data-state="held back"')])
          .toEqual([kinds('take'), kinds('free') - kinds('take'), input.vertices - kinds('free')]);
        expect(svg).not.toMatch(/NaN|undefined/);
      }
      const end = wavesAt(frames, frames.length);
      expect(Array.from({ length: input.vertices }, (_, v) => end.wave.get(v) ?? -1)).toEqual(out.wave);
      expect(view.caption(frames, 0, 'step')).toMatch(/Before the first event/);
      expect(view.caption(frames, 1, 'step')).toBe(`Event 1 of ${frames.length}: nothing holds vertex 0 back any more: it is free for wave 0.`);
      expect(view.caption(frames, frames.findIndex((f) => f.event === 'take') + 1, 'step')).toMatch(/take vertex 0 in wave 0, and the edges that leave it\.$/);
      expect(view.caption(frames, 0, 'run')).toBe(`${frames.length} events in the trace the script emitted.`);
      expect(view.caption(frames.slice(0, 1), 0, 'run')).toBe('1 event in the trace the script emitted.');
    }
    // an edge to itself is a ring over its vertex, and a graph nothing can start on has one column
    expect(view.svg({ vertices: 1, edges: [[0, 0]] }, [], 0)).toMatch(/<circle[^>]*fill="none"[^>]*data-edge="0"/);
    for (const bad of [{ vertices: '<b>', edges: [] }, { vertices: 2, edges: [3] }, null]) expect(view.svg(bad, [], 3)).toMatch(/^<p class="text-xs">This request is out of range/);
  });
});
