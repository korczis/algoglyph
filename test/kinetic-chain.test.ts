// kinetic-chain (src/plates/kinetic-chain): a punch as a planar chain driven joint by joint.
// References come from outside the code under test: kinetic energy summed segment by segment from
// the bodies' own velocities, Hill's hyperbola at its landmarks, the work–energy theorem, and the
// fist's position from the joint angles by plain trigonometry.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { COM, fist, INERTIA, kinetic, LENGTH, MASS, MAX_SPEED, onsets, peakTimes, punch, RANGE, START, TORQUE, torques } from '../src/plates/kinetic-chain/chain';
import plate, { DELAYS, driveOf, inOrder } from '../src/plates/kinetic-chain/plate';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();
const RAD = Math.PI / 180;

/** Kinetic energy from each body's own motion: ½ m v² of its centre plus ½ I ω². The pelvis and
 * trunk turn about the spine, so for them I is about that axis and their centres do not move. */
function energyBySegments(phi: number[], w: number[]): number {
  let jx = 0; let jy = 0; let vx = 0; let vy = 0; let e = 0;
  for (let i = 0; i < 4; i++) {
    const cx = -Math.sin(phi[i]) * w[i]; const cy = Math.cos(phi[i]) * w[i];
    const v2 = (vx + COM[i] * cx) ** 2 + (vy + COM[i] * cy) ** 2;
    e += 0.5 * MASS[i] * v2 + 0.5 * INERTIA[i] * w[i] * w[i];
    vx += LENGTH[i] * cx; vy += LENGTH[i] * cy; jx += LENGTH[i] * Math.cos(phi[i]); jy += LENGTH[i] * Math.sin(phi[i]);
  }
  return e;
}

function mount(params: Params = {}, theme: Theme = 'dark', width = 800, thumbnail = false) {
  let rows: Stat[] = []; let charts = 0; let points = 0;
  const all = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), pace: 4096, ...params };
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 4242, rnd: mulberry32(4242), theme,
    ...GROUNDS[theme], thumbnail, palette: () => lookupPalette('spectral'), stats: (r) => { rows = r; },
    chart: (c) => { charts++; points = c.series.reduce((s, q) => s + q.points.length, 0); },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return { sim, ctx, charts: () => charts, points: () => points, run: (n: number) => { for (let i = 0; i < n; i++) sim.draw(); },
    read: (label: string) => rows.find((r) => r.label === label)?.value ?? '' };
}

describe('kinetic-chain: the model', () => {
  it('has the kinetic energy of its bodies, at any pose and speeds', () => {
    const rnd = mulberry32(5);
    for (let t = 0; t < 50; t++) {
      const phi = [0, 0, 0, 0].map(() => 6 * rnd() - 3); const w = [0, 0, 0, 0].map(() => 30 * rnd() - 15);
      expect(kinetic(phi, w)).toBeCloseTo(energyBySegments(phi, w), 9);
    }
  });

  it('drives each joint by Hill’s hyperbola: full torque at rest, none at its top speed, a sixth at half', () => {
    const out = new Float64Array(4);
    const phi = START.reduce<number[]>((a, v) => [...a, (a[a.length - 1] ?? 0) + v * RAD], []);
    const at = (speedFraction: number, joint: number) => {
      const w = [0, 0, 0, 0];
      // the joint's relative speed, the segments before it at rest
      for (let i = joint; i < 4; i++) w[i] = speedFraction * MAX_SPEED[joint];
      torques(10, phi, w, [0, 0, 0, 0], { delay: 0, order: 'proximal', drive: 1 }, out);
      return out[joint];
    };
    for (let j = 0; j < 4; j++) {
      expect(at(0, j)).toBeCloseTo(TORQUE[j], 9);
      expect(at(1, j)).toBeCloseTo(0, 9);
      expect(at(0.5, j)).toBeCloseTo(TORQUE[j] / 6, 9);
    }
  });

  it('starts each joint at its delay, in the order asked', () => {
    expect(onsets({ delay: 0.1, order: 'proximal', drive: 1 })).toEqual([0, 0.1, 0.2, 0.30000000000000004]);
    expect(onsets({ delay: 0.1, order: 'distal', drive: 1 })).toEqual([0.30000000000000004, 0.2, 0.1, 0]);
  });

  it('keeps the work–energy theorem, and puts the fist where the angles say', () => {
    for (const d of [driveOf(100, 'proximal', 100), driveOf(40, 'distal', 150), driveOf(0, 'proximal', 0)]) {
      const r = punch(d);
      const n = r.t.length - 1;
      expect(r.lockedOut).toBe(true);
      expect(Math.abs(r.work[n] - r.energy[n]) / r.work[n]).toBeLessThan(1e-3);
      const [x, y] = fist(r.phi[n], r.omega[n]);
      let ex = 0; let ey = 0;
      for (let i = 0; i < 4; i++) { ex += LENGTH[i] * Math.cos(r.phi[n][i]); ey += LENGTH[i] * Math.sin(r.phi[n][i]); }
      expect(x).toBeCloseTo(ex, 12); expect(y).toBeCloseTo(ey, 12);
      // locked out: the elbow straight within the half degree that ends the run
      expect(Math.abs(r.phi[n][3] - r.phi[n][2])).toBeLessThan(0.6 * RAD);
      // and no joint wandered far past its range's stop
      for (let k = 0; k < r.t.length; k++) {
        for (let i = 0; i < 4; i++) {
          const q = (i ? r.phi[k][i] - r.phi[k][i - 1] : r.phi[k][i]) / RAD;
          expect(q).toBeGreaterThan(RANGE[i][0] - 15); expect(q).toBeLessThan(RANGE[i][1] + 15);
        }
      }
    }
  });

  it('carries de Leva’s arm: 2.71 % and 1.62 + 0.61 % of a 75 kg man', () => {
    expect(MASS[2]).toBeCloseTo(0.0271 * 75, 2);
    expect(MASS[3]).toBeCloseTo((0.0162 + 0.0061) * 75, 2);
    // the forearm and hand about their common centre, from de Leva's lengths, centres and radii
    const f = { m: 0.0162 * 75, x: 0.4574 * 0.2689, r: 0.276 * 0.2689 }; const h = { m: 0.0061 * 75, x: 0.2689 + 0.79 * 0.0862, r: 0.628 * 0.0862 };
    const I = f.m * f.r ** 2 + h.m * h.r ** 2 + ((f.m * h.m) / (f.m + h.m)) * (h.x - f.x) ** 2;
    expect(INERTIA[3]).toBeCloseTo(I, 3);
  });

  it('splits the work by muscle: in sequence the hips and trunk get time to do far more', () => {
    const end = (delay: number) => { const r = punch(driveOf(delay, 'proximal', 100)); return { m: r.muscle[r.t.length - 1], w: r.work[r.t.length - 1] }; };
    const once = end(0); const seq = end(100);
    // no joint reaches its stop when everything starts at once: the muscles' work is all of it
    expect(once.m.reduce((a, b) => a + b, 0)).toBeCloseTo(once.w, 6);
    expect(seq.m[0] + seq.m[1]).toBeGreaterThan(2.5 * (once.m[0] + once.m[1]));
    expect(seq.m[2] + seq.m[3]).toBeLessThan(once.m[2] + once.m[3]);
    // the stops only take energy out
    expect(seq.m.reduce((a, b) => a + b, 0)).toBeGreaterThan(seq.w);
  });

  it('converges: halving the step changes the fist speed by less than a thousandth', () => {
    const d = driveOf(100, 'proximal', 100);
    const a = punch(d, 0.0005); const b = punch(d, 0.00025, 8);
    expect(Math.abs(a.speed[a.t.length - 1] - b.speed[b.t.length - 1]) / b.speed[b.t.length - 1]).toBeLessThan(1e-3);
  });

  it('is fastest at an interior delay, hips first; elbow first is slowest', () => {
    const v = (d: number, o: string) => { const r = punch(driveOf(d, o, 100), 0.001, 8); return r.speed[r.t.length - 1]; };
    const best = Math.max(...DELAYS.map((d) => v(d, 'proximal')));
    expect(best).toBeGreaterThan(v(0, 'proximal') * 1.2);
    expect(best).toBeGreaterThan(v(200, 'proximal') * 1.2);
    expect(v(100, 'distal')).toBeLessThan(v(0, 'proximal'));
  });
});

describe('kinetic-chain: the plate', () => {
  it('replays the punch, sweeps the chart a punch a frame, and reads in order', () => {
    const m = mount();
    m.run(5);
    expect(m.read('Fist speed at lockout')).toMatch(/so far/);
    m.run(200);
    expect(m.read('Neighbours peaking in order')).toBe('3 of 3');
    expect(m.read('Energy balance, work − kinetic energy')).toMatch(/% of the work/);
    expect(m.points()).toBe(2 * DELAYS.length);
    const r = punch(driveOf(100, 'proximal', 100));
    expect(inOrder(r)).toBe(3);
    expect(peakTimes(r).every((t, i, a) => i === 0 || t > a[i - 1])).toBe(true);
  });

  it('counts a segment that never turns forward as out of order, and draws narrow and thumbnail pages', () => {
    expect(inOrder(punch(driveOf(100, 'proximal', 0)))).toBeLessThan(3);
    const n = mount({ drive: 0, order: 'distal' }, 'light', 320);
    n.run(150);
    expect(n.read('Fastest turn of each segment')).toMatch(/hips —/);
    const t = mount({}, 'dark', 390, true);
    t.run(20);
    expect(t.read('Time')).toMatch(/^(\d+) of \1 ms$/);
  });
});
