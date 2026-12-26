// Two tones in noise. The spectrum of the whole signal at once jumps from place to place; the mean over
// segments lies still, and the weak tone stands out of it. How much still jumps is measured on noise alone,
// many times over, and held against Welch's own formula for overlapping segments.
import { mulberry32 } from '../../../src/engines/signal/input';
import { type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { fft, welch, windowOf } from '../../../src/kernels/signal/_fft';

const COUNT = 8192;
const RUNS = 60;
const VIEWS = 30;

/** Power per unit of the rate (a rate of 1), one-sided, and the count of segments behind it. */
export function density(x: ArrayLike<number>, segment: number, hop: number, window: string, meter?: Meter): { values: Float64Array; count: number } {
  const { psd, frames } = welch(x, segment, hop, windowOf(window, segment), meter);
  return { values: psd.map((v, k) => (k === 0 || k === segment / 2 ? v : 2 * v)), count: frames };
}

/** How far a value strays from its mean, as a share of it, by Welch's formula for noise without colour. */
export function strays(segment: number, hop: number, window: string, count: number): number {
  const w = windowOf(window, segment);
  const power = w.reduce((s, v) => s + v * v, 0);
  let sum = 1;
  for (let j = 1; j < count && j * hop < segment; j++) {
    let shared = 0;
    for (let i = j * hop; i < segment; i++) shared += w[i] * w[i - j * hop];
    sum += 2 * (1 - j / count) * (shared / power) ** 2;
  }
  return Math.sqrt(sum / count);
}

const db = (v: number): number => 10 * Math.log10(Math.max(v, 1e-9));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'select', key: 'segment', label: 'Samples in a segment', value: '256', options: ['64', '128', '256', '512', '1024'].map((value) => ({ value, label: value })) },
    { kind: 'select', key: 'overlap', label: 'Overlap', value: '2', options: [{ value: '1', label: 'none' }, { value: '2', label: 'a half' }, { value: '4', label: 'three quarters' }] },
    { kind: 'select', key: 'window', label: 'Window', value: 'hann', options: [{ value: 'hann', label: 'Hann' }, { value: 'rect', label: 'Rectangular' }] },
    { kind: 'range', key: 'weak', label: 'The weak tone (dB against the noise)', min: -30, max: 0, step: 1, value: -15 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const segment = Number(params.segment);
    const hop = segment / Number(params.overlap);
    const window = String(params.window);
    const rnd = mulberry32(seed);
    const noise = (): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const loud = Math.SQRT2;
    const weak = Math.SQRT2 * 10 ** (Number(params.weak) / 20);
    const x = Float64Array.from({ length: COUNT }, (_, n) => noise() + loud * Math.cos(0.6 * Math.PI * n) + weak * Math.cos(0.25 * Math.PI * n));
    const re = Float64Array.from(x);
    const im = new Float64Array(COUNT);
    fft(re, im);
    const single = Array.from({ length: COUNT / 2 }, (_, k): [number, number] => [k / COUNT, db((2 * (re[k] ** 2 + im[k] ** 2)) / COUNT)]);
    const mean = density(x, segment, hop, window, meter);
    yield null;
    // noise alone: how far do the values away from both ends stray from 2, which is what they are on average?
    let square = 0;
    let values = 0;
    let sum = 0;
    for (let r = 0; r < RUNS; r++) {
      const d = density(Float64Array.from({ length: COUNT }, noise), segment, hop, window).values;
      for (let k = 2; k < segment / 2 - 1; k++) { square += (d[k] / 2 - 1) ** 2; sum += d[k] / 2; values++; }
      yield null;
    }
    const measured = Math.sqrt(square / values);
    const law = strays(segment, hop, window, mean.count);
    const smooth = Array.from(mean.values, (v, k): [number, number] => [k / segment, db(v)]);
    const place = segment / 8;
    const floor = (mean.values[place - 5] + mean.values[place - 4] + mean.values[place + 4] + mean.values[place + 5]) / 4;
    const top = Math.max(...single.map(([, y]) => y), ...smooth.map(([, y]) => y)) + 3;
    for (let v = 1; v <= VIEWS; v++) {
      yield {
        panels: [{
          kind: 'xy', title: 'the spectrum of the whole signal at once (faint), and the mean over its segments (strong)', range: [0, 0.5, -25, top], xLabel: 'share of the rate', yLabel: 'dB',
          lines: [{ pts: single.flat(), tone: -1, alpha: 0.45 }, { pts: smooth.slice(0, Math.max(2, Math.ceil((smooth.length * v) / VIEWS))).flat(), tone: 0.75, weight: 2 }],
        }],
        stats: [
          { label: 'Segments averaged', value: `${mean.count}` },
          { label: 'A value strays by (measured)', value: `${(100 * measured).toFixed(2)} %` },
          { label: 'By Welch’s formula', value: `${(100 * law).toFixed(2)} %` },
          { label: 'Mean density of the noise', value: (2 * sum / values).toFixed(3) },
          { label: 'The weak tone stands out by', value: `${(db(mean.values[place]) - db(floor)).toFixed(1)} dB` },
          { label: 'Places apart', value: `${(1 / segment).toFixed(5)} of the rate` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'How far a value strays, by the overlap', x: { label: 'samples in a segment' }, y: { label: '% of its mean' },
          series: [1, 2, 4].map((o) => ({ name: ['no overlap', 'a half', '', 'three quarters'][o - 1], points: [64, 128, 256, 512, 1024].map((s): [number, number] => [s, 100 * strays(s, s / o, window, Math.floor((COUNT - s) / (s / o)) + 1)]) })) },
      };
    }
  },
};
