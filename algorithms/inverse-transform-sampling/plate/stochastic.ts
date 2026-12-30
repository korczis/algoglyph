// Even numbers sent through the inverse of a distribution function: the way of the last ones, across to the curve
// and down, and the histogram that builds up below the density. How far the draws are from the distribution is
// measured by the largest gap between the two functions, and the inverse is asked to undo the function itself.
import { num, str } from '../../../src/core/plate';
import { fmt, pct } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

export interface Shape { mass(x: number): number; place(u: number): number; density(x: number): number; lo: number; hi: number }

/** Distributions whose function can be turned round with pen and paper. */
export const SHAPES: Record<string, Shape> = {
  waiting: { mass: (x) => (x <= 0 ? 0 : -Math.expm1(-x)), place: (u) => -Math.log1p(-u), density: (x) => (x < 0 ? 0 : Math.exp(-x)), lo: 0, hi: 6 },
  swing: { mass: (x) => 0.5 + Math.asin(Math.max(-1, Math.min(1, x))) / Math.PI, place: (u) => -Math.cos(Math.PI * u), density: (x) => (x * x < 1 ? 1 / (Math.PI * Math.sqrt(1 - x * x)) : 0), lo: -1, hi: 1 },
  tails: { mass: (x) => 0.5 + Math.atan(x) / Math.PI, place: (u) => Math.tan(Math.PI * (u - 0.5)), density: (x) => 1 / (Math.PI * (1 + x * x)), lo: -8, hi: 8 },
  ramp: { mass: (x) => Math.max(0, Math.min(1, x)) ** 2, place: (u) => Math.sqrt(u), density: (x) => (x >= 0 && x <= 1 ? 2 * x : 0), lo: 0, hi: 1 },
};

/** The largest gap between the share of the draws up to a place and the mass up to it. */
export function widestGap(draws: Float64Array, mass: (x: number) => number): number {
  const s = draws.slice().sort();
  let gap = 0;
  s.forEach((x, i) => { const m = mass(x); gap = Math.max(gap, m - i / s.length, (i + 1) / s.length - m); });
  return gap;
}

const FRAMES = 60;
const BINS = 48;
const WAYS = 12;

export interface InverseResult { draws: Float64Array; gap: number; undone: number }

export const kernel: StochasticKernel<InverseResult> = {
  params: [
    { kind: 'select', key: 'shape', label: 'Distribution', value: 'waiting', options: [{ value: 'waiting', label: 'the wait for a click (exponential)' }, { value: 'swing', label: 'the place of a pendulum (arcsine)' }, { value: 'tails', label: 'the spot of a turning lamp (Cauchy)' }, { value: 'ramp', label: 'the larger of two even numbers (ramp)' }], rebuild: true },
    { kind: 'range', key: 'count', label: 'Numbers', min: 1000, max: 50000, step: 1000, value: 20000, rebuild: true },
  ],
  chart: { title: 'Largest gap between the draws and the distribution', x: { label: 'numbers', log: true }, y: { label: 'gap', log: true } },
  *run(ops, cfg) {
    const shape = SHAPES[str(cfg, 'shape')];
    const count = num(cfg, 'count');
    let undone = 0;
    for (let i = 0; i < 1000; i++) undone = Math.max(undone, Math.abs(shape.mass(shape.place((i + 0.5) / 1000)) - (i + 0.5) / 1000));
    const at = (i: number): number => shape.lo + ((shape.hi - shape.lo) * i) / 200;
    const curve = Array.from({ length: 201 }, (_, i): [number, number] => [at(i), shape.mass(at(i))]);
    // the picture ends at lo and hi: the density is scaled to what lies between them
    const seen = shape.mass(shape.hi) - shape.mass(shape.lo);
    const density = Array.from({ length: 199 }, (_, i): [number, number] => [at(i + 1), shape.density(at(i + 1)) / seen]);
    const draws = new Float64Array(count);
    const bins = new Array<number>(BINS).fill(0);
    let done = 0;
    let gap = 0;
    for (let k = 1; k <= FRAMES; k++) {
      const end = Math.round(count * (k / FRAMES) ** 2);
      const ways: [number, number][] = [];
      for (; done < end; done++) {
        const u = ops.rnd();
        const x = shape.place(u);
        draws[done] = x;
        const b = Math.floor(((x - shape.lo) / (shape.hi - shape.lo)) * BINS);
        if (b >= 0 && b < BINS) bins[b]++;
        if (end - done <= WAYS) ways.push([u, x]);
      }
      if (!done) continue;
      gap = widestGap(draws.slice(0, done), shape.mass);
      ops.point('largest gap', done, gap);
      ops.point('one over the root of the numbers', done, 1 / Math.sqrt(done));
      ops.frame([
        { kind: 'plot', title: 'from number to value', x: [shape.lo, shape.hi], y: [0, 1], lines: [...ways.map(([u, x]) => { const to = Math.max(shape.lo, Math.min(shape.hi, x)); return { pts: [[shape.lo, u], [to, u], [to, 0]] as [number, number][], tone: 0.75, alpha: 0.7 }; }), { pts: curve, tone: 0.3, weight: 2 }] },
        { kind: 'hist', title: 'draws, and the density', lo: shape.lo, hi: shape.hi, bins: [...bins], tone: 0.6, density },
      ], [
        { label: 'Numbers used', value: fmt(done) },
        { label: 'Largest error of the inverse itself', value: undone.toFixed(12) },
        { label: 'Largest gap to the distribution', value: pct(gap, 2) },
        { label: 'Gap times the root of the numbers', value: fmt(gap * Math.sqrt(done), 3) },
        { label: 'Numbers for one value', value: '1' },
      ]);
      yield;
    }
    return { draws, gap, undone };
  },
};
