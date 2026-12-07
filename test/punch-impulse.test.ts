// punch-impulse (src/plates/punch-impulse): a punch as two bodies and a Kelvin–Voigt contact.
// References come from outside the code under test: the damped oscillator's analytic overlap
// δ(t) = (v/ω_d)·e^(−ζω_n t)·sin(ω_d t), a force that only pushes, conservation of momentum, the energy balance with the
// restitution's loss, and the camera's bound (it cannot read more than impulse × frame rate).
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { camera, closedForm, energyTaken, forceAt, position, reduced, restitution, simulate, speed, zetaOf } from '../src/plates/punch-impulse/impact';
import plate, { K_SWEEP, phaseOf, STEPS_SHOWN, stiffnessSweep } from '../src/plates/punch-impulse/plate';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

const BASE = { v: 9, m: 2.9, M: 5, k: 80000, e: 0.5 };

function mount(params: Params = {}, theme: Theme = 'dark', width = 800, thumbnail = false) {
  let rows: Stat[] = []; let charts = 0;
  const all = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), pace: 4096, ...params };
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 4242, rnd: mulberry32(4242), theme,
    ...GROUNDS[theme], thumbnail, palette: () => lookupPalette('ember'), stats: (r) => { rows = r; }, chart: () => { charts++; },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return { sim, ctx, charts: () => charts, run: (n: number) => { for (let i = 0; i < n; i++) sim.draw(); },
    read: (label: string) => rows.find((r) => r.label === label)?.value ?? '' };
}

describe('punch-impulse: the contact', () => {
  it('follows the damped oscillator’s analytic overlap and force', () => {
    for (const c of [BASE, { ...BASE, e: 1 }, { ...BASE, e: 0.35, M: 30, k: 20000 }]) {
      const cf = closedForm(c); const im = simulate(c);
      const damp = 2 * cf.zeta * Math.sqrt(c.k * cf.mu);
      let peak = 0;
      for (let i = 0; i < im.t.length; i += 50) {
        const t = im.t[i];
        const env = Math.exp(-cf.zeta * cf.wn * t);
        const d = (c.v / cf.wd) * env * Math.sin(cf.wd * t);
        const dv = c.v * env * (Math.cos(cf.wd * t) - (cf.zeta * cf.wn / cf.wd) * Math.sin(cf.wd * t));
        expect(im.x1[i] - im.x2[i]).toBeCloseTo(d, 9);
        if (i > 0 && i < im.t.length - 1) expect(im.F[i]).toBeCloseTo(c.k * d + damp * dv, 3);
      }
      for (let i = 0; i <= 20000; i++) {
        const t = (cf.tc * i) / 20000; const env = Math.exp(-cf.zeta * cf.wn * t);
        const d = (c.v / cf.wd) * env * Math.sin(cf.wd * t);
        const dv = c.v * env * (Math.cos(cf.wd * t) - (cf.zeta * cf.wn / cf.wd) * Math.sin(cf.wd * t));
        peak = Math.max(peak, c.k * d + damp * dv);
      }
      expect(im.peak).toBeCloseTo(peak, -1);
      expect(im.tc).toBeCloseTo(cf.tc, 7);
      // a glove pushes and never pulls, and lets go when it stops pushing
      expect(Math.min(...im.F)).toBe(0);
      expect(im.F[im.F.length - 2]).toBeLessThan(0.01 * im.peak);
    }
  });

  it('passes the closed-form impulse and conserves momentum, losing what the restitution says', () => {
    for (const c of [BASE, { ...BASE, e: 1 }, { ...BASE, e: 0.2, m: 1, M: 60 }]) {
      const cf = closedForm(c); const im = simulate(c);
      expect(im.J / cf.J).toBeCloseTo(1, 6);
      expect(c.m * im.fistAfter + c.M * im.targetAfter).toBeCloseTo(c.m * c.v, 6);
      // the separating speed is e times the closing speed
      expect(im.targetAfter - im.fistAfter).toBeCloseTo(c.e * c.v, 5);
      const before = 0.5 * c.m * c.v ** 2;
      const after = 0.5 * c.m * im.fistAfter ** 2 + 0.5 * c.M * im.targetAfter ** 2;
      expect(before - after).toBeCloseTo(cf.lost, 4);
      expect(energyTaken(c, im)).toBeCloseTo(before - after, 9);
    }
    expect(zetaOf(1)).toBe(0);
    for (const e of [0.15, 0.5, 0.9]) expect(restitution(zetaOf(e))).toBeCloseTo(e, 9);
    expect(restitution(1 - 1e-9)).toBeCloseTo(Math.exp(-2), 3);
    expect(reduced(2, 2)).toBe(1);
  });

  it('peaks at v·√(kμ) without damping', () => {
    const c = { ...BASE, e: 1 };
    expect(simulate(c).peak).toBeCloseTo(c.v * Math.sqrt(c.k * reduced(c.m, c.M)), 0);
  });

  it('moves the bodies uniformly outside the contact', () => {
    const im = simulate(BASE);
    expect(position(im, 'fist', -0.01, 9)).toBeCloseTo(-0.09, 12);
    expect(position(im, 'target', -0.01, 9)).toBe(0);
    const a = position(im, 'target', im.tc + 0.01, 9) - position(im, 'target', im.tc, 9);
    expect(a).toBeCloseTo(im.targetAfter * 0.01, 9);
    expect(speed(im, 'fist', -1, 9)).toBe(9);
    expect(speed(im, 'target', im.tc + 1, 9)).toBe(im.targetAfter);
    expect(forceAt(im, -0.001)).toBe(0);
    expect(forceAt(im, im.tc / 2)).toBeGreaterThan(0);
  });
});

describe('punch-impulse: the camera', () => {
  it('reads between half and all of impulse × frame rate when the contact is shorter than a frame', () => {
    // at every place the frames can fall, at the stiffnesses where the old window missed the contact
    for (const k of [20000, 80000, 320000, 1e6]) {
      const c = { ...BASE, k }; const im = simulate(c);
      for (let i = 0; i < 400; i++) {
        const cam = camera(im, c, 30, i / 400);
        expect(im.tc).toBeLessThan(1 / 30);
        expect(cam.estimate).toBeGreaterThanOrEqual((im.J * 30) / 2 * (1 - 1e-6));
        expect(cam.estimate).toBeLessThanOrEqual(im.J * 30 * (1 + 1e-6));
      }
    }
  });

  it('sees two whole intervals either side of the contact, and the peak when its frames are fine', () => {
    const im = simulate(BASE);
    for (const fps of [30, 240, 1000]) {
      for (const ph of [0, 0.5, 0.999]) {
        const { frames, estimate } = camera(im, BASE, fps, ph);
        expect(frames[0]).toBeLessThanOrEqual(-2 / fps);
        expect(frames[frames.length - 1]).toBeGreaterThanOrEqual(im.tc + 2 / fps);
        expect(estimate).toBeLessThan(im.peak);
      }
    }
    expect(camera(im, BASE, 1000, 0.5).estimate / im.peak).toBeGreaterThan(0.98);
  });

  it('never starts with the damper’s jump as the peak, at any restitution the slider offers', () => {
    const e = plate.params.find((d) => d.key === 'e')!;
    const im = simulate({ ...BASE, e: e.kind === 'range' ? e.min : 1 });
    expect(im.peak).toBeGreaterThan(im.F[1] * 1.02);
  });
});

describe('punch-impulse: the plate', () => {
  it('replays the contact and publishes its measures and a chart', () => {
    const m = mount();
    m.run(200);
    expect(m.read('Replay')).toMatch(new RegExp(`${STEPS_SHOWN} of ${STEPS_SHOWN} steps$`));
    expect(m.read('Impulse')).toBe('24.78 N·s (closed form 24.78 N·s)');
    expect(m.read('Contact time')).toBe('13.01 ms (closed form 13.01 ms)');
    expect(m.read('Target peak acceleration')).toMatch(/ g$/);
    expect(m.read('Energy the contact takes')).toBe('55.8 J (closed form 55.8 J)');
    expect(m.charts()).toBeGreaterThan(0);
  });

  it('sweeps the stiffness, the peak force growing and the camera under its ceiling', () => {
    const c = stiffnessSweep(BASE, 30, 4242);
    const [peak, cam, ceil] = c.series.map((s) => s.points);
    expect(peak.map((q) => q[0])).toEqual(K_SWEEP);
    for (let i = 1; i < peak.length; i++) expect(peak[i][1]).toBeGreaterThan(peak[i - 1][1]);
    for (let i = 0; i < cam.length; i++) expect(cam[i][1]).toBeLessThanOrEqual(ceil[i][1] + 1);
    expect(phaseOf(4242)).toBeGreaterThanOrEqual(0);
  });

  it('scrubs the replay when a plot is dragged', () => {
    const m = mount({ pace: 0.125 }, 'light', 900);
    m.run(1);
    // the force plot spans from left = pad + 3.2·size to 0.58·W − pad; size 14, pad 16.8
    const W = 900; const size = 14; const pad = 16.8; const H = Math.round(W / plate.aspectAt!(W));
    const left = pad + size * 3.2; const right = W * 0.58 - pad;
    const avail = H - size * 2.4; const top = avail * 0.3 + size * 1.6;
    m.sim.pressed!((left + right) / 2, top + 20);
    m.run(1);
    const v = Number(/(\d+) of/.exec(m.read('Replay'))![1]);
    expect(v).toBeGreaterThanOrEqual(STEPS_SHOWN / 2 - 2);
    m.sim.dragged!(left, top + 20);
    m.run(1);
    expect(Number(/(\d+) of/.exec(m.read('Replay'))![1])).toBeLessThan(10);
  });

  it('draws a thumbnail and a narrow light page with a heavy target', () => {
    const t = mount({}, 'dark', 320, true);
    t.run(40);
    expect(t.read('Replay')).toMatch(/300 of 300/);
    const n = mount({ M: 60, m: 0.5, e: 0.35, k: 5, fps: '1000' }, 'light', 320);
    n.run(30);
    expect(n.read('Target speed after')).toMatch(/m\/s$/);
  });
});
