// A walk over two hills of different height and width. Each step proposes a place up to a stride away and is
// taken with the chance of Metropolis and Hastings; the histogram of the places it stood on takes the form of
// the hills. The proposals can be pushed to one side, and the correction for that push can be left out.
import { bool, num } from '../../../src/core/plate';
import { fmt, pct } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

const LO = -4;
const HI = 5;
const hill = (x: number, m: number, s: number): number => Math.exp(-(((x - m) / s) ** 2) / 2);

/** The curve to walk on, known at every place, its area not used anywhere in the walk. */
export const hills = (x: number): number => hill(x, -1.5, 0.5) + 0.9 * hill(x, 1.5, 0.9);

/** The share of the area under the hills between two places, by the midpoints of many strips. */
export function shareOfHills(from: number, to: number, strips = 4000): number {
  const sum = (a: number, b: number): number => {
    let s = 0;
    for (let i = 0; i < strips; i++) s += hills(a + ((i + 0.5) * (b - a)) / strips);
    return s * (b - a);
  };
  return sum(from, to) / sum(LO - 4, HI + 4);
}

/** One number gives the side and the length of a proposal: to the right with the chance `right`, evenly up to a stride. */
export const propose = (u: number, right: number, stride: number): number => (u < right ? (u / right) * stride : -((u - right) / (1 - right)) * stride);

/** The chance to take a step by `by`: the weight there over the weight here, times the way back over the way there. */
export function chanceToGo(here: number, by: number, right: number, corrected: boolean): number {
  const push = corrected ? (by > 0 ? (1 - right) / right : right / (1 - right)) : 1;
  return Math.min(1, (hills(here + by) / hills(here)) * push);
}

const FRAMES = 60;
const BINS = 36;
const TRAIL = 400;

export interface WalkResult { steps: number; taken: number; left: number; exact: number; bins: number[] }

export const kernel: StochasticKernel<WalkResult> = {
  params: [
    { kind: 'range', key: 'stride', label: 'Longest step', min: 0.25, max: 12, step: 0.25, value: 4, rebuild: true },
    { kind: 'range', key: 'right', label: 'Chance to propose to the right', min: 0.1, max: 0.9, step: 0.05, value: 0.5, rebuild: true },
    { kind: 'toggle', key: 'corrected', label: 'Correct for the push', value: true, rebuild: true },
    { kind: 'range', key: 'walk', label: 'Length of the walk', min: 5000, max: 100000, step: 5000, value: 50000, rebuild: true },
  ],
  chart: { title: 'Share of the walk on the left hill', x: { label: 'steps', log: true }, y: { label: 'share' } },
  *run(ops, cfg) {
    const stride = num(cfg, 'stride');
    const right = num(cfg, 'right');
    const corrected = bool(cfg, 'corrected');
    const steps = num(cfg, 'walk');
    const exact = shareOfHills(LO - 4, 0);
    const wide = (HI - LO) / BINS;
    const curve = Array.from({ length: 301 }, (_, i): [number, number] => { const x = LO + ((HI - LO) * i) / 300; return [x, hills(x)]; });
    // the walk never needs the area; the picture does, to lay the curve over a histogram whose area is one
    const area = (curve.reduce((a, [, y]) => a + y, 0) * (HI - LO)) / 300;
    const density = curve.map(([x, y]): [number, number] => [x, y / area]);
    const bins = new Array<number>(BINS).fill(0);
    let trail: [number, number][] = [];
    let here = -1.5;
    let done = 0;
    let taken = 0;
    let left = 0;
    for (let k = 1; k <= FRAMES; k++) {
      const end = Math.round(steps * (k / FRAMES) ** 2);
      for (; done < end; done++) {
        const by = propose(ops.rnd(), right, stride);
        if (ops.rnd() < ops.evaluate(chanceToGo, here, by, right, corrected)) { here += by; taken++; }
        if (here < 0) left++;
        const bin = Math.floor((here - LO) / wide);
        if (bin >= 0 && bin < BINS) bins[bin]++;
        trail.push([done, here]);
      }
      trail = trail.slice(-TRAIL);
      ops.point('walked', done, left / done);
      ops.point('of the area', done, exact);
      ops.frame([
        { kind: 'hist', title: 'places, and the hills', lo: LO, hi: HI, bins: [...bins], tone: 0.6, density },
        { kind: 'plot', title: 'the last steps', x: [done - TRAIL, done], y: [LO, HI], lines: [{ pts: [...trail], tone: 0.75, weight: 1.5 }] },
      ], [
        { label: 'Steps', value: fmt(done) },
        { label: 'On the left hill (measured)', value: pct(left / done, 2) },
        { label: 'Of the area on the left', value: pct(exact, 2) },
        { label: 'Proposals taken', value: pct(taken / done, 2) },
      ]);
      yield;
    }
    return { steps: done, taken, left, exact, bins };
  },
};
