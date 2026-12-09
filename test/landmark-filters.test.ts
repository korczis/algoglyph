// landmark-filters (src/plates/landmark-filters): four ways to clean a tracked wrist. References
// come from outside the code under test: the moving average's closed forms on white noise and on
// a ramp, a Kalman filter written here with general 2 × 2 matrices, the One Euro filter at beta 0
// as the low-pass its paper defines, and the minimum-jerk profile's own midpoint and peak.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { gaussian, mulberry32 } from '../src/core/random';
import { ema, JABS, kalman, measure, oneEuro, PEAK_RATIO, RATE, record, truthAt } from '../src/plates/landmark-filters/filters';
import plate, { ALPHAS, BETAS, frontier, LOG_QS, outputs } from '../src/plates/landmark-filters/plate';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

type M = number[][];
const mul = (a: M, b: M): M => a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => s + v * b[k][j], 0)));
const add = (a: M, b: M): M => a.map((r, i) => r.map((v, j) => v + b[i][j]));
const tr = (a: M): M => a[0].map((_, j) => a.map((r) => r[j]));

/** The textbook predict/update cycle with matrices, as a second implementation. */
function kalmanRef(z: number[], q: number, r: number, dt: number): number[] {
  const F = [[1, dt], [0, 1]]; const Q = [[q * dt ** 3 / 3, q * dt ** 2 / 2], [q * dt ** 2 / 2, q * dt]];
  let x = [[z[0]], [0]]; let P = [[r, 0], [0, 1e6]];
  const out = [z[0]];
  for (let k = 1; k < z.length; k++) {
    x = mul(F, x); P = add(mul(mul(F, P), tr(F)), Q);
    const S = P[0][0] + r; const K = [[P[0][0] / S], [P[1][0] / S]];
    const e = z[k] - x[0][0];
    x = [[x[0][0] + K[0][0] * e], [x[1][0] + K[1][0] * e]];
    P = mul([[1 - K[0][0], 0], [-K[1][0], 1]], P);
    out.push(x[0][0]);
  }
  return out;
}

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

describe('landmark-filters: the recording', () => {
  it('moves each jab on the minimum-jerk profile: half way at half time, peak speed 1.875 × mean', () => {
    const r = record(4242, 0);
    expect(r.jabs.length).toBe(JABS);
    for (const j of r.jabs) {
      expect(truthAt(r.jabs, j.t0 + j.out / 2)).toBeCloseTo(j.reach / 2, 12);
      expect(truthAt(r.jabs, j.t0 + j.out + 0.05)).toBe(j.reach);
      const h = 1e-6; const mid = j.t0 + j.out / 2;
      expect((truthAt(r.jabs, mid + h) - truthAt(r.jabs, mid - h)) / (2 * h)).toBeCloseTo(PEAK_RATIO * j.reach / j.out, 3);
    }
    // the truth stands still over every measured rest
    for (const [a, b] of r.rests) for (let k = a; k < b; k++) expect(r.truth[k]).toBe(0);
  });

  it('measures the truth itself as no lag and no jitter', () => {
    const r = record(7, 0);
    const m = measure(r, r.truth);
    expect(Math.abs(m.lag)).toBeLessThan(1);
    expect(m.jitter).toBe(0);
    // the best frame-to-frame secant of a sampled profile never beats its true peak by much
    expect(m.peak).toBeLessThan(100.5);
    expect(m.peak).toBeGreaterThan(90);
  });
});

describe('landmark-filters: the filters against references', () => {
  it('the moving average keeps α/√(2 − α) of white noise’s frame-to-frame change', () => {
    const rnd = mulberry32(3);
    const x = Array.from({ length: 200_000 }, () => gaussian(rnd));
    const d = (y: ArrayLike<number>) => { let s = 0; for (let k = 1001; k < y.length; k++) s += (y[k] - y[k - 1]) ** 2; return Math.sqrt(s / (y.length - 1001)); };
    for (const a of [0.2, 0.5, 0.8]) expect(d(ema(x, a)) / d(x)).toBeCloseTo(a / Math.sqrt(2 - a), 2);
  });

  it('the moving average trails a ramp by (1 − α)/α samples once settled', () => {
    const ramp = Array.from({ length: 400 }, (_, k) => 3 * k);
    for (const a of [0.2, 0.5]) {
      const y = ema(ramp, a);
      expect((ramp[399] - y[399]) / 3).toBeCloseTo((1 - a) / a, 6);
    }
  });

  it('the Kalman filter is the matrix filter, and tracks a ramp with no lag', () => {
    const r = record(11, 1.5);
    const z = Array.from(r.raw);
    for (const q of [1e3, 10 ** 4.5, 1e6]) {
      const a = kalman(z, q, 2.25); const b = kalmanRef(z, q, 2.25, 1 / RATE);
      for (let k = 0; k < z.length; k++) expect(a[k]).toBeCloseTo(b[k], 8);
    }
    const ramp = Array.from({ length: 300 }, (_, k) => 2 * k);
    expect(kalman(ramp, 1e4, 1)[299]).toBeCloseTo(598, 6);
  });

  it('the One Euro kernel at beta 0 is the paper’s low-pass of weight 1 / (1 + τ/Tₑ)', () => {
    const r = record(5, 1.5);
    for (const fc of [0.5, 1, 4]) {
      const tau = 1 / (2 * Math.PI * fc); const alpha = 1 / (1 + tau * RATE);
      const y = oneEuro(r, r.raw, fc, 0).y!;
      const e = ema(r.raw, alpha);
      // the kernel answers in single precision: equal to a few parts in 10⁷
      for (let k = 0; k < y.length; k++) expect(Math.abs(y[k] - e[k])).toBeLessThan(1e-6 * Math.max(1, Math.abs(e[k])));
    }
    expect(oneEuro(r, r.raw, 0, 0).refusal).toMatch(/invalid_input/);
  });
});

describe('landmark-filters: the plate', () => {
  it('says why a filter too heavy to reach half extension has no lag', () => {
    const r = record(4242, 1.5);
    expect(measure(r, ema(r.raw, 0.05)).crossed).toBe(0);
    expect(measure(r, r.raw).crossed).toBe(JABS);
    const m = mount({ alpha: 0.05 });
    m.run(600);
    expect(m.read('Moving average (EMA)')).toMatch(/^lag undefined, it passes half extension in 0 of 6 jabs/);
  });

  it('measures every filter on the run and draws the frontier of each', () => {
    const m = mount();
    m.run(600);
    expect(m.read('Jabs measured')).toBe(`${JABS} of ${JABS}`);
    for (const f of ['Raw samples', 'Moving average (EMA)', 'One Euro filter', 'Kalman filter']) {
      expect(m.read(f)).toMatch(/ms lag · [\d.]+ % jitter kept · [\d.]+ % of peak speed/);
    }
    const o = outputs(4242, 1.5, 0.5, 1, 0.02, 4.5);
    const c = frontier(o, 1.5, 1);
    expect(c.series.map((s) => s.points.length)).toEqual([ALPHAS.length, BETAS.length, LOG_QS.length]);
    // along each sweep, less smoothing keeps more jitter
    const ema1 = c.series[0].points;
    expect(ema1[ema1.length - 1][0]).toBeCloseTo(100, 6);
    expect(ema1[0][0]).toBeLessThan(ema1[ema1.length - 1][0]);
    expect(m.charts()).toBeGreaterThan(0);
  });

  it('says so when the kernel refuses, and keeps drawing the rest', () => {
    const m = mount({ min_cutoff: 0.1, beta: 0 }, 'light', 320);
    m.run(10);
    expect(m.read('One Euro filter')).toMatch(/lag/);
    // a cutoff of 0 is refused by the kernel; the plate's slider never asks it, the module does
    expect(outputs(1, 1, 0.5, 0, 0, 4).out.euro).toBeNull();
  });

  it('draws thumbnails, every focus and a narrow light page', () => {
    for (const focus of ['all', 'ema', 'euro', 'kalman']) {
      const t = mount({ focus }, focus === 'ema' ? 'light' : 'dark', focus === 'kalman' ? 320 : 800, focus === 'all');
      t.run(30);
      expect(t.read('Frames')).toMatch(/of/);
    }
  });
});
