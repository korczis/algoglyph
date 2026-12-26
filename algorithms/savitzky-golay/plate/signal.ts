// A spectrum of three peaks under noise, smoothed by a polynomial through the neighbours and by a running
// mean of the same width: how high the narrowest peak still stands, and how much of the noise is left,
// measured on a long stretch of it and held against the sum of the squared weights.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32, noise } from '../../../src/engines/signal/input';

const COUNT = 300;
const LONG = 60000;
const VIEWS = 30;
/** The peaks: where, how high, how wide. */
const PEAKS = [[60, 1, 14], [150, 1, 7], [230, 1, 3.5]];

/** The weights for every place in the window, from polynomials at right angles to each other over it. */
export function design(half: number, degree: number): Float64Array[] {
  const width = 2 * half + 1;
  const rows = Array.from({ length: width }, () => new Float64Array(width));
  let now = new Float64Array(width).fill(1);
  let before = new Float64Array(width);
  let sizeBefore = Infinity;
  for (let k = 0; k <= degree; k++) {
    const size = now.reduce((s, v) => s + v * v, 0);
    rows.forEach((row, t) => { for (let i = 0; i < width; i++) row[i] += (now[t] * now[i]) / size; });
    const [p, q] = [now, before];
    now = p.map((v, i) => (i - half) * v - (size / sizeBefore) * q[i]);
    before = p;
    sizeBefore = size;
  }
  return rows;
}

/** The filter; near an end the last whole window serves. */
export function smooth(x: Float64Array, half: number, degree: number, meter?: Meter): Float64Array {
  const rows = design(half, degree);
  const width = 2 * half + 1;
  meter?.add(MUL, width * x.length);
  return x.map((_, n) => {
    const start = Math.min(Math.max(n - half, 0), x.length - width);
    let sum = 0;
    for (let i = 0; i < width; i++) sum += rows[n - start][i] * x[start + i];
    return sum;
  });
}

const clean = (n: number): number => PEAKS.reduce((s, [at, high, wide]) => s + high * Math.exp(-(((n - at) / wide) ** 2)), 0);
const percent = (v: number): string => `${(100 * v).toFixed(2)} %`;

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'half', label: 'Samples to either side', min: 3, max: 20, step: 1, value: 8 },
    { kind: 'range', key: 'degree', label: 'Degree of the polynomial', min: 0, max: 6, step: 1, value: 4 },
    { kind: 'range', key: 'noise', label: 'Noise', min: 0, max: 0.3, step: 0.02, value: 0.1 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const half = Number(params.half);
    const degree = Number(params.degree);
    const rnd = mulberry32(seed);
    const pure = Float64Array.from({ length: COUNT }, (_, n) => clean(n));
    const hiss = noise(LONG, rnd);
    const x = pure.map((v, n) => v + Number(params.noise) * hiss[n]);
    const y = smooth(x, half, degree, meter);
    const m = smooth(x, half, 0);
    yield null;
    const inner = smooth(hiss, half, degree).subarray(half, LONG - half);
    const power = (v: Float64Array): number => v.reduce((s, u) => s + u * u, 0) / v.length;
    const left = power(inner) / power(hiss.subarray(half, LONG - half));
    const middle = design(half, degree)[half];
    const law = middle.reduce((s, v) => s + v * v, 0);
    const narrow = PEAKS[2][0];
    const line = (v: Float64Array, to: number): number[] => Array.from(v.subarray(0, to)).flatMap((u, n) => [n, u]);
    const dots = Array.from(x, (v, n) => ({ x: n, y: v, tone: -1, r: 1.5 }));
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((COUNT * v) / VIEWS);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'three peaks under noise, smoothed by the polynomial (strong) and by a mean of the same width', range: [0, COUNT, -0.4, 1.5], xLabel: 'sample', yLabel: '', dots, lines: [{ pts: line(m, upto), tone: 0.4, alpha: 0.7 }, { pts: line(y, upto), tone: 0.75, weight: 1.5 }] },
          { kind: 'xy', title: 'the weights of the window', range: [-half - 1, half + 1, Math.min(-0.05, Math.min(...middle) * 1.2), Math.max(...middle) * 1.2], xLabel: 'samples from the middle', yLabel: '', lines: [{ pts: [-half - 1, 0, half + 1, 0], tone: -1, alpha: 0.4 }], dots: Array.from(middle, (w, i) => ({ x: i - half, y: w, tone: 0.75, r: 3 })) },
        ],
        stats: [
          { label: 'Window', value: `${2 * half + 1} samples` },
          { label: 'Noise power left (measured)', value: percent(left) },
          { label: 'By the squared weights', value: percent(law) },
          { label: 'Narrowest peak, without noise', value: smooth(pure, half, degree)[narrow].toFixed(3) },
          { label: 'The same after a mean', value: smooth(pure, half, 0)[narrow].toFixed(3) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'What a wider window costs the narrowest peak', x: { label: 'samples to either side' }, y: { label: 'height of the peak' },
          series: [0, 2, 4, 6].map((d) => ({ name: d ? `degree ${d}` : 'mean', points: Array.from({ length: 18 }, (_, i): [number, number] => [i + 3, smooth(pure, i + 3, d)[narrow]]) })) },
      };
    }
  },
};
