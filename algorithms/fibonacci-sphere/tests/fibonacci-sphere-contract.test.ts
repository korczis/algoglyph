// The Algorithm Contract of the Fibonacci sphere (ADR 0031) against the script read from disk, run in
// the lab module as the IDE runs it: the reference cases, seeded graphs, the bounds, the broken
// variants, corrupted answers, and the oracle itself against a queue and the platform's cosine.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import {
  DIRECTIONS, distance, goldenAngle, lattice, MAX_EDGES, MAX_VERTICES, meanEdge, meanPair, ONE, placement, type SphereInput, meanError,
} from '../../../src/contract/fibonacci-sphere.mjs';
import { ADAPTERS, ORACLES, preconditionFailures, VALIDATORS } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { view } from '../../../src/contract/views/sphere-places';
import { testClient } from '../../../test/support/lab';
import { runFile } from '../../../test/support/package';

type Out = Record<string, any>;
const text = (f: string) => readFileSync(`algorithms/fibonacci-sphere/${f}`, 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
const source = text('algorithm.rhai');
const { cases, refused } = JSON.parse(text('cases.json')) as {
  cases: { id: string; input: SphereInput; expect: Out }[]; refused: { id: string; input: unknown; validator: string }[];
};
const oracle = ORACLES['sphere-in-160-bits'];
const props = contract.registry.properties;
const lab = testClient();
const run = (input: unknown, src = source) => evaluate(lab, contract, src, input);
const named = (input: unknown, out: unknown) => oracle.judge(input, out, props).violations.map((v) => v.property);

/** `m` edges among `n` vertices, loops and repeats included, the first one no loop; few edges leave
 * the graph in pieces. */
function seeded(seed: number, n: number, m: number): SphereInput {
  const r = rng(seed), at = () => Math.floor(r() * n);
  return { vertices: n, start: at(), edges: Array.from({ length: m }, (_, k) => (k ? [at(), at()] : [n - 1, 0])) };
}

describe('the script', () => {
  it.each(cases.map((c) => [c.id, c] as const))('answers the reference case %s', async (_, c) => {
    const e = await run(c.input);
    expect([e.status, e.message, e.verdict, e.ownCheck, e.frameError]).toEqual(['ok', null, { ok: true, violations: [] }, true, null]);
    expect(oracle.matchesCase(c, e.output)).toBeNull();
    expect(e.frames).toHaveLength(c.input.vertices);
  });

  it('is judged right on 60 seeded graphs, from scattered pieces to dense ones', async () => {
    const searches = new Set<boolean>();
    for (let seed = 1; seed <= 60; seed++) {
      const n = 2 + (seed * 7) % 45;
      const e = await run(seeded(seed, n, Math.max(1, Math.round(n * [0.4, 1, 3][seed % 3]))));
      expect([e.status, e.verdict, e.ownCheck], `seed ${seed}`).toEqual(['ok', { ok: true, violations: [] }, true]);
      searches.add((e.output as Out).searches > 1);
    }
    expect(searches.size).toBe(2);
  });

  it(`holds as the served tool at ${MAX_VERTICES} vertices and ${MAX_EDGES} edges`, async () => {
    const input = seeded(5, MAX_VERTICES, MAX_EDGES);
    const { output, check } = await runFile('fibonacci-sphere', input);
    expect([check, named(input, output)]).toEqual([true, []]);
  });

  it.each(refused.map((r) => [r.id, r] as const))('is not run on the refused request %s', async (_, r) => {
    expect(preconditionFailures(contract.registry.validators, r.input).map((f) => f.validator)).toEqual([r.validator]);
    expect((await run(r.input)).status).toBe('precondition');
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
});

describe('the oracle', () => {
  it('knows the golden angle and keeps every direction on the circle', () => {
    // π(3 − √5) = 2.39996322972865332223155550663361385312499901…
    const digits = 2399963229728653322231555506633613853124999n;
    const mine = (goldenAngle() * 10n ** 42n) / ONE;
    expect(mine).toBe(digits);
    for (const [i, [c, s]] of DIRECTIONS.entries()) {
      const off = c * c + s * s - ONE * ONE;
      expect(Number(off < 0n ? -off : off) / Number(ONE) / Number(ONE)).toBeLessThan(1e-44);
      // the platform's own cosine, good to the rounding of i times a rounded angle
      expect(distance(Math.cos(i * Math.PI * (3 - Math.sqrt(5))), c)).toBeLessThan(1e-12);
      expect(distance(Math.sin(i * Math.PI * (3 - Math.sqrt(5))), s)).toBeLessThan(1e-12);
    }
  });

  it('puts two and three points where the formula does, by hand', () => {
    expect(lattice(2).map((p) => Number((p[1] * 6n) / ONE))).toEqual([3, -3]);
    expect(distance(Math.sqrt(3) / 2, lattice(2)[0][0])).toBeLessThan(2e-16);
    // two points at heights ±1/2: d² = 1 + (3/4)(2 − 2 cos γ)
    expect(meanPair(2)).toBeCloseTo(Math.sqrt(1 + 1.5 * (1 - Math.cos(Math.PI * (3 - Math.sqrt(5))))), 14);
  });

  it('orders by layers as a queue does', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const input = seeded(seed, 30, 10 + seed);
      const seen = new Set<number>(), order: number[] = [];
      const beside = Array.from({ length: 30 }, () => [] as number[]);
      for (const [u, v] of input.edges) { beside[u].push(v); if (u !== v) beside[v].push(u); }
      for (const root of [input.start, ...beside.keys()]) {
        if (seen.has(root)) continue;
        const queue = [root];
        seen.add(root);
        for (const u of queue) for (const v of beside[u]) if (!seen.has(v)) { seen.add(v); queue.push(v); }
        order.push(...queue);
      }
      expect(placement(input).rows.map((r) => r.vertex), `seed ${seed}`).toEqual(order);
    }
  });

  it('names the property each corrupted field breaks', async () => {
    const { input } = cases[0];
    const good = (await run(input)).output as Out;
    const placed = good.placed as Out[];
    const ORDER = 'placed-breadth-first', POINTS = 'points-on-the-lattice', EVEN = 'evenly-spread', MEANS = 'chords-are-the-means', COUNT = 'counts-are-the-lists';
    const at = (k: number, change: Out) => ({ placed: placed.map((p, n) => (n === k ? { ...p, ...change } : p)) });
    const wrong: [Out, string[]][] = [
      [{ placed: undefined }, [ORDER, POINTS, EVEN]],
      [{ placed: placed.slice(1) }, [ORDER, POINTS, EVEN]],
      [at(3, { vertex: 2 }), [ORDER]],
      [at(3, { from: 1 }), [ORDER]],
      [at(5, { x: placed[5].x + 1e-15 }), [POINTS]],
      [at(5, { x: null }), [POINTS, EVEN]],
      [at(5, { x: placed[4].x, y: placed[4].y, z: placed[4].z }), [POINTS, EVEN]],
      // the same height on the far side: the caps hold, the neighbours do not
      [at(6, { x: -placed[6].x, z: -placed[6].z }), [POINTS, EVEN]],
      [{ mean_edge_chord: good.mean_edge_chord + 1e-13 }, [MEANS]],
      [{ mean_pair_chord: good.mean_pair_chord - 1e-13 }, [MEANS]],
      // what only reads as the number is not the number
      [{ mean_edge_chord: String(good.mean_edge_chord) }, [MEANS]],
      [{ mean_pair_chord: [good.mean_pair_chord] }, [MEANS]],
      [{ mean_edge_chord: NaN }, [MEANS]],
      [at(5, { x: String(placed[5].x) }), [POINTS, EVEN]],
      [{ mean_pair_chord: 4 / 3 }, [MEANS]],
      [{ mean_pair_chord: undefined }, [MEANS]],
      [{ edges_examined: 13 }, [COUNT]],
      [{ searches: 1 }, [COUNT]],
    ];
    for (const [change, violated] of wrong) expect(named(input, { ...good, ...change }), JSON.stringify(change)).toEqual(violated);
  });

  it('bounds a mean by its additions, below 1e-12 for every request, and matches no case to a string', () => {
    expect(meanError(MAX_EDGES)).toBeLessThan(1e-12);
    expect(meanError(2 * MAX_VERTICES)).toBeLessThan(meanError(MAX_EDGES));
    // the coordinates alone: 2√3 · 5e-16, and 8 roundings of a number of at most 2
    expect(meanError(0)).toBeCloseTo(2 * Math.sqrt(3) * 5e-16 + 16 * 2 ** -53, 28);
    const c = cases[0], placed = c.expect.order.map((vertex: number) => ({ vertex }));
    expect(oracle.matchesCase(c, { ...c.expect, placed })).toBeNull();
    expect(oracle.matchesCase(c, { ...c.expect, placed, mean_edge_chord: String(c.expect.mean_edge_chord) })).toMatch(/expected/);
  });

  it('refuses a reference case that is wrong, or outside the bounds, and matches only the right answer', () => {
    for (const c of cases) {
      expect(oracle.caseError(c), c.id).toBeNull();
      expect(oracle.caseError(oracle.contradict(c)), c.id).toMatch(/the oracle finds/);
      expect(oracle.matchesCase(c, { placed: [] }), c.id).toMatch(/expected/);
      expect(c.expect.mean_edge_chord).toBe(Number(meanEdge(c.input).toFixed(9)));
    }
    expect(oracle.caseError({ input: { vertices: 1 }, expect: {} })).toMatch(/precondition/);
    expect(VALIDATORS['graph-for-the-sphere'].check(null)).toMatch(/vertices/);
  });

  it('shows only what the script listed', () => {
    const { frames } = ADAPTERS['sphere-places'];
    const row = { vertex: 0, from: -1, x: 0.5, y: 0.5, z: 0 };
    expect(frames([row])).toEqual([{ step: 1, ...row }]);
    expect(() => frames('none')).toThrow(/not a list/);
    for (const bad of [{ vertex: 0.5 }, { from: '0' }, { x: 9 }, { z: null }]) expect(() => frames([row, { ...row, ...bad }])).toThrow(/trace step 2/);
  });
});

describe('the picture', () => {
  const drawn = (svg: string, what: RegExp) => svg.match(what)?.length ?? 0;

  it('shows the points taken, the edges between them and the vertex just met', async () => {
    const { input } = cases[0];
    const { frames } = await run(input);
    expect(drawn(view.svg(input, frames!, 0), /data-vertex/g)).toBe(0);
    const second = view.svg(input, frames!, 2);
    expect([drawn(second, /data-vertex/g), drawn(second, /data-edge/g), drawn(second, /data-met/g), drawn(second, /<text/g)]).toEqual([2, 1, 1, 2]);
    // vertex 9 starts the second search: nothing leads to it
    const tenth = view.svg(input, frames!, 10);
    expect([drawn(tenth, /data-vertex/g), drawn(tenth, /data-met/g)]).toEqual([10, 0]);
    expect(drawn(view.svg(input, frames!, 12), /data-edge/g)).toBe(13);
    expect(view.caption(frames!, 1, 'step')).toBe('Vertex 0 starts a search and takes place 0 of 12, at height 0.917');
    expect(view.caption(frames!, 5, 'step')).toBe('Vertex 2 was met from vertex 1 and takes place 4 of 12, at height 0.250');
    expect(view.caption(frames!, 12, 'run')).toBe('12 vertices placed in the trace the script emitted.');
    expect(view.caption([], 1, 'step')).toBe('No vertex has a point yet.');
  });

  it('keeps every point inside the sphere it draws, numbers few vertices and draws no bad request', async () => {
    const input = seeded(3, 200, 300);
    const { frames } = await run(input);
    const svg = view.svg(input, frames!, 200);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    expect(drawn(svg, /<text/g)).toBe(0);
    const dots = [...svg.matchAll(/data-vertex[^>]* cx="([^"]+)" cy="([^"]+)"/g)];
    expect(dots).toHaveLength(200);
    for (const [, x, y] of dots) expect(Math.hypot(Number(x) - 320, Number(y) - 180)).toBeLessThanOrEqual(160.2);
    expect(view.svg({ vertices: 0 }, [], 0)).toMatch(/out of range/);
  });
});
