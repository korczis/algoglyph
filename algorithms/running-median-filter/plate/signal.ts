// A signal with steps, some of its samples struck by clicks, through a running median and through a mean of
// the same width: what is left of the clicks is counted and held against the chance that they win a window.
import { fmtInt, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32 } from '../../../src/engines/signal/input';

const COUNT = 120000;
const SHOWN = 400;
const VIEWS = 30;
const CLICK = 6;
/** What the filter spends: values shifted in the sorted window. */
export const SHIFTS = 'Values shifted';
/** A value enters the window at every sample, even when the window is that sample alone. */
export const PLACED = 'Values put in place';

/** The place of v in the sorted window: the first value not below it. */
export function place(w: Float64Array, size: number, v: number): number {
  let low = 0;
  let high = size;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (w[mid] < v) low = mid + 1; else high = mid;
  }
  return low;
}

/** The running median of 2 h + 1 samples, the ends repeated, with the window kept sorted. */
export function median(x: Float64Array, h: number, meter?: Meter): Float64Array {
  const size = 2 * h + 1;
  const w = new Float64Array(size).fill(x[0]);
  const y = new Float64Array(x.length);
  let moved = 0;
  const swap = (left: number, came: number): void => {
    const from = place(w, size, left);
    w.copyWithin(from, from + 1, size);
    const to = place(w, size - 1, came);
    w.copyWithin(to + 1, to, size - 1);
    w[to] = came;
    moved += Math.abs(from - to);
  };
  for (let i = 0; i < h; i++) swap(x[0], x[Math.min(i, x.length - 1)]);
  moved = 0;
  for (let n = 0; n < x.length; n++) {
    swap(x[Math.max(0, n - h - 1)], x[Math.min(x.length - 1, n + h)]);
    y[n] = w[h];
  }
  meter?.add(SHIFTS, moved);
  meter?.add(PLACED, x.length);
  return y;
}

/** The running mean of as many. */
export function mean(x: Float64Array, h: number): Float64Array {
  const at = (n: number): number => x[Math.min(x.length - 1, Math.max(0, n))];
  let sum = 0;
  for (let i = -h - 1; i < h; i++) sum += at(i);
  return x.map((_, n) => { sum += at(n + h) - at(n - h - 1); return sum / (2 * h + 1); });
}

/** The chance that more than half of 2 h + 1 samples are clicks, each with the chance p. */
export function outvoted(p: number, h: number): number {
  const n = 2 * h + 1;
  let sum = 0;
  let ways = 1;
  for (let k = 0; k <= n; k++) {
    if (k > h) sum += ways * p ** k * (1 - p) ** (n - k);
    ways = (ways * (n - k)) / (k + 1);
  }
  return sum;
}

/** The clean signal: a level that jumps every 100 samples, on a slow wave. */
const clean = (n: number): number => (Math.floor(n / 100) % 2 ? 1 : -1) + 0.3 * Math.sin((2 * Math.PI * n) / 160);

const percent = (v: number): string => `${(100 * v).toFixed(3)} %`;

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'half', label: 'Half the window', min: 0, max: 12, step: 1, value: 3 },
    { kind: 'range', key: 'clicks', label: 'Samples struck (%)', min: 0, max: 40, step: 1, value: 10 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const h = Number(params.half);
    const p = Number(params.clicks) / 100;
    const rnd = mulberry32(seed);
    const pure = Float64Array.from({ length: COUNT }, (_, n) => clean(n));
    const x = pure.map((v) => (rnd() < p ? v + CLICK : v));
    yield null;
    const y = median(x, h, meter);
    yield null;
    const m = mean(x, h);
    // a click stands so high above the signal that a value above 3 can only be one
    const left = y.reduce((s, v) => s + (v > 3 ? 1 : 0), 0) / COUNT;
    const struck = x.reduce((s, v) => s + (v > 3 ? 1 : 0), 0) / COUNT;
    const off = (v: Float64Array): number => Math.sqrt(v.reduce((s, u, n) => s + (u - pure[n]) ** 2, 0) / COUNT);
    const errors = { median: off(y), mean: off(m), none: off(x) };
    const line = (v: Float64Array, to: number): number[] => Array.from(v.subarray(0, to)).flatMap((u, n) => [n, u]);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the signal as it came, with its clicks', range: [0, SHOWN, -2.5, 8.5], xLabel: 'sample', yLabel: '', lines: [{ pts: line(x, SHOWN), tone: -1 }] },
          { kind: 'xy', title: 'after the median (strong), and after a mean of the same width', range: [0, SHOWN, -2.5, 8.5], xLabel: 'sample', yLabel: '', lines: [{ pts: line(m, upto), tone: 0.4, alpha: 0.7 }, { pts: line(y, upto), tone: 0.75, weight: 1.5 }] },
        ],
        stats: [
          { label: 'Window', value: `${fmtInt(2 * h + 1)} samples` },
          { label: 'Samples struck', value: percent(struck) },
          { label: 'Clicks left (measured)', value: percent(left) },
          { label: 'By the binomial law', value: percent(outvoted(p, h)) },
          { label: 'Error of the median', value: errors.median.toFixed(4) },
          { label: 'Error of the mean', value: errors.mean.toFixed(4) },
          { label: 'Error without a filter', value: errors.none.toFixed(4) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Clicks that survive the median', x: { label: 'samples struck (%)' }, y: { label: 'clicks left (%)' },
          series: [0, 1, 3, 12].map((k) => ({ name: `${2 * k + 1} samples`, points: Array.from({ length: 41 }, (_, i): [number, number] => [i, 100 * outvoted(i / 100, k)]) })) },
      };
    }
  },
};
