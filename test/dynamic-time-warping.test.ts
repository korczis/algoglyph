// dynamic-time-warping (src/plates/dynamic-time-warping): a jab graded against a template whatever
// its tempo. References come from outside the code under test: DTW by plain recursion with
// memoisation over every monotone path, the band's cell count by its floor and ceiling, and the
// true warp the attempt was built with.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { dtw, inBand, jab, lockStep, pair, TEMPLATE_FRAMES, warpError } from '../src/plates/dynamic-time-warping/warp';
import plate, { WARPS, warpSweep } from '../src/plates/dynamic-time-warping/plate';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

/** DTW as its recurrence states it, top down, inside the band. */
function dtwRef(a: number[], b: number[], r: number): number {
  const M = a.length; const N = b.length; const memo = new Map<number, number>();
  const ok = (i: number, j: number) => Math.abs(i - (j * (M - 1)) / (N - 1)) <= r;
  const D = (i: number, j: number): number => {
    if (i < 0 || j < 0 || !ok(i, j)) return Infinity;
    const key = i * N + j;
    if (memo.has(key)) return memo.get(key)!;
    const c = Math.abs(a[i] - b[j]);
    const v = i === 0 && j === 0 ? c : c + Math.min(D(i - 1, j), D(i, j - 1), D(i - 1, j - 1));
    memo.set(key, v);
    return v;
  };
  return D(M - 1, N - 1);
}

function mount(params: Params = {}, theme: Theme = 'dark', width = 800, thumbnail = false) {
  let rows: Stat[] = []; let charts = 0;
  const all = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), pace: 4096, ...params };
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 4242, rnd: mulberry32(4242), theme,
    ...GROUNDS[theme], thumbnail, palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart: () => { charts++; },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return { sim, charts: () => charts, run: (n: number) => { for (let i = 0; i < n; i++) sim.draw(); },
    read: (label: string) => rows.find((r) => r.label === label)?.value ?? '' };
}

describe('dynamic-time-warping: the alignment', () => {
  it('finds the recurrence’s cost, inside and without a band', () => {
    const rnd = mulberry32(9);
    for (let t = 0; t < 30; t++) {
      const a = Array.from({ length: 5 + Math.floor(rnd() * 20) }, () => 100 * rnd());
      const b = Array.from({ length: 5 + Math.floor(rnd() * 20) }, () => 100 * rnd());
      for (const r of [1, 3, 100]) expect(dtw(a, b, r).cost).toBeCloseTo(dtwRef(a, b, r), 9);
    }
  });

  it('returns a monotone path from corner to corner whose costs add up to the total', () => {
    const q = pair(4242, 1.3, 0.6, 1, 2);
    const al = dtw(q.template, q.attempt, 60);
    expect(al.path[0]).toEqual([0, 0]);
    expect(al.path[al.path.length - 1]).toEqual([al.M - 1, al.N - 1]);
    let sum = 0;
    al.path.forEach(([i, j], k) => {
      sum += Math.abs(q.template[i] - q.attempt[j]);
      if (k) {
        const [pi, pj] = al.path[k - 1];
        expect([[1, 0], [0, 1], [1, 1]]).toContainEqual([i - pi, j - pj]);
      }
    });
    expect(sum).toBeCloseTo(al.cost, 9);
  });

  it('computes exactly the cells of the band, as its floors and ceilings count them', () => {
    for (const [M, N, r] of [[45, 59, 3], [45, 27, 1], [45, 72, 10], [45, 45, 0.5]]) {
      let expected = 0;
      for (let j = 0; j < N; j++) {
        const c = (j * (M - 1)) / (N - 1);
        expected += Math.min(M - 1, Math.floor(c + r)) - Math.max(0, Math.ceil(c - r)) + 1;
      }
      const a = new Array(M).fill(0); const b = new Array(N).fill(0);
      expect(dtw(a, b, r).cells).toBe(expected);
      let brute = 0;
      for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) if (inBand(i, j, M, N, r)) brute++;
      expect(brute).toBe(expected);
    }
  });

  it('recovers the warp the attempt was built with, to about a frame', () => {
    for (const [tempo, warp] of [[1.3, 0.6], [0.7, 0.3], [1.6, 1]]) {
      const q = pair(1, tempo, warp, 1, 0);
      expect(warpError(dtw(q.template, q.attempt, 100), q.truth)).toBeLessThan(1.5);
      // the truth itself runs from the first template frame to the last
      expect(q.truth[0]).toBe(0);
      expect(q.truth[q.truth.length - 1]).toBeCloseTo(TEMPLATE_FRAMES - 1, 12);
    }
  });

  it('builds the jab from guard to lockout and back, and compares frame for frame by resampling', () => {
    expect([jab(0), jab(0.45), jab(0.9)]).toEqual([0, 1, 0]);
    const q = pair(3, 1, 0, 1, 0);
    expect(lockStep(q.template, q.attempt)).toBe(0);
    expect(dtw(q.template, q.attempt, 60).cost).toBe(0);
  });
});

describe('dynamic-time-warping: the plate', () => {
  it('fills the matrix, traces the path and reports the grades', () => {
    const m = mount();
    m.run(3);
    expect(m.read('DTW cost per step')).toBe('—');
    m.run(400);
    expect(m.read('Cells computed')).toBe('2655 of 2655');
    expect(m.read('Path length')).toMatch(/steps/);
    expect(m.charts()).toBeGreaterThan(0);
    const c = warpSweep(4242, 1.3, 1, 0, 60);
    expect(c.series[0].points.map((q) => q[0])).toEqual(WARPS);
    // DTW absorbs the warp; frame for frame does not
    for (const [, v] of c.series[0].points) expect(v).toBeLessThan(2);
    expect(c.series[1].points[10][1]).toBeGreaterThan(c.series[1].points[0][1]);
  });

  it('draws a narrow light page with a band, and a thumbnail', () => {
    const n = mount({ band: 2, tempo: 0.6 }, 'light', 320);
    n.run(300);
    expect(n.read('Cells computed')).toMatch(/of 1215$/);
    const t = mount({}, 'dark', 390, true);
    t.run(30);
    expect(t.read('Progress')).toMatch(/^(\d+) of \1 steps$/);
  });
});
