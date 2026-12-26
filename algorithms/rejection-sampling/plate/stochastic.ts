// Darts thrown evenly at a box with a curve in it. Those under the curve are kept, and the histogram of their
// places takes its form. The share kept is measured against the share of the box under the curve, so the box
// can be made too high and the price read off.
import { num, str } from '../../../src/core/plate';
import { fmt, pct } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

export interface Curve { at(x: number): number; peak: number; lo: number; hi: number }

const hill = (x: number, m: number, s: number): number => Math.exp(-(((x - m) / s) ** 2) / 2);

/** Curves with no handy inverse, each with a height it does not pass. */
export const CURVES: Record<string, Curve> = {
  hills: { at: (x) => hill(x, -1.5, 0.5) + 0.6 * hill(x, 1, 0.8), peak: 1.01, lo: -4, hi: 4 },
  circle: { at: (x) => Math.sqrt(Math.max(0, 1 - x * x)), peak: 1, lo: -1, hi: 1 },
  // the light of one slit: the square of sin(x) over x
  slit: { at: (x) => (x === 0 ? 1 : (Math.sin(x) / x) ** 2), peak: 1, lo: -10, hi: 10 },
};

/** The area under a curve between two places, by the midpoints of many strips. */
export function areaOf(c: Curve, from: number, to: number, strips = 2000): number {
  const d = (to - from) / strips;
  let sum = 0;
  for (let i = 0; i < strips; i++) sum += c.at(from + (i + 0.5) * d);
  return sum * d;
}

/** One try: a place and a height from two numbers; the place when it is under the curve, else nothing. */
export function attempt(c: Curve, bound: number, u: number, v: number): number | null {
  const x = c.lo + u * (c.hi - c.lo);
  return v * bound < c.at(x) ? x : null;
}

/** Chi-square per degree of freedom of counts against their shares; places too rare to judge alone go together. */
export function misfit(counts: number[], share: number[]): number {
  const all = counts.reduce((s, c) => s + c, 0);
  const rare = [0, 0];
  const groups: number[][] = [rare];
  counts.forEach((c, b) => {
    if (all * share[b] >= 5) groups.push([c, all * share[b]]);
    else { rare[0] += c; rare[1] += all * share[b]; }
  });
  const used = groups.filter(([, want]) => want > 0.5);
  return used.reduce((s, [c, want]) => s + (c - want) ** 2 / want, 0) / Math.max(1, used.length - 1);
}

const FRAMES = 60;
const BINS = 24;
const SHOWN = 900;

export interface RejectionResult { tries: number; kept: number; chance: number; chi: number; bins: number[] }

export const kernel: StochasticKernel<RejectionResult> = {
  params: [
    { kind: 'select', key: 'curve', label: 'Curve', value: 'hills', options: [{ value: 'hills', label: 'two hills' }, { value: 'circle', label: 'half a circle' }, { value: 'slit', label: 'the light behind a slit' }], rebuild: true },
    { kind: 'range', key: 'loose', label: 'Height of the box, in peaks of the curve', min: 1, max: 5, step: 0.25, value: 1, rebuild: true },
    { kind: 'range', key: 'tries', label: 'Tries', min: 2000, max: 50000, step: 1000, value: 20000, rebuild: true },
  ],
  chart: { title: 'Share of the tries kept', x: { label: 'tries', log: true }, y: { label: 'share' } },
  *run(ops, cfg) {
    const curve = CURVES[str(cfg, 'curve')];
    const bound = curve.peak * num(cfg, 'loose');
    const tries = num(cfg, 'tries');
    const wide = curve.hi - curve.lo;
    const area = areaOf(curve, curve.lo, curve.hi);
    const chance = area / (bound * wide);
    const share = Array.from({ length: BINS }, (_, b) => areaOf(curve, curve.lo + (b * wide) / BINS, curve.lo + ((b + 1) * wide) / BINS, 200) / area);
    const line = Array.from({ length: 301 }, (_, i): [number, number] => { const x = curve.lo + (wide * i) / 300; return [x, curve.at(x)]; });
    const bins = new Array<number>(BINS).fill(0);
    const hit: [number, number][] = [];
    const missed: [number, number][] = [];
    let done = 0;
    let kept = 0;
    let chi = 0;
    for (let k = 1; k <= FRAMES; k++) {
      const end = Math.round(tries * (k / FRAMES) ** 2);
      for (; done < end; done++) {
        const u = ops.rnd();
        const v = ops.rnd();
        const x = ops.evaluate(attempt, curve, bound, u, v);
        if (x !== null) { kept++; bins[Math.min(BINS - 1, Math.floor(((x - curve.lo) / wide) * BINS))]++; }
        if (done < SHOWN) (x === null ? missed : hit).push([curve.lo + u * wide, v * bound]);
      }
      if (!kept) continue;
      chi = misfit(bins, share);
      ops.point('kept', done, kept / done);
      ops.point('under the curve', done, chance);
      ops.frame([
        { kind: 'plot', title: 'tries, bright if kept', x: [curve.lo, curve.hi], y: [0, bound], lines: [{ pts: line, tone: 0.3, weight: 2 }], dots: [{ pts: [...missed], tone: -1, size: 2, alpha: 0.3 }, { pts: [...hit], tone: 0.75, size: 2.5 }] },
        { kind: 'hist', title: 'kept, and the curve', lo: curve.lo, hi: curve.hi, bins: [...bins], tone: 0.6, density: line.map(([x, y]): [number, number] => [x, y / area]) },
      ], [
        { label: 'Tries', value: fmt(done) },
        { label: 'Kept (measured)', value: pct(kept / done, 2) },
        { label: 'Of the box under the curve', value: pct(chance, 2) },
        { label: 'Tries for one draw', value: fmt(done / kept, 2) },
        { label: 'Misfit of the places kept', value: fmt(chi, 3) },
      ]);
      yield;
    }
    return { tries: done, kept, chance, chi, bins };
  },
};
