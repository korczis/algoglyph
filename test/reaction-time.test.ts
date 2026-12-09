// reaction-time (src/plates/reaction-time): Hick's law measured through a camera and a punch
// detector. References come from outside the code under test: the minimum-jerk speed crossing a
// line found by bisection, hand-built speed sequences for the detector, the latency a sampling
// grid of known spacing adds (between none and one frame), and Hick's line recovered exactly
// when nothing but the sampling disturbs it.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import plate, { ON_SWEEP, onSweep } from '../src/plates/reaction-time/plate';
import {
  bits, crossingTime, detect, judge, LEVELS, PER_LEVEL, peakSpeed, REACH_M, session, summarise, TRIALS, wristSpeed,
} from '../src/plates/reaction-time/session';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

const BASE = { a: 200, b: 150, spread: 40, punchMs: 250, fps: 30, noise: 0.3 };

function mount(params: Params = {}, theme: Theme = 'dark', width = 800, thumbnail = false) {
  let rows: Stat[] = []; let charts = 0;
  const all = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), pace: 4096, ...params };
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 4242, rnd: mulberry32(4242), theme,
    ...GROUNDS[theme], thumbnail, palette: () => lookupPalette('phosphor'), stats: (r) => { rows = r; }, chart: () => { charts++; },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return { sim, ctx, charts: () => charts, run: (n: number) => { for (let i = 0; i < n; i++) sim.draw(); },
    read: (label: string) => rows.find((r) => r.label === label)?.value ?? '' };
}

describe('reaction-time: the punch', () => {
  it('crosses a speed where bisection on the minimum-jerk speed finds it', () => {
    for (const T of [0.15, 0.25, 0.4]) {
      for (const v of [0.5, 0.8, 2.5]) {
        if (v > peakSpeed(T)) { expect(crossingTime(v, T)).toBeNaN(); continue; }
        let lo = 0; let hi = T / 2;
        for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (wristSpeed(m, 0, T) < v) lo = m; else hi = m; }
        expect(crossingTime(v, T)).toBeCloseTo(lo, 9);
      }
    }
  });

  it('covers the reach: the extension’s speed integrates to 0.5 m and peaks at 1.875 D/T', () => {
    const T = 0.25; let d = 0; let top = 0; const n = 20000;
    for (let k = 0; k < n; k++) { const v = wristSpeed(((k + 0.5) / n) * T, 0, T); d += (v * T) / n; top = Math.max(top, v); }
    expect(d).toBeCloseTo(REACH_M, 6);
    expect(top).toBeCloseTo(peakSpeed(T), 4);
    expect(wristSpeed(-0.01, 0, T)).toBe(0);
  });
});

describe('reaction-time: the detector', () => {
  it('fires once per crossing, re-arms under the off line and back-dates to it', () => {
    const t = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    const v = [0.1, 0.5, 1.0, 3.0, 2.0, 3.0, 0.5, 3.0, 0.2, 0.1];
    const d = detect(t, v, 2.5, 0.8, 0.2);
    // fires at 0.3; 0.5 does not count (never re-armed); re-arms at 0.6, fires at 0.7
    expect(d.map((x) => x.at)).toEqual([3, 7]);
    expect(d.map((x) => x.back)).toEqual([1, 6]);
    // a refractory time longer than the gap keeps the second firing out
    expect(detect(t, v, 2.5, 0.8, 0.5).map((x) => x.at)).toEqual([3]);
  });

  it('is late by the crossing time plus less than one frame, and back-dating by less', () => {
    const o = { ...BASE, spread: 0, noise: 0, fps: 60 };
    const trials = session(9, o);
    const res = trials.map((t) => judge(t, 2.5, 0.8));
    const cross = 1000 * crossingTime(2.5, 0.25); const crossOff = 1000 * crossingTime(0.8, 0.25);
    for (const r of res) {
      expect(r.missed).toBe(false);
      expect(r.lag).toBeGreaterThanOrEqual(cross - 1e-6);
      expect(r.lag).toBeLessThan(cross + 1000 / 60);
      expect(r.lagBack).toBeLessThanOrEqual(crossOff + 1e-6);
      expect(r.lagBack).toBeGreaterThan(crossOff - 1000 / 60);
      expect(r.early).toBe(0);
    }
    // the mean lag is the crossing plus half a frame, give or take what 40 phases scatter
    const s = summarise(trials, res);
    expect(s.lag).toBeGreaterThan(cross + 1000 / 120 - 4);
    expect(s.lag).toBeLessThan(cross + 1000 / 120 + 4);
  });
});

describe('reaction-time: the session', () => {
  it('cycles through the levels, the same for the same seed', () => {
    const t = session(4242, BASE);
    expect(t.length).toBe(TRIALS);
    for (const n of LEVELS) expect(t.filter((q) => q.n === n).length).toBe(PER_LEVEL);
    for (const q of t) { expect(q.cue).toBeLessThan(q.n); expect(q.onset_s).toBeGreaterThan(q.cue_s); }
    expect(session(4242, BASE).map((q) => q.onset_s)).toEqual(t.map((q) => q.onset_s));
    expect(bits(1)).toBe(1); expect(bits(3)).toBe(2);
  });

  it('recovers Hick’s slope when only the sampling disturbs it, and shifts the intercept by the lag', () => {
    const o = { ...BASE, spread: 0, noise: 0, fps: 240 };
    const t = session(4242, o);
    const s = summarise(t, t.map((q) => judge(q, 2.5, 0.8)));
    expect(s.fit[1]).toBeCloseTo(150, 0);
    expect(s.fit[0]).toBeCloseTo(200 + 1000 * crossingTime(2.5, 0.25) + 1000 / 480, -1);
    expect(s.fitBack[0]).toBeLessThan(s.fit[0]);
  });

  it('misses a punch that never reaches the on line', () => {
    const t = session(4242, { ...BASE, punchMs: 400, noise: 0 });
    const s = summarise(t, t.map((q) => judge(q, 2.5, 0.8)));
    expect(s.missed).toBe(TRIALS);
    expect(Number.isNaN(s.lag)).toBe(true);
  });
});

describe('reaction-time: the plate', () => {
  it('replays the session and publishes Hick’s fit, the latencies and a chart', () => {
    const m = mount();
    m.run(200);
    expect(m.read('Trials')).toBe(`${TRIALS} of ${TRIALS}`);
    expect(m.read('Hick slope fitted')).toMatch(/ms a bit \(true 150\)$/);
    expect(m.read('Detector latency, firing')).toMatch(/^\d+\.\d ms ± /);
    expect(m.read('Peak wrist speed')).toBe('3.75 m/s');
    expect(m.charts()).toBeGreaterThan(0);
  });

  it('sweeps the on line in its chart, the lag growing with it', () => {
    const c = onSweep(4242, { ...BASE, noise: 0 }, 0.8);
    const lag = c.series[0].points;
    expect(lag[0][0]).toBe(ON_SWEEP[0]);
    for (let i = 1; i < lag.length; i++) expect(lag[i][1]).toBeGreaterThanOrEqual(lag[i - 1][1]);
    // lines above the peak (3.75 m/s) are missed and left out
    expect(lag[lag.length - 1][0]).toBeLessThanOrEqual(3.75);
  });

  it('moves the on line under a drag and keeps it above the off line', () => {
    const m = mount({}, 'light', 390);
    m.run(3);
    const W = 390; const H = Math.round(W / plate.aspectAt!(W)); const size = 10; const pad = 12;
    const y0 = pad + size * 3.2 + size * 1.4; const h = (H - size * 6.2) * 0.46 - size * 3.2 - size * 3.4;
    const vHi = 3.75 * 1.15;
    const yOf = (v: number) => y0 + h - (h * v) / vHi;
    m.sim.pressed!(100, yOf(2.5));
    m.sim.dragged!(100, yOf(3));
    expect(m.ctx.params.on).toBeCloseTo(3, 5);
    m.sim.pressed!(100, yOf(0.8));
    m.sim.dragged!(100, yOf(4.2));
    expect(m.ctx.params.off).toBeCloseTo(2, 5);
    m.run(2);
    expect(m.read('Trials')).toMatch(/^\d+ of/);
  });

  it('draws a thumbnail, a narrow light page and a session of missed punches', () => {
    const t = mount({}, 'dark', 320, true);
    t.run(30);
    expect(t.read('Trials')).toBe(`${TRIALS} of ${TRIALS}`);
    const n = mount({ punch_ms: 450, noise: 0, fps: '240' }, 'light', 320);
    n.run(10);
    expect(n.read('Punches missed')).toBe(String(TRIALS));
    expect(n.read('Detector latency, firing')).toBe('—');
  });
});
