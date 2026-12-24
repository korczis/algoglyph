// The Algorithm Contract of the direction-optimizing BFS (ADR 0031) against the script read from
// disk, run in the lab module (the Rust runtime in wasm) as the IDE runs it: seeded graphs, the
// bounds, the broken variants of the exercises, corrupted answers, the oracle itself against every
// path of every small graph, and the trace view.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, hopsByRelaxation, predictDirectionBfs, randomLinkGraph, rng, type LinkGraph } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { MAX_FROM_ONE, MAX_LINKS, MAX_VERTICES, MAX_WEIGHT } from '../../../src/contract/direction-optimizing-bfs.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { viewFor } from '../../../src/contract/views';
import { levelsAt, type LevelFrame } from '../../../src/contract/views/level-events';
import { testClient } from '../../../test/support/lab';
import { run as invoke } from '../../../test/support/package';

type Out = Record<string, any>;
const ID = 'direction-optimizing-bfs';
const text = (f: string) => readFileSync(`algorithms/${ID}/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: LinkGraph; expect: Out }[];
const props = contract.registry.properties;
const oracle = ORACLES['hops-by-relaxation'];
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const answer = async (input: LinkGraph): Promise<Out> => (await run(input)).output!;
const named = (input: LinkGraph, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);
const caseOf = (id: string) => cases.find((c) => c.id === id)!;
const REF = caseOf('reference-site').input;
const TOOL = CERTIFIED[`algoglyph_${ID}`];
const g = (links: unknown, over: object = {}) => ({ links, source: 0, alpha: 14, beta: 24, ...over });

/** The length of the shortest simple path from the source to w, by trying every one; -1 for none. */
function byEveryPath(links: number[][], w: number): number {
  let best = -1;
  const walk = (p: number[]) => {
    const u = p[p.length - 1];
    if (u === w) { if (best < 0 || p.length - 1 < best) best = p.length - 1; return; }
    for (const v of links[u]) if (!p.includes(v)) walk([...p, v]);
  };
  walk([0]);
  return best;
}

describe('the script on seeded graphs and at its bounds', () => {
  it('is certified, keeps its own check and follows the documented run on 300 graphs, from both sides', async () => {
    const seen = { up: 0, back: 0, unreached: 0, dearer: 0, cheaper: 0 };
    for (let seed = 1; seed <= 300; seed++) {
      const q = randomLinkGraph(seed);
      const e = await run(q);
      expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError], `seed ${seed}`).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
      const o = e.output as Out;
      expect(e.frames).toHaveLength(o.events.length);
      expect(TOOL.certify(q, o).ok, `seed ${seed}`).toBe(true);
      const sides = o.events.filter((x: Out) => x.event === 'level').map((x: Out) => x.direction).join(' ');
      if (o.bottom_up_levels) seen.up++;
      if (/up down/.test(sides)) seen.back++;
      if (o.reachable < q.links.length) seen.unreached++;
      if (o.edges_examined > o.top_down_edges) seen.dearer++;
      if (o.edges_examined < o.top_down_edges) seen.cheaper++;
    }
    for (const [what, count] of Object.entries(seen)) expect(count, what).toBeGreaterThan(10);
  });

  it('gives the same distances whatever alpha and beta are, and with alpha 0 the plain search', async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const q = randomLinkGraph(seed);
      const plain = await answer({ ...q, alpha: 0 });
      expect([plain.bottom_up_levels, plain.edges_examined]).toEqual([0, plain.top_down_edges]);
      for (const [alpha, beta] of [[1, 1], [14, 24], [MAX_WEIGHT, MAX_WEIGHT]]) expect((await answer({ ...q, alpha, beta })).distance).toEqual(plain.distance);
    }
  });

  it(`answers ${MAX_VERTICES} vertices with ${MAX_LINKS} links as a served tool, and examines a small part of them`, async () => {
    const r = rng(7), pick = () => Math.floor(r() * MAX_VERTICES);
    const links = Array.from({ length: MAX_VERTICES }, (_, v) => Array.from({ length: 48 }, (_, k) => (k < 24 ? k : v < 24 || k > 26 ? pick() : v)));
    for (let left = MAX_LINKS - links.length * 48, v = 0; left > 0; left--, v = (v + 1) % MAX_VERTICES) links[v].push(pick());
    const q = g(links) as LinkGraph;
    expect(preconditionFailures(contract.registry.validators, q)).toEqual([]);
    const o = await invoke(ID, q);
    expect(oracle.judge(q, o, props)).toEqual({ ok: true, violations: [] });
    expect(o).toMatchObject({ edges: MAX_LINKS, reachable: MAX_VERTICES });
    expect(o.edges_examined as number).toBeLessThan((o.top_down_edges as number) / 4);
  }, 60_000);

  it('meets the runtime\'s limit when a deep search stays bottom-up beside a crowd it cannot reach, as documented, and not with alpha 0', async () => {
    const chain = 100, crowd = 200;
    const links = Array.from({ length: chain + crowd }, (_, v) => (v < chain - 1 ? [v + 1] : v < chain ? [] : Array.from({ length: 995 }, (_, k) => chain + ((v + k) % crowd))));
    links[0].push(2);
    const q = g(links, { alpha: MAX_WEIGHT, beta: MAX_WEIGHT }) as LinkGraph;
    expect(preconditionFailures(contract.registry.validators, q)).toEqual([]);
    await expect(invoke(ID, q)).rejects.toThrow(/operation/i);
    expect(await invoke(ID, { ...q, alpha: 0 })).toMatchObject({ reachable: chain, bottom_up_levels: 0 });
  }, 60_000);

  it.each([
    [null, /links must be/], [g('none'), /links must be/], [g([]), /1 to 4096 lists/], [g(Array(MAX_VERTICES + 1).fill([])), /1 to 4096 lists/],
    [g([[1], 2]), /vertex 1 must be a list/], [g([[2], []]), /vertex 0 must be a list of vertices, 0 to 1/], [g([[0.5]]), /vertex 0/], [g([[-1]]), /vertex 0/],
    [g([[], Array(MAX_FROM_ONE + 1).fill(0)]), /at most 65536 links from one vertex, and vertex 1 has 65537/],
    [g(Array(4).fill(Array(MAX_LINKS / 4 + 1).fill(0))), /200000 links in all/],
    [g([[]], { source: 1 }), /source must/], [g([[]], { source: '0' }), /source must/],
    [g([[]], { alpha: -1 }), /alpha must/], [g([[]], { alpha: 1.5 }), /alpha must/], [g([[]], { beta: 0 }), /beta must/], [g([[]], { beta: MAX_WEIGHT + 1 }), /beta must/],
  ])('refuses the request %# before the script runs', async (input, why) => {
    expect(preconditionFailures(contract.registry.validators, input)[0].message).toMatch(why);
    expect((await run(input)).status).toBe('precondition');
  });

  it('refuses in the script too what only it can see, for a caller without the contract', async () => {
    await expect(invoke(ID, g([[1]]))).rejects.toThrow(/a link leads to a vertex/);
    await expect(invoke(ID, g([[]], { source: 3 }))).rejects.toThrow(/source is a vertex/);
    await expect(invoke(ID, g(Array(4).fill(Array(MAX_LINKS / 4 + 1).fill(0))))).rejects.toThrow(/200000 links/);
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
  it('the package\'s own check refuses each kind of wrong answer', async () => {
    // `end` replaces the answer after the run, so check() reads a corrupted output
    const own = async (end: string, q: LinkGraph = REF) => (await run(q, mutate(source, [{ find: '    #{\n        vertices: n,', replace: `    ${end}\n    #{\n        vertices: n,` }]))).ownCheck;
    expect(await own('')).toBe(true);
    for (const end of [
      'distance[source] = 1;', 'parent[source] = 1;', 'distance.push(0);', 'parent.push(0);', 'distance[14] = 5;', 'distance[14] = 3;', 'distance[14] = -1;',
      'parent[14] = 0;', 'parent[14] = -1;', 'distance[15] = 1;', 'parent[15] = 0;', 'reachable += 1;',
    ]) expect(await own(end), end).toBe(false);
  });
});

describe('the oracle', () => {
  it('gives the shortest of all paths, on all 4096 graphs of four vertices', () => {
    const pairs = [0, 1, 2, 3].flatMap((u) => [0, 1, 2, 3].filter((v) => v !== u).map((v) => [u, v]));
    for (let mask = 0; mask < 4096; mask++) {
      const links: number[][] = [[], [], [], []];
      pairs.forEach(([u, v], i) => { if (mask & (1 << i)) links[u].push(v); });
      const d = hopsByRelaxation({ links, source: 0 });
      expect(d, `${mask}`).toEqual([0, 1, 2, 3].map((w) => byEveryPath(links, w)));
      // what the Lean file proves: both sides find the same level
      const up = predictDirectionBfs({ links, source: 0, alpha: MAX_WEIGHT, beta: MAX_WEIGHT });
      const down = predictDirectionBfs({ links, source: 0, alpha: 0, beta: 1 });
      expect(up.levels.map((l) => l.found)).toEqual(down.levels.map((l) => l.found));
    }
  });

  it('refuses every mutant of the certificate module', async () => {
    let refused = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const q = randomLinkGraph(seed);
      const good = await answer(q);
      expect(TOOL.predict!(q, good)).toBe(true);
      for (const [name, m] of Object.entries(TOOL.mutants(good, q))) {
        expect(TOOL.certify(q, m).ok, `seed ${seed}: ${name}`).toBe(false);
        expect(named(q, m).length, `seed ${seed}: ${name}`).toBeGreaterThan(0);
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(100);
    expect(TOOL.certify(REF, {}).reasons).toHaveLength(5);
  });

  it('names the property each corrupted field breaks', async () => {
    const good = await answer(REF);
    const put = (k: string, v: number, x: number) => ({ ...good, [k]: good[k].map((y: number, w: number) => (w === v ? x : y)) });
    expect(named(REF, put('distance', 14, 5))).toEqual(['fewest-links']);
    expect(named(REF, { ...good, distance: good.distance.slice(1) })).toEqual(['fewest-links']);
    expect(named(REF, put('parent', 14, 0))).toEqual(['parent-one-link-nearer', 'level-trace-replays']);
    // vertex 5 may as well come from 2, but the run came from 1: only the trace knows
    expect([good.parent[5], named(REF, put('parent', 5, 2))]).toEqual([1, ['level-trace-replays']]);
    for (const k of ['vertices', 'edges', 'source', 'reachable', 'farthest', 'edges_examined', 'top_down_edges', 'bottom_up_levels']) expect(named(REF, { ...good, [k]: good[k] + 1 }), k).toEqual(['link-counts-recount']);
    expect(named(REF, { ...good, events: good.events.map((e: Out) => (e.level === 1 ? { ...e, direction: 'down' } : e)) })).toEqual(['side-by-the-rule', 'level-trace-replays']);
    expect(named(REF, { ...good, events: good.events.slice(0, -1) })).toEqual(['side-by-the-rule', 'level-trace-replays']);
    expect(named(REF, { ...good, events: [...good.events, { event: 'jump' }] })).toEqual(['level-trace-replays']);
    expect(named(REF, {})).toEqual(props);
  });

  it('refuses a case that is wrong, says nothing or is not a request, and the opposite of every case', () => {
    const c = cases[0];
    for (const k of cases) {
      expect(oracle.caseError(k), k.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(k)), k.id).toMatch(/^expects reachable is/);
    }
    expect(oracle.caseError({ ...c, input: g([]) })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/must expect distance, reachable, edges_examined/);
    expect(oracle.matchesCase(c, { ...c.expect, reachable: 0 })).toMatch(/^reachable is 0, expected/);
    expect(oracle.matchesCase(c, c.expect)).toBeNull();
  });
});

describe('the trace', () => {
  const adapter = ADAPTERS['level-events'];
  it('is the events the script emitted, numbered, and refuses a list, a kind or a field that is not one', async () => {
    const { events } = await answer(REF);
    expect(adapter.frames(events)).toEqual(events.map((e: Out, i: number) => ({ step: i + 1, ...e })));
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([null])).toThrow(/unknown event kind/);
    expect(() => adapter.frames([{ event: 'level', level: 0, direction: 'sideways', frontier: 1, examined: 0, found: 0 }])).toThrow(/direction is "sideways", not down\|up/);
  });

  it('is refused by the oracle when a field is text instead of a number, or is one the event does not declare', async () => {
    const o = await answer(REF);
    for (const change of [{ vertex: '0' }, { level: 9 }]) {
      const events = o.events.map((e: Out, i: number) => (i ? e : { ...e, ...change }));
      expect(oracle.judge(REF, { ...o, events }, props).violations.map((v: Out) => v.id ?? v.property)).toEqual(['level-trace-replays']);
    }
  });

  it('is drawn step by step: the vertices reached, the links they came by, each level with its side and cost', async () => {
    const view = viewFor('level-events');
    const frames = adapter.frames((await answer(REF)).events) as unknown as LevelFrame[];
    const count = (svg: string, what: string) => svg.split(what).length - 1;
    for (let k = 0; k <= frames.length; k++) {
      const svg = view.svg(REF, frames, k);
      const { reached, done } = levelsAt(frames, k);
      const now = reached.flat().length;
      expect(svg).toContain(`data-contract-shown="${k}"`);
      expect([count(svg, 'data-vertex='), count(svg, 'data-tree='), count(svg, 'data-level=')]).toEqual([now, Math.max(0, now - 1), done.length]);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
    const whole = view.svg(REF, frames, frames.length);
    expect(whole.match(/data-side="[a-z-]+"/g)).toEqual(['top-down', ...Array(4).fill('bottom-up')].map((s) => `data-side="${s}"`));
    expect(whole).toMatch(/aria-label="Distances from vertex 0 over 16 vertices: .* 15 vertices reached, 5 levels finished, 27 links examined"/);
    expect(view.caption(frames, 0, 'step')).toBe('Before the first step: no vertex is reached.');
    expect(view.caption(frames, 1, 'step')).toBe(`Step 1 of ${frames.length}: the search starts at vertex 0, distance 0.`);
    expect(view.caption(frames, 2, 'step')).toMatch(/: vertex 1 is reached from vertex 0, distance 1\.$/);
    expect(view.caption(frames, 5, 'step')).toMatch(/: level 0 is finished top-down: from 1 on the frontier, 3 links examined, 3 found\.$/);
    expect(view.caption(frames, frames.length, 'step')).toMatch(/: level 4 is finished bottom-up: /);
    expect([view.caption(frames, 0, 'run'), view.caption(frames.slice(0, 1), 0, 'run')]).toEqual([`${frames.length} steps in the trace the script emitted.`, '1 step in the trace the script emitted.']);
    // a gap in the levels of an edited script leaves an empty column, never an error
    expect(levelsAt([{ step: 1, event: 'reach', vertex: 1, distance: 2, parent: 0 }], 1).reached).toEqual([[], [], [expect.anything()]]);
    const far = [{ step: 1, event: 'reach', vertex: 1, distance: 200000, parent: 0 }] as LevelFrame[];
    expect(view.svg(REF, far, 1)).toContain('data-vertex="1"');
    for (const bad of [null, g('<b>'), g([['<b>']])]) expect(view.svg(bad, frames, 3)).toMatch(/^<p class="text-xs">This request is out of range/);
  });

  it('shows no words where a column has no room for them', async () => {
    const chain = g(Array.from({ length: 40 }, (_, v) => (v < 39 ? [v + 1] : []))) as LinkGraph;
    const frames = adapter.frames((await answer(chain)).events);
    expect(viewFor('level-events').svg(chain, frames, frames.length)).toMatch(/<text class="hidden"[^>]*>top-down/);
  });
});
