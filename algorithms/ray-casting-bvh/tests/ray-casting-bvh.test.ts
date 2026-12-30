// ray-casting-bvh and the shared ray tracing core (src/plates/_shared/raytrace). The hierarchy is
// held to a brute-force reference written here, with a different ray-triangle test (the plane
// first, then the point inside by signed areas), never the code under test; the tree to the
// structure a binary hierarchy must have; the plate's readouts to counts derived independently.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import { defaults, type Params, type Plate, type PlateContext, type Stat } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { Mesh, newHit, type Split } from '../../../src/plates/_shared/raytrace/bvh';
import { OrbitCamera, OrbitDrag, orbitParams, poseKey } from '../../../src/plates/_shared/raytrace/camera';
import { Film, heatTable, interlace, luminance, subpixel } from '../../../src/plates/_shared/raytrace/film';
import { soup, terrain, torusKnot } from '../../../src/plates/_shared/raytrace/meshes';
import { linear, Scene } from '../../../src/plates/_shared/raytrace/scene';
import { triangleCount } from '../plate/plate';
import { loadPlate } from '../../../src/registry';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The nearest t of a ray over every triangle: plane intersection, then three edge sign tests. */
function reference(verts: Float64Array, o: V, d: V): number {
  let best = Infinity;
  for (let i = 0; i < verts.length / 9; i++) {
    const a: V = [verts[9 * i], verts[9 * i + 1], verts[9 * i + 2]];
    const b: V = [verts[9 * i + 3], verts[9 * i + 4], verts[9 * i + 5]];
    const c: V = [verts[9 * i + 6], verts[9 * i + 7], verts[9 * i + 8]];
    const n = cross(sub(b, a), sub(c, a));
    const den = dot(n, d);
    if (Math.abs(den) < 1e-12) continue;
    const t = dot(n, sub(a, o)) / den;
    if (t <= 1e-9 || t >= best) continue;
    const p: V = [o[0] + t * d[0], o[1] + t * d[1], o[2] + t * d[2]];
    const s1 = dot(cross(sub(b, a), sub(p, a)), n);
    const s2 = dot(cross(sub(c, b), sub(p, b)), n);
    const s3 = dot(cross(sub(a, c), sub(p, c)), n);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) best = t;
  }
  return best;
}

function randomRays(n: number, seed: number): [V, V][] {
  const rnd = mulberry32(seed);
  const out: [V, V][] = [];
  for (let i = 0; i < n; i++) {
    const o: V = [6 * rnd() - 3, 6 * rnd() - 3, 6 * rnd() - 3];
    // aim near the origin so most rays meet the mesh
    const at: V = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];
    const d = sub(at, o);
    const l = Math.hypot(...d);
    out.push([o, [d[0] / l, d[1] / l, d[2] / l]]);
  }
  return out;
}

/** Walk the tree: every triangle in exactly one leaf, children inside their parent's box. */
function structure(m: Mesh): { leaves: number; nodes: number; depth: number; maxLeaf: number } {
  const seen = new Uint8Array(m.n);
  let leaves = 0;
  let nodes = 0;
  let depth = 0;
  let maxLeaf = 0;
  const walk = (node: number, d: number) => {
    nodes++;
    depth = Math.max(depth, d);
    const c = m.count[node];
    if (c > 0 || m.first[node] === 0 && node === 0 && m.n === 0) {
      leaves++;
      maxLeaf = Math.max(maxLeaf, c);
      for (let k = m.first[node]; k < m.first[node] + c; k++) seen[k]++;
      return;
    }
    const l = m.first[node];
    for (const ch of [l, l + 1]) {
      for (let a = 0; a < 3; a++) {
        expect(m.box[6 * ch + a]).toBeGreaterThanOrEqual(m.box[6 * node + a]);
        expect(m.box[6 * ch + 3 + a]).toBeLessThanOrEqual(m.box[6 * node + 3 + a]);
      }
      walk(ch, d + 1);
    }
  };
  walk(0, 0);
  expect([...seen].every((x) => x === 1)).toBe(true);
  return { leaves, nodes, depth, maxLeaf };
}

describe('raytrace bvh: the hierarchy finds the nearest triangle brute force finds', () => {
  const meshes = {
    knot: torusKnot(48, 10),
    terrain: terrain(12, mulberry32(7)),
    soup: soup(400, mulberry32(9)),
  };
  for (const [name, input] of Object.entries(meshes)) {
    for (const split of ['sah', 'median', 'none'] as Split[]) {
      it(`${name}, ${split}`, () => {
        // flat: the hit normal is the geometric one; smooth: the vertex normals interpolated
        const m = new Mesh({ verts: input.verts, mats: input.mats }, split, 4);
        const smooth = input.normals ? new Mesh(input, split, 4) : null;
        const hit = newHit();
        const sh = newHit();
        let met = 0;
        for (const [o, d] of randomRays(300, 31)) {
          const want = reference(input.verts, o, d);
          hit.t = Infinity;
          const found = m.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, hit);
          expect(found).toBe(want < Infinity);
          if (found) {
            met++;
            expect(hit.t).toBeCloseTo(want, 9);
            expect(hit.kind).toBe(3);
            // the normal is a unit vector facing the ray
            expect(Math.hypot(hit.nx, hit.ny, hit.nz)).toBeCloseTo(1, 9);
            expect(hit.nx * d[0] + hit.ny * d[1] + hit.nz * d[2]).toBeLessThanOrEqual(1e-9);
            if (smooth) {
              // a shading normal may lean past the ray at a silhouette, never past the surface
              expect(smooth.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, sh)).toBe(true);
              expect(sh.t).toBe(hit.t);
              expect(Math.hypot(sh.nx, sh.ny, sh.nz)).toBeCloseTo(1, 9);
              expect(sh.nx * hit.nx + sh.ny * hit.ny + sh.nz * hit.nz).toBeGreaterThanOrEqual(0);
            }
            // an any-hit query below the nearest distance finds nothing, beyond it finds one
            const probe = newHit();
            expect(m.intersect(o[0], o[1], o[2], d[0], d[1], d[2], want * (1 - 1e-6), probe, true)).toBe(false);
            expect(m.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, probe, true)).toBe(true);
          }
        }
        expect(met).toBeGreaterThan(50);
      });
    }
  }

  it('brute force tests every triangle on every ray and opens no box', () => {
    const input = torusKnot(48, 10);
    const m = new Mesh(input, 'none', 4);
    const hit = newHit();
    const rays = randomRays(50, 3);
    for (const [o, d] of rays) m.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, hit);
    expect(m.triTests).toBe(50 * 960);
    expect(m.boxTests).toBe(0);
    expect(m.nodes).toBe(1);
    expect(m.leaves).toBe(1);
  });

  it('a hierarchy tests a small fraction of the triangles', () => {
    const input = torusKnot(48, 10);
    const m = new Mesh(input, 'sah', 4);
    const hit = newHit();
    for (const [o, d] of randomRays(200, 5)) m.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, hit);
    expect(m.triTests / 200).toBeLessThan(960 / 10);
    m.resetCounts();
    expect(m.triTests + m.boxTests).toBe(0);
  });

  it('a ray along the shared face of two boxes keeps its hit', () => {
    // straight at the terrain from azimuth 0, ox = dx = 0: the ray runs along the face where the halves
    // of the grid meet, 0 · ∞ is NaN there, and both halves used to be skipped
    const input = terrain(12, mulberry32(4242));
    const rays: [V, V][] = [];
    for (let k = 1; k < 40; k++) rays.push([[0, 1.6, 4], [0, -0.02 * k, -1]], [[4, 1.6, 0], [-1, -0.02 * k, 0]], [[0, 1.6, -4], [-0, -0.02 * k, 1]]);
    let met = 0;
    for (const split of ['sah', 'median'] as Split[]) {
      const m = new Mesh(input, split, 1);
      const all = new Mesh(input, 'none', 1);
      for (const [o, d] of rays) {
        const [hit, want] = [newHit(), newHit()];
        const found = m.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, hit);
        expect(all.intersect(o[0], o[1], o[2], d[0], d[1], d[2], Infinity, want)).toBe(found);
        expect(hit.t).toBe(want.t);
        if (found) met++;
      }
    }
    expect(met).toBeGreaterThan(60);
  });

  it('an empty mesh is one empty leaf that no ray hits', () => {
    const m = new Mesh({ verts: new Float64Array(0) }, 'sah', 4);
    expect(m.intersect(0, 0, 0, 0, 0, 1, Infinity, newHit())).toBe(false);
    expect([m.nodes, m.leaves]).toEqual([1, 1]);
  });
});

describe('raytrace bvh: the tree has the shape of a binary hierarchy', () => {
  it('object median to single triangles: L = N leaves, 2N − 1 nodes, depth ⌈lg N⌉', () => {
    for (const n of [1, 2, 3, 7, 100, 960]) {
      const m = new Mesh(soup(n, mulberry32(n)), 'median', 1);
      const s = structure(m);
      expect(s.leaves).toBe(n);
      expect(m.leaves).toBe(n);
      expect(m.nodes).toBe(2 * n - 1);
      expect(s.nodes).toBe(2 * n - 1);
      expect(m.depth).toBe(Math.ceil(Math.log2(n)));
      expect(s.depth).toBe(m.depth);
    }
  });

  it('every build is a full binary tree with leaves no larger than asked (median)', () => {
    for (const split of ['sah', 'median'] as Split[]) {
      for (const leaf of [1, 4, 16]) {
        const m = new Mesh(terrain(12, mulberry32(2)), split, leaf);
        const s = structure(m);
        expect(m.nodes).toBe(2 * m.leaves - 1);
        expect(s.leaves).toBe(m.leaves);
        if (split === 'median') expect(s.maxLeaf).toBeLessThanOrEqual(leaf);
      }
    }
  });

  it('keeps vertex normals and materials with their triangles through the reorder', () => {
    const input = terrain(6, mulberry32(4));
    const m = new Mesh(input, 'sah', 2);
    // the multiset of (vertex, normal, material) rows is unchanged
    const rows = (v: Float64Array, nm: Float64Array, mats: Uint8Array) => Array.from({ length: v.length / 9 },
      (_, i) => `${[...v.subarray(9 * i, 9 * i + 9)].join()}|${[...nm.subarray(9 * i, 9 * i + 9)].join()}|${mats[i]}`).sort();
    expect(rows(m.v, m.vn!, m.mat)).toEqual(rows(input.verts, input.normals!, input.mats!));
  });

  it('triangle counts of the plate match the meshes it builds', () => {
    for (let d = 1; d <= 8; d++) {
      expect(torusKnot(48 * d, 8 + 2 * d).verts.length / 9).toBe(triangleCount('knot', d));
      expect(terrain(12 * d, mulberry32(1)).verts.length / 9).toBe(triangleCount('terrain', d));
      expect(soup(400 * d, mulberry32(1)).verts.length / 9).toBe(triangleCount('soup', d));
    }
  });
});

describe('raytrace scene: analytic surfaces', () => {
  it('a sphere, a plane and a parallelogram, at the distances geometry gives', () => {
    const s = new Scene();
    const m = s.material({ kd: [0.5, 0.5, 0.5] });
    s.sphere(0, 0, -5, 1, m);
    const hit = newHit();
    expect(s.intersect(0, 0, 0, 0, 0, -1, Infinity, hit)).toBe(true);
    expect(hit.t).toBeCloseTo(4, 12);
    expect([hit.nz, hit.kind, hit.back]).toEqual([1, 0, false]);
    // from inside the sphere the far side is hit and the normal is turned to face the ray
    expect(s.intersect(0, 0, -5, 0, 0, -1, Infinity, hit)).toBe(true);
    expect([hit.t, hit.back, hit.nz]).toEqual([1, true, 1]);
    const t = new Scene();
    const tm = t.material({ kd: [1, 1, 1] });
    t.plane(0, 2, 0, -1, tm);
    expect(t.intersect(0, 3, 0, 0, -1, 0, Infinity, hit)).toBe(true);
    expect(hit.t).toBeCloseTo(4, 12);
    t.parallelogram([-1, 0, -3], [2, 0, 0], [0, 2, 0], tm);
    expect(t.intersect(0, 1, 0, 0, 0, -1, Infinity, hit)).toBe(true);
    expect([hit.t, hit.kind]).toEqual([3, 2]);
    expect(t.intersect(1.5, 1, 0, 0, 0, -1, Infinity, hit)).toBe(false);
    expect(t.tests).toBe(5);
    expect(t.primitives).toBe(2);
    t.resetCounts();
    expect(t.work).toBe(0);
  });

  it('any-hit stops at the first surface found', () => {
    const s = new Scene();
    const m = s.material({ kd: [1, 1, 1] });
    for (let i = 0; i < 5; i++) s.sphere(0, 0, -3 * (i + 1), 1, m);
    s.plane(0, 1, 0, -10, m);
    s.parallelogram([-1, -1, -20], [2, 0, 0], [0, 2, 0], m);
    const hit = newHit();
    expect(s.intersect(0, 0, 0, 0, 0, -1, Infinity, hit, true)).toBe(true);
    expect(s.tests).toBe(1);
    s.resetCounts();
    expect(s.intersect(0, 0, 0, 0, 0, -1, 1, hit, true)).toBe(false);
    expect(s.tests).toBe(7);
  });

  it('a checkerboard alternates its two reflectances square by square', () => {
    const s = new Scene();
    const m = s.material({ kd: [1, 1, 1], kd2: [0, 0, 0], checker: 1 });
    const out = new Float64Array(3);
    s.albedo(m, 0.5, 0, 0.5, out);
    expect(out[0]).toBe(1);
    s.albedo(m, 1.5, 0, 0.5, out);
    expect(out[0]).toBe(0);
    expect(linear(255, 0, 188)[0]).toBe(1);
    expect(linear(0, 0, 0)[0]).toBe(0);
    expect(linear(10, 10, 10)[0]).toBeCloseTo(10 / 255 / 12.92, 12);
  });
});

describe('raytrace camera and film', () => {
  it('the camera looks at its target, with right and up square to the view', () => {
    const c = new OrbitCamera();
    const params: Params = { azimuth: 0, elevation: 0, zoom: 1 };
    c.set([0, 0, 0], 5, params, 90, 2);
    expect([c.ex, c.ey, c.ez].map((x) => Math.round(x * 1e9) / 1e9)).toEqual([0, 0, 5]);
    const d = new Float64Array(3);
    c.dir(50, 25, 100, 50, d);
    expect([...d].map((x) => Math.round(x * 1e9) / 1e9)).toEqual([0, 0, -1]);
    // the top-right corner at a 90° vertical field and aspect 2: tan 45° = 1 up, 2 right
    c.dir(100, 0, 100, 50, d);
    const l = Math.hypot(2, 1, 1);
    expect(d[0]).toBeCloseTo(2 / l, 12);
    expect(d[1]).toBeCloseTo(1 / l, 12);
    c.set([1, 2, 3], 4, { azimuth: 90, elevation: 30, zoom: 2 }, 40, 1);
    expect(Math.hypot(c.ex - 1, c.ey - 2, c.ez - 3)).toBeCloseTo(2, 12);
    expect(c.ey - 2).toBeCloseTo(1, 12);
    expect(c.rx * c.fx + c.ry * c.fy + c.rz * c.fz).toBeCloseTo(0, 12);
    expect(c.ux * c.fx + c.uy * c.fy + c.uz * c.fz).toBeCloseTo(0, 12);
  });

  it('a drag turns the pose controls, wrapped and clamped to their range', () => {
    const params: Params = Object.fromEntries(orbitParams(170, 80).map((d) => [d.key, d.value]));
    const k0 = poseKey(params);
    const drag = new OrbitDrag();
    drag.pressed(100, 100, params);
    drag.dragged(80, 0, params, 270);
    expect(params.azimuth).toBe(-170);
    expect(params.elevation).toBe(-20);
    drag.dragged(100, 500, params, 270);
    expect(params.elevation).toBe(85);
    expect(poseKey(params)).not.toBe(k0);
  });

  it('the first pass visits every row once, coarse to fine, each standing in for its span', () => {
    for (const h of [1, 2, 3, 17, 64, 125]) {
      const o = interlace(h);
      const rows = [];
      for (let i = 0; i < o.length; i += 2) rows.push(o[i]);
      expect([...rows].sort((a, b) => a - b)).toEqual(Array.from({ length: h }, (_, i) => i));
      expect(o[1]).toBeGreaterThanOrEqual(o[o.length - 1]);
    }
  });

  it('sub-pixel offsets start at the centre and stay inside the pixel', () => {
    expect(subpixel(0)).toEqual([0.5, 0.5]);
    for (let k = 1; k < 64; k++) {
      const [x, y] = subpixel(k);
      expect(x >= 0 && x < 1 && y >= 0 && y < 1).toBe(true);
    }
  });

  it('accumulates samples, and paints tone-mapped radiance or the heat map', () => {
    const f = new Film(4, 3);
    expect(f.next()).toEqual([0, 2]);
    f.add(0, 1, 1, 1, 10);
    f.add(0, 0, 0, 0, 0);
    expect(f.samples()).toBe(2);
    expect(f.rgb[0]).toBe(1);
    expect(f.lum2[0]).toBeCloseTo(luminance(1, 1, 1) ** 2, 12);
    const data = new Uint8ClampedArray(4 * 12);
    const raster = { data, w: 4, h: 3 } as unknown as import('../../../src/core/raster').Raster;
    f.paint(raster, 0, 2, 0, null, 1);
    // mean radiance 0.5 through the ACES fit and the sRGB curve
    const v = (0.5 * (2.51 * 0.5 + 0.03)) / (0.5 * (2.43 * 0.5 + 0.59) + 0.14);
    const srgb = Math.round(255 * (1.055 * v ** (1 / 2.4) - 0.055));
    expect(Math.abs(data[0] - srgb)).toBeLessThanOrEqual(1);
    expect(data[4 * 4]).toBe(data[0]); // row 1 stands in for row 0's span
    const heat = heatTable((t) => [Math.round(255 * t), 0, 0]);
    f.paint(raster, 0, 1, 0, heat, 5);
    expect(data[0]).toBe(Math.round(255 * Math.min(1, Math.log1p(5) / Math.log1p(5))));
    while (f.next()) { /* the rest of the pass */ }
    expect(f.rowDone).toBe(true);
    f.endPass();
    expect([f.pass, f.next()]).toEqual([1, [0, 1]]);
    f.paintAll(raster, 0, null, 1);
    f.reset();
    expect(f.samples()).toBe(0);
  });
});

/** The plate mounted headless, 400 × 250 unless another width is asked for, run until its passes are done. */
async function run(over: Params, width = 400, frames = 4000): Promise<Record<string, string>> {
  const plate = (await loadPlate('ray-casting-bvh')) as Plate;
  const params: Params = { ...defaults(plate), ...over };
  let rows: Stat[] = [];
  const ground = GROUNDS.dark;
  const ctx: PlateContext = {
    width, height: 250, params, seed: 4242, rnd: mulberry32(4242), theme: 'dark',
    bg: ground.bg, fg: ground.fg, thumbnail: false, palette: () => lookupPalette(String(params.palette)),
    stats(r) { rows = r; }, chart() {},
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  const read = () => Object.fromEntries(rows.map((r) => [r.label, r.value]));
  for (let f = 0; f < frames; f++) {
    sim.draw();
    if (/^(\d+) of \1$/.test(read()['samples per pixel'] ?? '')) break;
  }
  return read();
}

describe('ray-casting-bvh', () => {
  it('without a hierarchy every primary ray tests all N triangles', async () => {
    const r = await run({ split: 'none', detail: 1, shadows: false, spp: 1, res: 4 });
    expect(r['triangles']).toBe('960');
    expect(r['triangle tests / primary ray']).toBe('960.00');
    expect(r['box tests / primary ray']).toBe('0.00');
    expect(r['BVH nodes']).toBe('none (brute force)');
    expect(r['primary rays']).toBe((100 * 62).toLocaleString('en'));
    expect(r['shadow rays']).toBe('0');
    expect(r['tests against brute force']).toBe('100 % of N per ray');
  });

  it('a hierarchy cuts the tests per ray, and shadow rays stop at the first blocker', async () => {
    const r = await run({ split: 'sah', detail: 2, spp: 1, res: 4 });
    const n = triangleCount('knot', 2);
    expect(r['triangles']).toBe(n.toLocaleString('en'));
    expect(Number(r['triangle tests / primary ray'])).toBeLessThan(n / 20);
    expect(Number(r['shadow rays'].replace(/,/g, ''))).toBeGreaterThan(0);
    expect(Number(r['triangle tests / shadow ray'])).toBeLessThan(n / 20);
    expect(Number.parseFloat(r['primary rays that hit the model'])).toBeGreaterThan(5);
  });

  it('the median build to single triangles has 2N − 1 nodes and depth ⌈lg N⌉', async () => {
    const r = await run({ split: 'median', leaf: 1, detail: 1, spp: 1, res: 4 });
    expect(r['BVH nodes']).toBe('1,919 (960 leaves, depth 10)');
    expect(r['BVH leaves']).toBe('960');
  });

  // 101 columns: the middle one looks straight along an axis, its rays run in the planes of box faces
  it('the split changes the cost of the picture, never what it shows, also from azimuth 0', async () => {
    const hits: string[] = [];
    for (const split of ['none', 'median', 'sah']) {
      const r = await run({ model: 'terrain', split, leaf: 1, detail: 1, shadows: false, spp: 1, res: 4, azimuth: 0, elevation: 22 }, 404);
      hits.push(r['primary rays that hit the model']);
    }
    expect(hits[1]).toBe(hits[0]);
    expect(hits[2]).toBe(hits[0]);
  });

  it('runs every model and both views, samples to the count asked, and restarts on a new pose', async () => {
    for (const model of ['terrain', 'soup']) {
      const r = await run({ model, detail: 1, spp: 2, res: 4, view: 'cost' });
      expect(r['samples per pixel']).toBe('2 of 2');
      expect(r['primary rays']).toBe((2 * 100 * 62).toLocaleString('en'));
    }
    const plate = (await loadPlate('ray-casting-bvh')) as Plate;
    const params: Params = { ...defaults(plate), res: 4, spp: 1, detail: 1 };
    let rows: Stat[] = [];
    const ground = GROUNDS.light;
    const ctx: PlateContext = {
      width: 400, height: 250, params, seed: 1, rnd: mulberry32(1), theme: 'light', bg: ground.bg, fg: ground.fg,
      thumbnail: true, palette: () => lookupPalette('ember'), stats(r) { rows = r; }, chart() {},
    };
    const sim = plate.create(p5Stub(), ctx);
    sim.setup();
    for (let f = 0; f < 50; f++) sim.draw();
    const before = rows.find((x) => x.label === 'primary rays')!.value;
    sim.pressed!(10, 10);
    sim.dragged!(60, 30);
    expect(params.azimuth).not.toBe(30);
    sim.draw();
    const after = rows.find((x) => x.label === 'primary rays')!.value;
    expect(Number(after.replace(/,/g, ''))).toBeLessThanOrEqual(Number(before.replace(/,/g, '')));
    params.view = 'cost';
    params.palette = 'ice';
    sim.draw();
  });
});
