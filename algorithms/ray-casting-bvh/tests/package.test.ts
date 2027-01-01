// The package (algorithm.rhai, run from the file in the tree) against the hierarchy the plate draws
// with, against brute force written apart from both, and against results that lie. The plate computes
// in floating point, so the two are compared on rays in general position: none through the border of a
// triangle or along the face of a box, which exact arithmetic decides and rounding may not.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import cases from '../cases.json';
import { Mesh, newHit } from '../../../src/plates/_shared/raytrace/bvh';
import { ADAPTERS, earlier, nearest, ORACLES, pierce, plant, PROPERTIES, VALIDATORS, type Request, type Result } from '../../../src/contract/ray-casting-bvh.mjs';
import { ADAPTER, view } from '../../../src/contract/views/bvh-walk';
import { checkFile, example, ints, runFile } from '../../../test/support/package';
import { testClient } from '../../../test/support/lab';

const ID = 'ray-casting-bvh';
const ORACLE = ORACLES['bvh-brute-force'];
const ALL = Object.keys(PROPERTIES);
const cast = async (input: Request): Promise<Result> => {
  const { output, check } = await runFile(ID, input);
  expect(check).toBe(true);
  return output as unknown as Result;
};

/** `n` triangles of side up to `size` and `m` rays from all around, from a seeded generator. */
function scene(n: number, m: number, size: number, seed: number): Pick<Request, 'triangles' | 'rays'> {
  const r = ints(6 * n + 9 * n + 6 * m, 1 << 20, seed);
  let k = 0;
  const next = (lo: number, hi: number) => lo + (r[k++ % r.length] >> 4) % (hi - lo + 1);
  const triangles = Array.from({ length: n }, () => {
    const at = [next(-60, 60), next(-60, 60), next(-60, 60)];
    return [0, 1, 2].flatMap(() => at.map((c) => Math.max(-100, Math.min(100, c + next(-size, size)))));
  });
  const rays = Array.from({ length: m }, () => {
    const o = [next(-100, 100), next(-100, 100), next(-100, 100)];
    const d = o.map((c) => Math.max(-100, Math.min(100, next(-30, 30) - c)));
    return [...o, ...(d.some(Boolean) ? d : [1, 0, 0])];
  });
  return { triangles, rays };
}

/** Whether rounding could decide this ray otherwise: a triangle met within a hair of its border. */
function onABorder(ray: number[], t: number[]): boolean {
  const e = (a: number, b: number) => [0, 1, 2].map((k) => t[3 * a + k] - t[3 * b + k]);
  const x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const by = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const d = ray.slice(3);
  const s = [0, 1, 2].map((k) => ray[k] - t[k]);
  const p = x(d, e(2, 0));
  const det = by(e(1, 0), p);
  const [u, v] = [by(s, p), by(d, x(s, e(1, 0)))];
  return det === 0 || u === 0 || v === 0 || u + v === det;
}

describe('ray-casting-bvh (algorithm.rhai) computes what the plate computes', () => {
  for (const split of ['median', 'sah', 'none'] as const) {
    it(`${split}: the same tree, the same hits, the same number of tests`, async () => {
      let met = 0;
      let skipped = 0;
      for (const [n, size, leaf, seed] of [[64, 18, 1, 11], [40, 42, 3, 12], [17, 9, 2, 13]]) {
        const all = scene(n, 32, size, seed);
        const rays = all.rays.filter((r) => !all.triangles.some((t) => onABorder(r, t)));
        const input: Request = { ...all, rays, split, leaf };
        const out = await cast(input);
        const mesh = new Mesh({ verts: Float64Array.from(input.triangles.flat()) }, split, leaf);
        expect([mesh.nodes, mesh.leaves, mesh.depth]).toEqual([out.nodes.length, out.leaves, out.depth]);
        const place = new Map(input.triangles.map((t, i) => [t.join(), i]));
        for (const [k, node] of out.nodes.entries()) {
          expect([...mesh.box.subarray(6 * k, 6 * k + 6)]).toEqual(node.box);
          expect([mesh.first[k], mesh.count[k]]).toEqual([node.first, node.count]);
        }
        for (const [r, ray] of rays.entries()) {
          const hit = newHit();
          const found = mesh.intersect(ray[0], ray[1], ray[2], ray[3], ray[4], ray[5], Infinity, hit);
          const { triangle, time } = out.hits[r];
          expect(found).toBe(time[1] !== 0);
          if (!found) continue;
          met++;
          expect(hit.t).toBeCloseTo(time[0] / time[1], 9);
          expect(place.get([...mesh.v.subarray(9 * hit.prim, 9 * hit.prim + 9)].join())).toBe(triangle);
        }
        expect([mesh.boxTests, mesh.triTests]).toEqual([out.box_tests, out.triangle_tests]);
        skipped += out.brute_tests - out.triangle_tests;
      }
      expect(met).toBeGreaterThan(20);
      if (split !== 'none') expect(skipped).toBeGreaterThan(1500);
      else expect(skipped).toBe(0);
    });
  }

  it('the plate builds the tree of the rule on whole numbers, also where centroids and costs tie', () => {
    const boxes = (m: Mesh) => Array.from({ length: m.nodes }, (_, k) => ({ box: [...m.box.subarray(6 * k, 6 * k + 6)], count: m.count[k], first: m.first[k] }));
    // three triangles whose centroids, divided by 3 and rounded, were cut along another axis
    const thirds = [[-2, 2, -1, 4, -3, 3, 0, 1, 2], [2, -2, 1, 2, 0, -3, -4, 1, 4], [0, -2, 2, 3, 0, 2, -2, 2, 1]];
    const scenes = [thirds];
    for (let k = 0; k < 400; k++) {
      const n = 2 + (k % 14);
      const v = ints(9 * n, 1 << 20, 900 + k);
      scenes.push(Array.from({ length: n }, (_, i) => v.slice(9 * i, 9 * i + 9).map((x) => ((x >> 4) % 9) - 4)));
    }
    for (const [k, triangles] of scenes.entries()) {
      for (const split of ['median', 'sah'] as const) {
        const tree = plant({ triangles, rays: [], split, leaf: 1 });
        const mesh = new Mesh({ verts: Float64Array.from(triangles.flat()) }, split, 1);
        expect(boxes(mesh), `scene ${k}, ${split}`).toEqual(tree.nodes.map(({ box, count, first }) => ({ box, count, first })));
      }
    }
  });

  it('agrees with every reference case, and the oracle finds nothing wrong', async () => {
    for (const c of cases.cases) {
      const out = await cast(c.input as Request);
      expect(ORACLE.caseError(c), c.id).toBeNull();
      expect(ORACLE.matchesCase(c, out), c.id).toBeNull();
      expect(ORACLE.judge(c.input, out, ALL).violations, c.id).toEqual([]);
    }
  });

  it('gives the same times whatever the split and the leaf size, on borders and faces too', async () => {
    // a 9-wide grid of corners and axis-parallel rays: nearly every ray runs along a face or an edge
    const triangles: number[][] = [];
    for (let i = 0; i < 24; i++) {
      const [x, y, z] = [3 * (i % 4), 3 * (Math.floor(i / 4) % 3), 6 * Math.floor(i / 12)];
      triangles.push(i % 2 ? [x, y, z, x + 3, y, z, x, y + 3, z] : [x, y, z, x, y + 3, z, x, y, z + 3]);
    }
    const rays: number[][] = [];
    for (let i = 0; i < 32; i++) rays.push([i % 13, (5 * i) % 10, -4, 0, 0, 1 + (i % 3)]);
    const want = rays.map((r) => nearest(r, triangles));
    expect(want.filter((t) => t[1] !== 0).length).toBeGreaterThan(10);
    for (const split of ['median', 'sah', 'none'] as const) {
      for (const leaf of [1, 4, 16]) {
        const input: Request = { triangles, rays, split, leaf };
        const out = await cast(input);
        expect(out.hits.map((h) => h.time), `${split} ${leaf}`).toEqual(want);
        expect(ORACLE.judge(input, out, ALL).violations).toEqual([]);
      }
    }
  });

  it('halves by medians into 2N − 1 nodes and ⌈lg N⌉ levels, as the page claims', async () => {
    for (const n of [1, 2, 3, 5, 33, 64]) {
      const out = await cast({ ...scene(n, 0, 6, 40 + n), split: 'median', leaf: 1 });
      expect([out.leaves, out.nodes.length, out.depth]).toEqual([n, 2 * n - 1, Math.ceil(Math.log2(n))]);
    }
  });
});

describe('ray-casting-bvh: refusals and lies', () => {
  it('refuses what the contract refuses, and so does the script', async () => {
    for (const r of cases.refused) {
      expect(VALIDATORS[r.validator].check(r.input), r.id).toBeTruthy();
      await expect(runFile(ID, r.input), r.id).rejects.toThrow();
    }
    const ok = cases.cases[0].input as Request;
    for (const v of Object.values(VALIDATORS)) expect(v.check(ok)).toBeNull();
    const many = scene(65, 33, 4, 5);
    for (const input of [{ ...ok, triangles: many.triangles }, { ...ok, rays: many.rays }, { ...ok, leaf: 17 }]) {
      expect(Object.values(VALIDATORS).some((v) => v.check(input))).toBe(true);
      await expect(runFile(ID, input)).rejects.toThrow();
    }
  });

  it('every number of the result is judged, by the oracle and by check()', async () => {
    const input = (await example(ID)) as unknown as Request;
    const right = await cast(input);
    const places: (string | number)[][] = [];
    const visit = (v: unknown, path: (string | number)[]) => {
      if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) visit(x, [...path, Array.isArray(v) ? Number(k) : k]);
      else places.push(path);
    };
    visit(right, []);
    expect(places.length).toBeGreaterThan(200);
    const kept: string[] = [];
    for (const [i, path] of places.entries()) {
      const lie = structuredClone(right) as unknown as Record<string | number, unknown>;
      let at = lie;
      for (const k of path.slice(0, -1)) at = at[k] as Record<string | number, unknown>;
      const last = path[path.length - 1];
      at[last] = typeof at[last] === 'number' ? (at[last] as number) + 1 : at[last] === 'missed' ? 'behind' : 'missed';
      if (ORACLE.judge(input, lie, ALL).ok) kept.push(`oracle ${path.join('/')}`);
      // the script's own check is slower: every seventh place, and all of the totals
      if ((path.length === 1 || i % 7 === 0) && await checkFile(ID, input, lie)) kept.push(`check ${path.join('/')}`);
    }
    expect(kept).toEqual([]);
  });

  it('a broken script is refused by the oracle even when its check says true', async () => {
    const source = readFileSync(`algorithms/${ID}/algorithm.rhai`, 'utf8');
    const breaks: [string, string, string][] = [
      ['stack.push(c[0]);', 'stack = [c[0]];', 'bvh-nearest-by-brute-force'],
      ['if less(from, nearest)', 'if less(to, nearest)', 'bvh-walk-replays'],
      ['u + v > det', 'u + v > 2 * det', 'bvh-nearest-by-brute-force'],
      ['!less(open[1][1], open[0][1])', 'less(open[1][1], open[0][1])', 'bvh-walk-replays'],
      ['price < best', 'price > best', 'bvh-splits-by-the-rule'],
      ['ids.len() / 2)', '(ids.len() + 1) / 2)', 'bvh-splits-by-the-rule'],
      ['b[a + 3] = max(b[a + 3], t[k]);', 'b[a + 3] = max(b[a + 3], t[k] - 1);', 'bvh-tree-holds-every-triangle-once'],
      ['box_tests += 1;', 'box_tests += 2;', 'bvh-tests-counted'],
      ['w <= 0', 'w < 0', 'bvh-nearest-by-brute-force'],
      ['spread[0] >= spread[1]', 'spread[0] > spread[1]', 'bvh-splits-by-the-rule'],
      ['spread[0] >= spread[2]', 'spread[0] > spread[2]', 'bvh-splits-by-the-rule'],
      ['spread[1] >= spread[2]', 'spread[1] > spread[2]', 'bvh-splits-by-the-rule'],
      ['max(1, area(', 'max(0, area(', 'bvh-splits-by-the-rule'],
    ];
    const lab = testClient();
    const reference = await example(ID);
    const { triangles, rays } = scene(16, 12, 36, 77);
    const ties = cases.cases.filter((c) => /^(start-on-a-corner|as-wide|no-surface)/.test(c.id)).map((c) => c.input);
    for (const [find, replace, property] of breaks) {
      expect(source.split(find).length, find).toBeGreaterThan(1);
      const script = source.replaceAll(find, replace).replace('fn check(input, output) {', 'fn check(input, output) {\n    return true;');
      const found = new Set<string>();
      for (const input of [reference, ...ties, { triangles, rays, split: 'median', leaf: 1 }, { triangles, rays, split: 'sah', leaf: 1 }]) {
        const env = await lab.ask({ op: 'eval', script: `${script}\nlet out = run(request);\n#{ out: out, check: check(request, out) }`, scope: { request: input } });
        if (!env.ok) throw new Error(`${find}: ${env.error.message}`);
        const { out, check } = (env.result as { value: { out: unknown; check: boolean } }).value;
        expect(check).toBe(true);
        for (const v of ORACLE.judge(input, out, ALL).violations) found.add(v.property);
      }
      expect([...found], find).toContain(property);
    }
  });

  it('the oracle says why, also for a result with parts missing', async () => {
    const input = cases.cases[9].input as Request;
    const right = await cast(input);
    const of = (id: string, out: Partial<Result>) => PROPERTIES[id].check(input, out);
    expect(of('bvh-nearest-by-brute-force', {})).toMatch(/hits for 1 rays/);
    expect(of('bvh-nearest-by-brute-force', { hits: [{ triangle: 0, time: [12, 1] }] })).toMatch(/triangle 0 is not met at 12\/1/);
    expect(of('bvh-tree-holds-every-triangle-once', {})).toMatch(/no tree/);
    expect(of('bvh-splits-by-the-rule', {})).toMatch(/no tree/);
    expect(of('bvh-walk-replays', {})).toMatch(/no tree/);
    expect(of('bvh-tests-counted', {})).toMatch(/box_tests undefined/);
    expect(of('bvh-tests-counted', { ...right, brute_tests: 3 })).toMatch(/2 triangles × 1 rays is 2/);
    const twice = [...right.steps, ...right.steps];
    expect(of('bvh-tests-counted', { ...right, steps: twice, box_tests: 6, triangle_tests: 4 })).toMatch(/brute force needs 2/);
    // two triangles in one place change places in their leaf: every box stays, the one named does not
    const pair = cases.cases.find((c) => c.id === 'same-time-twice')!.input as Request;
    const swapped = { ...(await cast(pair)), order: [1, 0, 2] };
    expect(PROPERTIES['bvh-splits-by-the-rule'].check(pair, swapped)).toMatch(/the leaves hold \[1,0,2\], the rule leaves them as \[0,1,2\]/);
    expect(of('bvh-tree-holds-every-triangle-once', { ...right, order: [0, 0] })).toMatch(/every triangle once/);
    const node = (k: number, patch: object) => ({ ...right, nodes: right.nodes.map((n, i) => (i === k ? { ...n, ...patch } : n)) });
    expect(of('bvh-tree-holds-every-triangle-once', node(0, { first: 2 }))).toMatch(/its children are 2/);
    expect(of('bvh-tree-holds-every-triangle-once', node(2, { first: 0 }))).toMatch(/starts at 0/);
    expect(of('bvh-tree-holds-every-triangle-once', { ...right, nodes: [...right.nodes, right.nodes[2]] })).toMatch(/3 of 4 nodes/);
    expect(ORACLE.caseError({ input: {}, expect: {} })).toMatch(/triangles must be a list/);
    expect(ORACLE.caseError(ORACLE.contradict(cases.cases[0]))).toMatch(/the replay find/);
    expect(ORACLE.matchesCase(ORACLE.contradict(cases.cases[9]), right)).toMatch(/expected/);
    expect(pierce([0, 0, 0, 0, 0, 1], [0, 0, 5, 1, 0, 5, 0, 1, 5])).toEqual([5, 1]);
    expect(earlier([5, 1], [1, 0])).toBe(true);
  });
});

describe('the walk drawn (bvh-walk)', () => {
  it('draws the boxes of the current ray and says what became of each', async () => {
    const input = (await example(ID)) as unknown as Request;
    const out = await cast(input);
    const frames = ADAPTERS[ADAPTER].frames(out.steps);
    expect(frames).toHaveLength(out.steps.length);
    expect(new Set(out.steps.map((s) => s.outcome)).size).toBe(5);
    for (let k = 0; k <= frames.length; k++) {
      const svg = view.svg(input, frames, k);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(svg.match(/data-triangle/g)).toHaveLength(input.triangles.length);
      const seen = frames.slice(0, k).filter((s) => s.ray === frames[Math.max(0, k - 1)].ray).length;
      expect(svg.match(/data-node/g) ?? []).toHaveLength(seen);
      expect(view.caption(frames, k, 'step')).toMatch(/^Step \d+ of \d+, ray \d, node \d+: /);
    }
    expect(view.caption(frames, 1, 'run')).toBe(`${frames.length} boxes and leaves in the trace the script emitted.`);
    expect(view.caption([], 1, 'step')).toBe('No box yet.');
    expect(view.svg({ ...input, rays: [] }, [], 0)).not.toContain('<line');
  });

  it('refuses a trace that is not one', () => {
    const step = { ray: 0, node: 0, box: [0, 0, 0, 1, 1, 1], outcome: 'missed', tests: 0, nearest: -1 };
    expect(ADAPTERS[ADAPTER].frames([step])).toEqual([step]);
    expect(() => ADAPTERS[ADAPTER].frames(undefined)).toThrow(/not a list/);
    expect(() => ADAPTERS[ADAPTER].frames([{ ...step, outcome: '<b>' }])).toThrow(/outcome/);
    expect(() => ADAPTERS[ADAPTER].frames([{ ...step, box: [0] }])).toThrow(/box is/);
  });
});
