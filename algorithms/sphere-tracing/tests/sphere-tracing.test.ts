// sphere-tracing: the hit fraction of one sphere against its silhouette counted here pixel by
// pixel from the cone it subtends (no marching), the step limit cutting rays, and every field
// rendered to its end.
import { describe, expect, it } from 'vitest';
import { SETUPS, silhouetteRadius } from '../plate/plate';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { mount, n } from '../../../test/support/raytrace';

installBrowserStubs();

const ID = 'sphere-tracing';

/** Pixel centres of a w × h film whose ray lies inside the cone of half-angle asin(r/d). */
function insideCone(w: number, h: number, r: number, d: number, fovDeg: number): number {
  const half = Math.tan((fovDeg * Math.PI) / 360);
  const limit = Math.tan(Math.asin(r / d));
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = ((2 * (x + 0.5)) / w - 1) * half * (w / h);
      const b = (1 - (2 * (y + 0.5)) / h) * half;
      if (Math.hypot(a, b) < limit) count++;
    }
  }
  return count;
}

describe('sphere-tracing', () => {
  it('one sphere: the rays that hit are the pixels inside its silhouette', async () => {
    const s = SETUPS.sphere;
    for (const [width, height] of [[800, 500], [400, 250]]) {
      const r = (await mount(ID, { scene: 'sphere', spp: 1, res: 4, shadows: false, ao: false }, { width, height })).finish();
      const w = Math.floor(width / 4), h = Math.floor(height / 4);
      const want = insideCone(w, h, 1, s.distance, s.fov);
      // the circle's area agrees with the count to within its rim
      const R = silhouetteRadius(1, s.distance, s.fov, h);
      expect(want).toBeGreaterThan(Math.PI * (R - Math.SQRT1_2) ** 2);
      expect(want).toBeLessThan(Math.PI * (R + Math.SQRT1_2) ** 2);
      // a ray that grazes the rim creeps along it and may meet the step limit first, and one that
      // passes within ε outside it counts as a hit: so the hits lie inside the cone of the sphere
      // grown by ε, and the hits with the cut rays cover the sphere's own cone (readouts to 0.01 %)
      const eps = 0.0005;
      const outer = (100 * insideCone(w, h, 1 + eps, s.distance, s.fov)) / (w * h);
      const inner = (100 * want) / (w * h);
      const hit = n(r['primary rays that hit']);
      const cut = n(r['primary rays cut at the step limit']);
      expect(hit).toBeLessThanOrEqual(outer + 0.005);
      expect(hit + cut).toBeGreaterThanOrEqual(inner - 0.01);
      expect(cut).toBeLessThan(0.5);
    }
  });

  it('the cost is at the rim: few steps on average, the step limit only for grazing rays', async () => {
    const r = (await mount(ID, { scene: 'sphere', spp: 1, res: 4, shadows: false, ao: false }, { width: 800, height: 500 })).finish();
    expect(n(r['mean steps a primary ray'])).toBeLessThan(15);
    expect(n(r['mean steps a primary ray'])).toBeGreaterThan(1);
    expect(n(r['evaluations a pixel sample'])).toBeGreaterThan(n(r['mean steps a primary ray']));
  });

  it('a low step limit cuts rays, counted, and never more steps than the limit', async () => {
    const r = (await mount(ID, { scene: 'menger', iterations: 3, steps: 8, spp: 1, res: 4, shadows: false, ao: false })).finish();
    expect(n(r['primary rays cut at the step limit'])).toBeGreaterThan(0);
    expect(r['most steps a primary ray']).toBe('8 of 8');
    const hit = n(r['primary rays that hit']);
    const esc = n(r['primary rays that escaped']);
    const cut = n(r['primary rays cut at the step limit']);
    expect(hit + esc + cut).toBeCloseTo(100, 0);
  });

  it('renders every field with shadows and occlusion, every view, in a thumbnail', async () => {
    for (const scene of ['blobs', 'menger', 'mandelbulb']) {
      const m = await mount(ID, { scene, spp: 1, res: 4, view: 'steps', iterations: 4, smooth: 0 }, { thumbnail: true, theme: 'light', width: 200, height: 125 });
      const r = m.finish();
      expect(r['samples per pixel']).toBe('1 of 1');
      expect(n(r['primary rays that hit'])).toBeGreaterThan(5);
      expect(n(r['shadow marches'])).toBeGreaterThan(0);
      expect(n(r['distance evaluations'])).toBeGreaterThan(n(r['primary rays']));
    }
  });

  it('the seed places the blobs; a drag and a new step limit restart the picture', async () => {
    const a = (await mount(ID, { spp: 1, res: 4 }, { seed: 1, width: 200, height: 125 })).finish();
    const b = (await mount(ID, { spp: 1, res: 4 }, { seed: 2, width: 200, height: 125 })).finish();
    expect(a['primary rays that hit']).not.toBe(b['primary rays that hit']);
    const m = await mount(ID, { spp: 2, res: 4 }, { width: 200, height: 125 });
    m.sim.draw();
    m.sim.pressed!(0, 0);
    m.sim.dragged!(30, -20);
    m.params.steps = 40;
    m.params.exposure = 1;
    m.sim.draw();
    expect(m.finish()['most steps a primary ray']).toMatch(/of 40$/);
  });
});
