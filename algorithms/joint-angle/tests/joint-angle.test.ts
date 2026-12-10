// joint-angle (algorithms/joint-angle/plate): the angle at a joint from three noisy landmarks. References
// come from outside the code under test: the law of cosines, a rotation in three dimensions, a
// Monte Carlo of many more frames than the plate draws, and the folded normal's closed forms.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../../../src/core/plate';
import { gaussian, mulberry32 } from '../../../src/core/random';
import { angleAt, angleFromPointer, FRAMES, picture, predictedSpread, record, UPPER_DIR } from '../plate/arm';
import plate, { SWEEP, sweep } from '../plate/plate';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();
const RAD = Math.PI / 180;

function mount(params: Params = {}, theme: Theme = 'dark', width = 800, thumbnail = false) {
  let rows: Stat[] = []; let charts = 0;
  const all = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), pace: 4096, ...params };
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 4242, rnd: mulberry32(4242), theme,
    ...GROUNDS[theme], thumbnail, palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart: () => { charts++; },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  const run = (frames: number) => { for (let i = 0; i < frames; i++) sim.draw(); };
  return { sim, ctx, run, charts: () => charts, read: (label: string) => rows.find((r) => r.label === label)?.value ?? '' };
}

describe('joint-angle: the angle', () => {
  it('is the law of cosines’ angle, from 1° to 179°, and exact at the ends', () => {
    for (let a = 1; a < 180; a += 7) {
      const s: [number, number] = [-3, 1]; const w: [number, number] = [Math.cos(a * RAD) * -3 - Math.sin(a * RAD) * 1, 0];
      // build the third point at angle a from the first about the origin, at length 5
      const u = Math.atan2(s[1], s[0]) - a * RAD; w[0] = 5 * Math.cos(u); w[1] = 5 * Math.sin(u);
      const A = Math.hypot(...s); const C = 5; const B = Math.hypot(s[0] - w[0], s[1] - w[1]);
      const cosines = Math.acos((A * A + C * C - B * B) / (2 * A * C)) / RAD;
      expect(angleAt(s[0], s[1], 0, 0, w[0], w[1])).toBeCloseTo(cosines, 9);
    }
    expect(angleAt(-1, 0, 0, 0, 1, 0)).toBe(180);
    expect(angleAt(1, 0, 0, 0, 2, 0)).toBe(0);
  });

  it('pictures the arm as a rotation about the vertical axis, then a projection', () => {
    const arm = { angle: 120, upper: 120, fore: 110, turn: 60 };
    const q = picture(arm);
    // rotate the in-plane points about y by the turn in 3D and drop the depth
    const rot = (len: number, dir: number) => {
      const x = len * Math.cos(dir * RAD); const y = len * Math.sin(dir * RAD);
      return [x * Math.cos(arm.turn * RAD) - 0 * Math.sin(arm.turn * RAD), y];
    };
    const s = rot(120, UPPER_DIR); const w = rot(110, UPPER_DIR - 120);
    expect(q.s[0]).toBeCloseTo(s[0], 12); expect(q.s[1]).toBeCloseTo(s[1], 12);
    expect(q.w[0]).toBeCloseTo(w[0], 12); expect(q.w[1]).toBeCloseTo(w[1], 12);
    // facing the camera, the picture's angle is the elbow's
    for (const a of [20, 45, 90, 133, 180]) {
      const f = picture({ ...arm, angle: a, turn: 0 });
      expect(angleAt(f.s[0], f.s[1], 0, 0, f.w[0], f.w[1])).toBeCloseTo(a, 9);
    }
  });

  it('drags back to the angle it pictures, at every turn, and holds the ends', () => {
    for (const turn of [0, 30, 60, 80]) {
      for (const a of [20, 60, 90, 150, 179]) {
        const q = picture({ angle: a, upper: 100, fore: 100, turn });
        expect(angleFromPointer(q.w[0], q.w[1], turn)).toBeCloseTo(a, 6);
      }
    }
    // a pointer straight on past the extended arm holds it straight
    const straight = picture({ angle: 180, upper: 100, fore: 100, turn: 0 });
    const past = [straight.w[0] * Math.cos(-10 * RAD) - straight.w[1] * Math.sin(-10 * RAD), straight.w[0] * Math.sin(-10 * RAD) + straight.w[1] * Math.cos(-10 * RAD)];
    expect(angleFromPointer(past[0], past[1], 0)).toBe(180);
  });
});

describe('joint-angle: the spread', () => {
  it('matches first-order propagation on a Monte Carlo of 200 000 frames, away from the ends', () => {
    for (const [a, sigma] of [[60, 2], [90, 4], [140, 3]]) {
      const q = picture({ angle: a, upper: 120, fore: 110, turn: 0 });
      const rnd = mulberry32(99 + a);
      let s = 0; let s2 = 0; const n = 200_000;
      for (let i = 0; i < n; i++) {
        const v = angleAt(q.s[0] + sigma * gaussian(rnd), q.s[1] + sigma * gaussian(rnd), sigma * gaussian(rnd), sigma * gaussian(rnd),
          q.w[0] + sigma * gaussian(rnd), q.w[1] + sigma * gaussian(rnd));
        s += v; s2 += v * v;
      }
      const sdev = Math.sqrt(s2 / n - (s / n) ** 2);
      expect(sdev / predictedSpread(q.s, q.e, q.w, sigma)).toBeGreaterThan(0.98);
      expect(sdev / predictedSpread(q.s, q.e, q.w, sigma)).toBeLessThan(1.02);
    }
  });

  it('is the noise over the length: the formula of the claims, written out', () => {
    const q = picture({ angle: 90, upper: 120, fore: 110, turn: 0 });
    const b2 = 120 ** 2 + 110 ** 2;
    expect(predictedSpread(q.s, q.e, q.w, 4)).toBeCloseTo(4 * Math.sqrt(1 / 120 ** 2 + 1 / 110 ** 2 + b2 / (120 ** 2 * 110 ** 2)) / RAD, 9);
    const half = picture({ angle: 90, upper: 60, fore: 55, turn: 0 });
    expect(predictedSpread(half.s, half.e, half.w, 4)).toBeCloseTo(2 * predictedSpread(q.s, q.e, q.w, 4), 9);
  });

  it('folds at a straight arm: the mean and spread of a folded normal', () => {
    const q = picture({ angle: 180, upper: 120, fore: 110, turn: 0 });
    const lin = predictedSpread(q.s, q.e, q.w, 2);
    const r = record({ angle: 180, upper: 120, fore: 110, turn: 0 }, 2, 7, 100_000);
    let s = 0; let s2 = 0;
    for (const v of r.angles) { s += v; s2 += v * v; }
    const m = s / r.angles.length; const d = Math.sqrt(s2 / r.angles.length - m * m);
    expect(180 - m).toBeCloseTo(lin * Math.sqrt(2 / Math.PI), 1);
    expect(d).toBeCloseTo(lin * Math.sqrt(1 - 2 / Math.PI), 1);
  });

  it('records the same frames for the same seed, and noise-free frames at zero noise', () => {
    const arm = { angle: 75, upper: 120, fore: 110, turn: 20 };
    expect(record(arm, 4, 5).angles).toEqual(record(arm, 4, 5).angles);
    expect(record(arm, 4, 5).angles).not.toEqual(record(arm, 4, 6).angles);
    const q = picture(arm);
    for (const v of record(arm, 0, 5).angles) expect(v).toBeCloseTo(angleAt(q.s[0], q.s[1], 0, 0, q.w[0], q.w[1]), 9);
  });

  it('charts the spread at every swept angle, measured near the prediction away from the ends', () => {
    const c = sweep({ angle: 90, upper: 120, fore: 110, turn: 0 }, 4, 4242);
    expect(c.series.map((s) => s.points.map((p) => p[0]))).toEqual([SWEEP, SWEEP]);
    for (let i = 0; i < SWEEP.length; i++) {
      if (SWEEP[i] >= 170) continue;
      expect(c.series[0].points[i][1] / c.series[1].points[i][1]).toBeGreaterThan(0.85);
      expect(c.series[0].points[i][1] / c.series[1].points[i][1]).toBeLessThan(1.15);
    }
  });
});

describe('joint-angle: the plate', () => {
  it('replays its frames and publishes measured readouts and a chart', () => {
    const m = mount();
    m.run(5);
    expect(m.read('Frames')).toMatch(/of 600/);
    m.run(400);
    expect(m.read('Frames')).toBe(`${FRAMES} of ${FRAMES}`);
    expect(m.read('Angle in the picture')).toBe('90.00 °');
    expect(Number.parseFloat(m.read('Spread, measured'))).toBeGreaterThan(3.5);
    expect(m.charts()).toBeGreaterThan(0);
  });

  it('bends the arm under a drag and starts a new run', () => {
    const m = mount({}, 'light', 390);
    m.run(300);
    // the elbow sits at 55 % across and down the arm panel (type 10 px, padding 12, legend 24);
    // point straight to its right
    const H = Math.round(390 / plate.aspectAt!(390));
    const ex = 12 + (390 - 24) * 0.55; const ey = 12 + ((H - 54) * 0.55 - 12) * 0.55;
    m.sim.pressed!(ex + 60, ey);
    m.sim.dragged!(ex + 80, ey);
    expect(m.ctx.params.angle).toBe(160);
    m.run(1);
    expect(m.read('Angle in the picture')).toBe('160.00 °');
    expect(m.read('Frames')).not.toBe('600 of 600');
    // outside the arm panel a drag does nothing
    m.sim.dragged!(5, 10_000);
    expect(m.ctx.params.angle).toBe(160);
  });

  it('draws a thumbnail and a narrow light page without a readout going missing', () => {
    const t = mount({}, 'dark', 320, true);
    t.run(40);
    expect(t.read('Frames')).toBe('600 of 600');
    const n = mount({ noise: 0, turn: 80, angle: 20 }, 'light', 320);
    n.run(10);
    expect(n.read('Spread, predicted')).toBe('0.00 °');
  });
});
