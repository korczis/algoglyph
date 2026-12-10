// path-tracing: an unbiased Monte Carlo estimator, held to closed forms where the scene has one
// (the furnace, the inside of a glowing sphere) and, where it has none, to itself by another
// estimator of the same integral: next event estimation and Russian roulette change the noise,
// never the mean, so the means must agree within their measured standard errors.
import { describe, expect, it } from 'vitest';
import { newHit } from '../../../src/plates/_shared/raytrace/bvh';
import { buildPathScene, ROULETTE_FROM } from '../plate/plate';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { mount, n } from '../../../test/support/raytrace';

installBrowserStubs();

const ID = 'path-tracing';
const small = { res: 4 };

/** The mean radiance readout's value and its standard error. */
function mean(r: Record<string, string>): { m: number; se: number } {
  const [m, se] = r['mean radiance (luminance)'].match(/[\d.e-]+/g)!.map(Number);
  return { m, se };
}

describe('path-tracing: scenes', () => {
  it('the box is closed but for its front, and its lamp faces down from the ceiling', () => {
    const { scene, lights, env } = buildPathScene('box', 0.5);
    expect(env).toBe(0);
    expect(lights).toHaveLength(1);
    expect(lights[0].n).toEqual([0, -1, 0]);
    expect(lights[0].area).toBeCloseTo(0.8 * 0.8, 12);
    const hit = newHit();
    // from the centre every direction but the open front meets a wall
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]]) {
      expect(scene.intersect(0, 1, 0, d[0], d[1], d[2], Infinity, hit)).toBe(true);
    }
    expect(scene.intersect(0, 1.5, 0, 0, 0, 1, Infinity, hit)).toBe(false);
    expect(buildPathScene('furnace', 0.3).env).toBe(1);
    expect(buildPathScene('inside', 0.3).scene.mats[0].ke).toEqual([1, 1, 1]);
  });
});

describe('path-tracing', () => {
  it('the white furnace: an albedo-1 sphere in uniform light gives exactly 1 in every pixel', async () => {
    const r = (await mount(ID, { ...small, scene: 'furnace', albedo: 1, rr: false, spp: 2 })).finish();
    expect(r['mean radiance (luminance)']).toMatch(/^1\.00000 ± 0(\.0+)? /);
    expect(r['pixel noise (relative standard error)']).toBe('0.00 %');
    expect(n(r['paths that escaped'])).toBe(100);
  });

  it('a grey sphere in the furnace reflects exactly its albedo: the image mean is 1 − coverage·(1 − ρ)', async () => {
    // the same seed draws the same jitter, so the same pixels see the sphere at both albedos:
    // at ρ = 0.2 the image is 1 − c·0.8, at ρ = 0.6 it must be 1 − c·0.4
    const dark = mean((await mount(ID, { ...small, scene: 'furnace', albedo: 0.2, rr: false, spp: 4 })).finish());
    const grey = mean((await mount(ID, { ...small, scene: 'furnace', albedo: 0.6, rr: false, spp: 4 })).finish());
    const coverage = (1 - dark.m) / 0.8;
    expect(coverage).toBeGreaterThan(0.1);
    expect(grey.m).toBeCloseTo(1 - coverage * 0.4, 4);
  });

  it('inside a glowing sphere: 1 + ρ + … + ρ^B exactly, for several ρ and B', async () => {
    for (const [albedo, bounces] of [[0.5, 8], [0.8, 3], [0.25, 0], [1, 5]]) {
      const want = Array.from({ length: bounces + 1 }, (_, k) => albedo ** k).reduce((a, b) => a + b, 0);
      const r = (await mount(ID, { ...small, scene: 'inside', albedo, bounces, rr: false, spp: 1 })).finish();
      expect(mean(r).m).toBeCloseTo(want, 4);
      expect(n(r['paths cut at the bounce limit'])).toBe(100);
    }
  });

  it('Russian roulette keeps the mean: inside the sphere it stays within 5 standard errors', async () => {
    const want = (1 - 0.8 ** 13) / (1 - 0.8);
    const r = (await mount(ID, { ...small, scene: 'inside', albedo: 0.8, bounces: 12, rr: true, spp: 8 })).finish();
    const { m, se } = mean(r);
    expect(se).toBeGreaterThan(0);
    expect(Math.abs(m - want)).toBeLessThan(5 * se);
    expect(n(r['paths ended by roulette'])).toBeGreaterThan(0);
    expect(n(r['mean bounces a path'])).toBeGreaterThan(ROULETTE_FROM);
  });

  it('next event estimation and roulette change the noise, not the mean, in the lit box', async () => {
    const runs = [];
    for (const [nee, rr] of [[true, true], [false, false], [true, false]]) {
      const r = (await mount(ID, { ...small, scene: 'box', nee, rr, bounces: 4, spp: 24 })).finish();
      runs.push({ ...mean(r), noise: n(r['pixel noise (relative standard error)']) });
    }
    for (let i = 1; i < runs.length; i++) {
      const se = Math.hypot(runs[0].se, runs[i].se);
      expect(Math.abs(runs[0].m - runs[i].m)).toBeLessThan(5 * se);
    }
    // without next event estimation the small lamp is found by chance: noisier
    expect(runs[1].noise).toBeGreaterThan(1.5 * runs[2].noise);
  });

  it('the pixel noise falls as one over the square root of the samples', async () => {
    // inside the glowing sphere the only randomness is the roulette, a light-tailed one, so the
    // sample variance is a fair estimate already at a few samples
    const at = async (spp: number) => n((await mount(ID, { ...small, scene: 'inside', albedo: 0.8, bounces: 12, rr: true, spp })).finish()['pixel noise (relative standard error)']);
    const ratio = (await at(64)) / (await at(16));
    expect(ratio).toBeGreaterThan(0.45);
    expect(ratio).toBeLessThan(0.55);
  });

  it('a seed reproduces the picture; a drag restarts it; every view and a thumbnail run', async () => {
    const a = (await mount(ID, { ...small, spp: 2 })).finish();
    const b = (await mount(ID, { ...small, spp: 2 })).finish();
    expect(a).toEqual(b);
    const m = await mount(ID, { ...small, spp: 3, view: 'bounces', exposure: -1 }, { thumbnail: true, theme: 'light' });
    for (let f = 0; f < 3; f++) m.sim.draw();
    m.sim.pressed!(10, 10);
    m.sim.dragged!(40, 10);
    m.sim.draw();
    expect(m.finish()['samples per pixel']).toBe('3 of 3');
    m.params.view = 'image';
    m.sim.draw();
    const zero = (await mount(ID, { ...small, bounces: 0, spp: 1 })).finish();
    expect(n(zero['mean bounces a path'])).toBe(0);
  });
});
