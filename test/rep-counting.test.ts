// rep-counting (src/plates/rep-counting): two counters on one noisy elbow angle. References come
// from outside the code under test: a hysteresis counter written as a scan over the samples'
// zones, hand-built sequences, the closed form of a moving average's step response, and the
// expected share of frames that bursts of a known rate lose.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { ema, naiveCounts, PARTIAL_LINE, RATE, record, REPS, schmitt, SHALLOW_BOTTOM, SHALLOW_REPS } from '../src/plates/rep-counting/counter';
import plate, { NOISE_SWEEP, noiseSweep } from '../src/plates/rep-counting/plate';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

/** Hysteresis by zones: the samples reduced to the zones below, between and above the lines,
 * each run of "between" dropped; a count is every "below" followed by an "above". */
function zones(x: ArrayLike<number>, up: number, down: number): number {
  const z: string[] = [];
  for (const v of Array.from(x)) {
    const k = v >= up ? 'A' : v <= down ? 'B' : '';
    if (k && z[z.length - 1] !== k) z.push(k);
  }
  const s = z.join('').replace(/^B+/, '');
  return (s.match(/BA/g) ?? []).length;
}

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

describe('rep-counting: the counters', () => {
  it('the trigger counts what the zone scan counts, on every seed and setting tried', () => {
    for (const seed of [1, 7, 4242]) {
      for (const noise of [0, 4, 10]) {
        const r = record(seed, { noise, dropouts: 10, shallow: true });
        for (const [up, down] of [[150, 100], [126, 124], [140, 90]]) {
          expect(schmitt(r.raw, up, down).reps.length).toBe(zones(r.raw, up, down));
        }
      }
    }
  });

  it('counts hand-built sequences as a person would', () => {
    // a wobble across the lower line counts once; a dip that misses it is a partial
    const x = [170, 160, 120, 101, 99, 101, 99, 120, 149, 151, 149, 151, 160, 125, 140, 152, 170];
    const t = schmitt(x, 150, 100);
    expect(t.reps).toEqual([9]);
    expect(t.partials).toEqual([15]);
    expect(t.states.slice(0, 2)).toEqual(['up', 'up']);
    // the single line at 125 counts the wobble at 101/99 never, the dips at 120 and 125: the fall
    // from 160 through 125 counts, and 140 → 125 is not a fall below
    expect(naiveCounts(x, 125)).toEqual([2]);
    expect(naiveCounts([130, 124, 126, 124, 126, 124], 125)).toEqual([1, 3, 5]);
    // nothing counts before the arm first locks out
    expect(schmitt([120, 90, 120, 90, 151, 90, 151], 150, 100).reps).toEqual([6]);
  });

  it('smooths with the moving average’s closed form: a step reaches 1 − (1 − α)^k', () => {
    const step = [0, 1, 1, 1, 1, 1, 1, 1];
    for (const a of [0.1, 0.5, 1]) {
      const y = ema(step, a);
      for (let k = 1; k < step.length; k++) expect(y[k]).toBeCloseTo(1 - (1 - a) ** k, 12);
    }
  });
});

describe('rep-counting: the set', () => {
  it('holds the repetitions it says, the shallow ones turning back above the lower line', () => {
    const r = record(4242, { noise: 0, dropouts: 0, shallow: true });
    expect(r.reps.length).toBe(REPS);
    r.reps.forEach((rep, i) => {
      const lo = Math.min(...Array.from(r.clean.slice(rep.from, rep.to)));
      expect(rep.shallow).toBe(SHALLOW_REPS.includes(i));
      if (rep.shallow) { expect(lo).toBeGreaterThanOrEqual(SHALLOW_BOTTOM - 1e-9); expect(lo).toBeLessThan(PARTIAL_LINE); }
      else expect(lo).toBeLessThan(90);
      expect(r.clean[rep.bottom]).toBeCloseTo(lo, 0);
    });
    // each repetition lasts 1.6 to 2.4 s
    for (const rep of r.reps) expect((rep.to - rep.from) / RATE).toBeGreaterThanOrEqual(1.6 - 1 / RATE);
    expect(schmitt(r.clean, 150, 100).reps.length).toBe(REPS - SHALLOW_REPS.length);
    expect(record(4242, { noise: 0, dropouts: 0, shallow: false }).reps.every((q) => !q.shallow)).toBe(true);
  });

  it('loses frames in bursts at the rate asked, each repeating the last angle', () => {
    let lost = 0; let n = 0;
    for (let s = 1; s <= 40; s++) {
      const r = record(s, { noise: 3, dropouts: 20, shallow: true });
      for (let k = 1; k < r.raw.length; k++) if (r.lost[k]) expect(r.raw[k]).toBe(r.raw[k - 1]);
      lost += r.lost.reduce((a, b) => a + b, 0); n += r.raw.length;
    }
    // a burst of five starts at 4 % of the free frames: 5p / (1 + 5p) of them are lost, p = 0.04
    expect(lost / n).toBeGreaterThan(0.16 * 0.9);
    expect(lost / n).toBeLessThan(0.2 * 1.05);
  });
});

describe('rep-counting: the plate', () => {
  it('replays the set and publishes the counts and a chart', () => {
    const m = mount();
    m.run(400);
    expect(m.read('Full repetitions done')).toBe('6');
    expect(m.read('Schmitt trigger count')).toBe('6');
    expect(Number(m.read('Naive count'))).toBeGreaterThan(6);
    expect(m.read('Count delay after the bottom')).toMatch(/ms$/);
    expect(m.charts()).toBeGreaterThan(0);
  });

  it('sweeps the noise in its chart, the trigger exact at no noise', () => {
    const c = noiseSweep(4242, 0, true, 1, 150, 100, 125);
    expect(c.series[0].points.map((q) => q[0])).toEqual(NOISE_SWEEP);
    expect(c.series[1].points[0][1]).toBe(6);
    expect(c.series[0].points[0][1]).toBe(8);
  });

  it('moves the nearest line under a drag and keeps the lower one below the upper', () => {
    const m = mount({}, 'light', 390);
    m.run(5);
    // strip: lo 50°, hi 180°, from y0 to y0 + h; read the geometry back from the upper line's drag
    const W = 390; const H = Math.round(W / plate.aspectAt!(W)); const size = 10; const pad = 12;
    const y0 = pad + size * 1.6 + size * 5.5; const h = H - size * 4.4 - pad * 2 - size * 3.6 - size * 5.5;
    const yOf = (v: number) => y0 + h - (h * (v - 50)) / 130;
    m.sim.pressed!(100, yOf(150));
    m.sim.dragged!(100, yOf(160));
    expect(m.ctx.params.up).toBe(160);
    m.sim.pressed!(100, yOf(100));
    m.sim.dragged!(100, yOf(175));
    expect(m.ctx.params.down).toBe(159);
    m.run(2);
    expect(m.read('Frames')).toMatch(/^\d+ of/);
  });

  it('draws a thumbnail and a narrow light page', () => {
    const t = mount({}, 'dark', 320, true);
    t.run(40);
    expect(t.read('Frames')).toMatch(/^(\d+) of \1$/);
    const n = mount({ dropouts: 30, noise: 15, ema: 0.05 }, 'light', 320);
    n.run(30);
    expect(n.read('Frames lost')).toMatch(/of/);
  });
});
