// The Rhai package of fibonacci-sphere against the plate's kernel, bit for bit, on the plate's own
// graphs and on random rows; the stated error and spread measured on every point of every size the
// package allows; and the mean over all pairs against every order of a small graph.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COORDINATE_ERROR, DIRECTIONS, distance, lattice, MAX_EDGES, MAX_VERTICES, ONE, SPACING } from '../../../src/contract/fibonacci-sphere.mjs';
import { goldenDirection, LAST } from '../../../src/core/golden';
import { build, makeGraph, type Graph } from '../../../src/engines/graph/graph';
import { trace, type GraphKernel } from '../../../src/engines/graph/trace';
import { fibonacciPoint, kernel, type SphereResult } from '../../../src/kernels/graph/fibonacci-sphere';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { testClient } from '../../../test/support/lab';
import { checkFile, runFile } from '../../../test/support/package';

const ID = 'fibonacci-sphere';
const path = (n: number) => Array.from({ length: n - 1 }, (_, i) => [i, i + 1]);

describe('fibonacci-sphere (algorithm.rhai)', () => {
  /** The plate's own inputs (its grid of 400 rounds to 405, past the package's bound), and random rows in any order with loops, repeats, pieces and any start. */
  const graphs = (): [string, Graph, number][] => [
    ...kernel.inputs.flatMap((shape) => [[4, 7], [16, 4242], [160, 4242], [380, 7]].map(([n, seed]): [string, Graph, number] =>
      [`${shape} ${n}`, makeGraph(shape, n, seed, 16 / 9), seed])),
    ...Array.from({ length: 40 }, (_, k): [string, Graph, number] => {
      const r = rng(900 + k), n = 2 + Math.floor(r() * 60), at = () => Math.floor(r() * n), zeros = new Array<number>(n).fill(0);
      const rows = Array.from({ length: 1 + Math.floor(r() * 2 * n) }, (_, i) => (i ? [at(), at(), 1] : [n - 1, 0, 1]));
      return [`random ${k}`, build('random', zeros, zeros, rows as never, false, { s: at() }), k];
    }),
  ];

  it('gives the same bits as the plate’s kernel on the plate’s inputs and on random rows', async () => {
    for (const [name, g, seed] of graphs()) {
      const { output, check } = await runFile(ID, { vertices: g.n, start: g.s, edges: g.eu.map((u, e) => [u, g.ev[e]]) });
      const t = trace(kernel as GraphKernel<SphereResult>, g, { s: g.s, t: g.t, p: {} }, seed);
      const r = t.result!;
      const placed = output.placed as { vertex: number; x: number; y: number; z: number }[];
      expect(check).toBe(true);
      expect(placed.map((p) => r.slot[p.vertex])).toEqual(placed.map((_, i) => i));
      for (const [i, p] of placed.entries()) expect([p.x, p.y, p.z], `${name}, place ${i}`).toEqual(r.at[i]);
      expect([output.mean_edge_chord, output.mean_pair_chord], name).toEqual([r.meanChord, r.randomChord]);
      expect([output.edges_examined, placed.length], name).toEqual([t.counts.scans, t.counts.places]);
    }
  });

  it('its check refuses a wrong point, order, mean and count', async () => {
    const input = { vertices: 6, start: 0, edges: [[0, 5], [4, 0], [0, 3], [1, 2]] };
    const { output } = await runFile(ID, input);
    const placed = output.placed as Record<string, number>[];
    const swap = (i: number, j: number) => placed.map((p, k) => (k === i || k === j
      ? { ...p, vertex: placed[k === i ? j : i].vertex, from: placed[k === i ? j : i].from } : p));
    expect(placed.map((p) => p.vertex)).toEqual([0, 5, 4, 3, 1, 2]);
    expect(await checkFile(ID, input, output)).toBe(true);
    for (const lie of [
      { placed: placed.slice(1) },
      { placed: placed.map((p) => ({ ...p, vertex: 0 })) },
      { placed: placed.map((p) => ({ ...p, z: -p.z })) },
      { placed: swap(1, 2) },
      { placed: swap(3, 4) },
      { placed: swap(4, 5) },
      { placed: placed.map((p) => (p.vertex === 2 ? { ...p, from: 0 } : p)) },
      { mean_edge_chord: 1.2 }, { mean_pair_chord: 4 / 3 }, { edges_examined: 4 }, { searches: 1 },
    ]) expect(await checkFile(ID, input, { ...output, ...lie }), JSON.stringify(lie).slice(0, 80)).toBe(false);
  });

  it('its check allows what rounding can do at each size, and refuses what is past it', async () => {
    const u = 2 ** -53;
    const lab = testClient(), source = readFileSync(`algorithms/${ID}/algorithm.rhai`, 'utf8');
    const env = await lab.ask({ op: 'eval', script: `${source}\n[mean_slack(2, 1), mean_slack(4, 4000), mean_slack(400, 79800), rounding()]` });
    const exact = [2 ** 1.5 * 190 + 44, 190 * 8 + 16_040, 190 * 8000 + 319_240, 1].map((v) => v * u);
    ((env as { result: { value: number[] } }).result.value).forEach((v, k) => expect(v / exact[k]).toBeCloseTo(1, 14));
    for (const [n, m] of [[2, 1], [12, 40], [90, 9], [400, 1], [400, MAX_EDGES]]) {
      const r = rng(n + m), at = () => Math.floor(r() * n);
      const input = { vertices: n, start: n - 1, edges: Array.from({ length: m }, (_, k) => (k ? [at(), at()] : [0, n - 1])) };
      const { output, check } = await runFile(ID, input);
      expect(check, `${n} points, ${m} edges`).toBe(true);
      // an answer of 400 points judged on its own is past what one cell may compute
      if (n > 90) continue;
      const placed = output.placed as Record<string, number>[], last = placed.length - 1;
      const point = 470 * n * u, mean = (k: number) => (190 * n ** 1.5 + 4 * k + 40) * u;
      const moved = (by: number) => ({ placed: placed.map((p, k) => (k === last ? { ...p, x: p.x + by } : p)) });
      const pairs = (n * (n - 1)) / 2;
      for (const [change, want] of [
        [moved(0.98 * point), true], [moved(1.02 * point), false],
        [{ mean_edge_chord: (output.mean_edge_chord as number) + 0.98 * mean(m) }, true], [{ mean_edge_chord: (output.mean_edge_chord as number) + 1.02 * mean(m) }, false],
        [{ mean_pair_chord: (output.mean_pair_chord as number) - 0.98 * mean(pairs) }, true], [{ mean_pair_chord: (output.mean_pair_chord as number) - 1.02 * mean(pairs) }, false],
      ] as const) expect(await checkFile(ID, input, { ...output, ...change }), `${n} points, ${m} edges: ${JSON.stringify(change).slice(0, 40)}`).toBe(want);
    }
  }, 120_000);

  it('names its refusal, and its check says no, for the first number past the last vertex', async () => {
    const edges = [[0, 1], [1, 2]], input = { vertices: 3, start: 0, edges };
    await expect(runFile(ID, { ...input, start: 3 })).rejects.toThrow('start is not a vertex');
    for (const e of [[3, 0], [0, 3]]) await expect(runFile(ID, { ...input, edges: [...edges, e] })).rejects.toThrow('an edge joins two of the vertices');
    const { output } = await runFile(ID, input);
    const placed = output.placed as Record<string, number>[];
    // an answer, not an error while reading past the end of a list
    for (const vertex of [3, -1]) expect(await checkFile(ID, input, { ...output, placed: placed.map((p, k) => (k === 2 ? { ...p, vertex } : p)) })).toBe(false);
  });

  it('refuses a request it cannot answer', async () => {
    const edges = [[0, 1]];
    await expect(runFile(ID, { vertices: 1, start: 0, edges: [[0, 0]] })).rejects.toThrow();
    await expect(runFile(ID, { vertices: 401, start: 0, edges })).rejects.toThrow();
    await expect(runFile(ID, { vertices: 3, start: 3, edges })).rejects.toThrow(/not a vertex/);
    await expect(runFile(ID, { vertices: 3, start: 0, edges: [] })).rejects.toThrow(/without an edge/);
    await expect(runFile(ID, { vertices: 3, start: 0, edges: [[1, 1]] })).rejects.toThrow(/without an edge/);
    await expect(runFile(ID, { vertices: 3, start: 0, edges: [[0, 1, 2]] })).rejects.toThrow(/\[from, to\]/);
    await expect(runFile(ID, { vertices: 3, start: 0, edges: [[0, 3]] })).rejects.toThrow(/two of the vertices/);
  });
});

describe('the lattice, measured on every point of every size allowed', () => {
  it('keeps every coordinate within the stated error of 160-bit integers', () => {
    let turn = 0, worst = 0;
    for (let i = 0; i < MAX_VERTICES; i++) for (const k of [0, 1]) turn = Math.max(turn, distance(goldenDirection(i)[k], DIRECTIONS[i][k]));
    for (let n = 2; n <= MAX_VERTICES; n++) {
      const exact = lattice(n);
      for (let i = 0; i < n; i++) for (const k of [0, 1, 2]) worst = Math.max(worst, distance(fibonacciPoint(i, n)[k], exact[i][k]));
    }
    expect(turn).toBeLessThan(3e-16);
    expect(worst).toBeLessThan(COORDINATE_ERROR);
    // the bound is not idle: the worst coordinate uses most of it
    expect(worst).toBeGreaterThan(COORDINATE_ERROR / 2);
  });

  it('keeps the directions within 3e-16 up to the 405 points of the plate’s largest grid, and refuses any other count', () => {
    expect(makeGraph('grid', kernel.n!.max, 7, 16 / 9).n).toBe(405);
    const times = (a: bigint, b: bigint) => (a * b) / ONE;
    const [c, s] = DIRECTIONS[MAX_VERTICES - 1];
    for (let k = 1; k <= 5; k++) {
      const [a, b] = DIRECTIONS[k], got = goldenDirection(MAX_VERTICES - 1 + k);
      expect(distance(got[0], times(c, a) - times(s, b))).toBeLessThan(3e-16);
      expect(distance(got[1], times(c, b) + times(s, a))).toBeLessThan(3e-16);
    }
    expect(goldenDirection(LAST).every(Number.isFinite)).toBe(true);
    for (const i of [-1, 0.5, LAST + 1, NaN]) expect(() => goldenDirection(i), String(i)).toThrow(RangeError);
  });

  it('keeps every nearest neighbour between 2.6 and 3.6 over √n', () => {
    let least = 9, most = 0;
    for (let n = 2; n <= MAX_VERTICES; n++) {
      const p = Array.from({ length: n }, (_, i) => fibonacciPoint(i, n));
      const near = new Array<number>(n).fill(9);
      for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) {
        const d = (p[i][0] - p[j][0]) ** 2 + (p[i][1] - p[j][1]) ** 2 + (p[i][2] - p[j][2]) ** 2;
        if (d < near[i]) near[i] = d;
        if (d < near[j]) near[j] = d;
      }
      least = Math.min(least, Math.sqrt(Math.min(...near) * n));
      most = Math.max(most, Math.sqrt(Math.max(...near) * n));
    }
    expect(least).toBeGreaterThan(SPACING[0]);
    expect(most).toBeLessThan(SPACING[1]);
  });

  it('is the same bits in the script, for every point of every size', async () => {
    const lab = testClient(), source = readFileSync(`algorithms/${ID}/algorithm.rhai`, 'utf8');
    for (let from = 2; from <= MAX_VERTICES; from += 20) {
      const to = Math.min(MAX_VERTICES, from + 19);
      const script = `${source}\nlet all = [];\nfor n in ${from}..${to + 1} {\n  let of = [];\n  for i in 0..n { of += point(i, n); }\n  all.push(of);\n}\nall`;
      const env = await lab.ask({ op: 'eval', script });
      if (!env.ok) throw new Error(env.error.message);
      const all = (env.result as { value: number[][] }).value;
      expect(all).toHaveLength(to - from + 1);
      all.forEach((of, k) => {
        const want = Array.from({ length: from + k }, (_, i) => fibonacciPoint(i, from + k)).flat();
        if (JSON.stringify(of) !== JSON.stringify(want)) expect(of, `${from + k} points`).toEqual(want);
      });
    }
  }, 120_000);

  it('gives a graph the mean over all pairs when its orders are averaged', async () => {
    const input = { vertices: 6, start: 0, edges: [...path(6), [2, 2]] };
    const at = Array.from({ length: 6 }, (_, i) => fibonacciPoint(i, 6));
    const chord = (i: number, j: number) => Math.hypot(...[0, 1, 2].map((k) => at[i][k] - at[j][k]));
    let sum = 0, orders = 0;
    const go = (slot: number[]) => {
      if (slot.length < 6) { for (let i = 0; i < 6; i++) if (!slot.includes(i)) go([...slot, i]); return; }
      sum += path(6).reduce((s, [u, v]) => s + chord(slot[u], slot[v]), 0) / 5;
      orders++;
    };
    go([]);
    expect(orders).toBe(720);
    expect((await runFile(ID, input)).output.mean_pair_chord).toBeCloseTo(sum / orders, 12);
  });
});
