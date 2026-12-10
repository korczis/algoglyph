// whitted-ray-tracing: the tree of rays per pixel, counted by kind. The checks are the
// structure of Whitted's recursion (no secondary ray at depth 0, no total internal reflection
// without a denser medium, a ray between parallel mirrors cut exactly at the limit) and Snell's
// law, the critical angle and Schlick's R₀ computed here from their definitions.
import { describe, expect, it } from 'vitest';
import { newHit } from '../../../src/plates/_shared/raytrace/bvh';
import { buildScene } from '../plate/plate';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { mount, n } from '../../../test/support/raytrace';

installBrowserStubs();

const ID = 'whitted-ray-tracing';
const small = { spp: 1, res: 4 };

describe('whitted-ray-tracing: scenes', () => {
  it('each scene has its floor, spheres and lights, and its glass takes the index asked', () => {
    for (const name of ['classic', 'mirrors', 'lens']) {
      const s = buildScene(name, 1.7);
      expect(s.scene.spheres).toBeGreaterThan(0);
      expect(s.lights.length).toBeGreaterThan(0);
      expect(s.scene.mats.some((m) => m.kt === 1 && m.ior === 1.7)).toBe(true);
      // every scene stands on the floor y = 0: a ray straight down from above meets it there
      const hit = newHit();
      expect(s.scene.intersect(30, 5, 30, 0, -1, 0, Infinity, hit)).toBe(true);
      expect(hit.t).toBeCloseTo(5, 9);
    }
    // the hall of mirrors: two parallel mirrors 4 apart, a ray square to them meets both
    const m = buildScene('mirrors', 1.5).scene;
    const hit = newHit();
    expect(m.intersect(0, 3.5, 3, 1, 0, 0, Infinity, hit)).toBe(true);
    expect([hit.t, hit.kind]).toEqual([2, 2]);
    expect(m.mats[hit.mat].kr).toBeGreaterThan(0.8);
  });
});

describe('whitted-ray-tracing', () => {
  it('at depth 0 no reflected or refracted ray is spawned and every mirror or glass hit is cut', async () => {
    const r = (await mount(ID, { ...small, depth: 0 })).finish();
    expect(r['reflection rays']).toBe('0');
    expect(r['refraction rays']).toBe('0');
    expect(n(r['rays cut at the depth limit'])).toBeGreaterThan(0);
    expect(r['deepest bounce reached']).toBe('0 of 0');
    expect(r['primary rays']).toBe((100 * 62).toLocaleString('en'));
  });

  it('counts add up: rays a sample are primary, shadow, reflected and refracted rays over primary', async () => {
    const r = (await mount(ID, { ...small, depth: 4 })).finish();
    const rays = n(r['primary rays']) + n(r['shadow rays']) + n(r['reflection rays']) + n(r['refraction rays']);
    expect(n(r['rays per pixel sample'])).toBeCloseTo(rays / n(r['primary rays']), 2);
    expect(n(r['refraction rays'])).toBeGreaterThan(0);
    expect(n(r['reflection rays'])).toBeGreaterThan(n(r['refraction rays']));
    expect(n(r['deepest bounce reached'])).toBeLessThanOrEqual(4);
  });

  it('a deeper limit never spends fewer rays', async () => {
    let last = 0;
    for (const depth of [0, 1, 2, 4, 6]) {
      const r = (await mount(ID, { ...small, depth })).finish();
      const rays = n(r['rays per pixel sample']);
      expect(rays).toBeGreaterThanOrEqual(last);
      last = rays;
    }
  });

  it('no total internal reflection at index 1; inside the glass cube fewer at diamond than at 1.5', async () => {
    const at = async (ior: number) => n((await mount(ID, { ...small, ior, depth: 6 })).finish()['total internal reflections']);
    expect(await at(1)).toBe(0);
    const glass = await at(1.5);
    expect(glass).toBeGreaterThan(0);
    // the diamond preset and the misconception (algorithms/whitted-ray-tracing/README.md): more is
    // reflected at entry and what enters meets the far face head-on, so the count falls
    const diamond = await at(2.42);
    expect(diamond).toBeGreaterThan(0);
    expect(diamond).toBeLessThan(glass);
    // and Schlick's R0 = ((n - 1) / (n + 1))^2 is 17 % against 4 %
    expect(((2.42 - 1) / 3.42) ** 2).toBeCloseTo(0.172, 3);
    expect(((1.5 - 1) / 2.5) ** 2).toBeCloseTo(0.04, 3);
  });

  it('a sphere alone never totally reflects: a chord meets both ends at the same angle', async () => {
    // the lens scene has glass spheres only
    const r = (await mount(ID, { ...small, scene: 'lens', ior: 2.4, depth: 8 })).finish();
    expect(r['total internal reflections']).toBe('0');
    expect(n(r['refraction rays'])).toBeGreaterThan(0);
  });

  it('between parallel mirrors the deepest bounce is the depth limit, for every limit', async () => {
    for (const depth of [1, 3, 6, 10]) {
      const r = (await mount(ID, { ...small, scene: 'mirrors', depth, azimuth: 90, elevation: 0 })).finish();
      expect(r['deepest bounce reached']).toBe(`${depth} of ${depth}`);
      expect(n(r['rays cut at the depth limit'])).toBeGreaterThan(0);
    }
  });

  it('Snell, the critical angle and Schlick, from their definitions, as the plate uses them', () => {
    // the plate refracts by t = η d + (η cos θi − cos θt) n with cos θt = √(1 − η²(1 − cos² θi));
    // check it against sin θt = η sin θi for a ray at 40° entering glass of index 1.5
    const ior = 1.5;
    const eta = 1 / ior;
    const th = (40 * Math.PI) / 180;
    const d = [Math.sin(th), -Math.cos(th), 0];
    const nrm = [0, 1, 0];
    const cosi = -(d[0] * nrm[0] + d[1] * nrm[1]);
    const cost = Math.sqrt(1 - eta * eta * (1 - cosi * cosi));
    const t = d.map((x, i) => eta * x + (eta * cosi - cost) * nrm[i]);
    expect(Math.hypot(...t)).toBeCloseTo(1, 12);
    expect(t[0]).toBeCloseTo(Math.sin(th) / ior, 12);
    // leaving glass past asin(1/1.5) = 41.81° the root is imaginary: total internal reflection
    const crit = Math.asin(1 / ior);
    for (const deg of [41, 42]) {
      const c = Math.cos((deg * Math.PI) / 180);
      expect(1 - ior * ior * (1 - c * c) < 0).toBe((deg * Math.PI) / 180 > crit);
    }
    // Schlick's R₀ for glass, 4 %
    expect(((ior - 1) / (ior + 1)) ** 2).toBeCloseTo(0.04, 12);
  });

  it('runs every scene and view in a thumbnail and in light theme, and restarts on a new pose', async () => {
    for (const scene of ['classic', 'mirrors', 'lens']) {
      const m = await mount(ID, { scene, spp: 1, res: 4, view: 'cost', exposure: 1 }, { thumbnail: true, theme: 'light' });
      expect(m.finish()['samples per pixel']).toBe('1 of 1');
    }
    const m = await mount(ID, { ...small, spp: 2 });
    for (let f = 0; f < 5; f++) m.sim.draw();
    const before = n(m.rows()['primary rays']);
    m.sim.pressed!(100, 100);
    m.sim.dragged!(160, 120);
    expect(m.params.azimuth).not.toBe(20);
    m.sim.draw();
    expect(n(m.rows()['primary rays'])).toBeLessThanOrEqual(before);
    m.params.view = 'shade';
    m.params.depth = 2;
    expect(m.finish()['deepest bounce reached']).toMatch(/of 2$/);
  });
});
