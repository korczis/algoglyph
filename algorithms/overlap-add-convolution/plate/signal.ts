// A dry sound through the echoes of a room, once by the definition and once in blocks through the FFT. Both
// count their products, and the values are held against each other.
import { mulberry32 } from '../../../src/engines/signal/input';
import { chartPoints, fmtInt, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { fft, nextPow2 } from '../../../src/kernels/signal/_fft';

const COUNT = 8192;
/** Counted apart from the products of the blocks. */
const PLAIN = 'Products by the definition';

/** The convolution in blocks as long as a transform of `size` has room for. */
export function overlapAdd(x: ArrayLike<number>, taps: ArrayLike<number>, size: number, meter?: Meter): Float64Array {
  const hop = size - taps.length + 1;
  const hr = new Float64Array(size);
  const hi = new Float64Array(size);
  for (let i = 0; i < taps.length; i++) hr[i] = taps[i];
  fft(hr, hi, meter);
  const y = new Float64Array(x.length + taps.length - 1);
  for (let from = 0; from < x.length; from += hop) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < hop && from + i < x.length; i++) re[i] = x[from + i];
    fft(re, im, meter);
    for (let k = 0; k < size; k++) {
      const a = re[k] * hr[k] - im[k] * hi[k];
      im[k] = re[k] * hi[k] + im[k] * hr[k];
      re[k] = a;
    }
    meter?.add(MUL, 4 * size);
    fft(re, im, meter, true);
    for (let i = 0; i < size && from + i < y.length; i++) y[from + i] += re[i];
  }
  return y;
}

/** The convolution by its definition. */
export function plainly(x: ArrayLike<number>, taps: ArrayLike<number>, meter?: Meter): Float64Array {
  const y = new Float64Array(x.length + taps.length - 1);
  for (let n = 0; n < x.length; n++) for (let i = 0; i < taps.length; i++) y[n + i] += taps[i] * x[n];
  meter?.add(PLAIN, x.length * taps.length);
  return y;
}

/** The products a sample of a long signal costs in blocks: two transforms and the product between them. */
export const costOf = (size: number, taps: number): number => (4 * size * Math.log2(size) + 6 * size) / (size - taps + 1);

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'taps', label: 'Length of the echo (taps)', min: 8, max: 1024, step: 8, value: 256 },
    { kind: 'select', key: 'times', label: 'Transform, over the taps', value: '4', options: ['2', '4', '8', '16'].map((value) => ({ value, label: `at least ${value} times as long` })) },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const taps = Number(params.taps);
    const size = nextPow2(taps * Number(params.times));
    const hop = size - taps + 1;
    const rnd = mulberry32(seed);
    // the direct sound and then echoes that die away to a thousandth
    const room = Float64Array.from({ length: taps }, (_, i) => (i ? 0.35 * (2 * rnd() - 1) * 10 ** ((-3 * i) / taps) : 1));
    const x = Float64Array.from({ length: COUNT }, (_, n) => Math.exp(-((n % 1700) / 160)) * Math.sin(2 * Math.PI * (0.01 + 0.004 * Math.floor(n / 1700)) * n));
    yield null;
    const y = overlapAdd(x, room, size, meter);
    yield null;
    const right = plainly(x, room, meter);
    yield null;
    const off = y.reduce((m, v, n) => Math.max(m, Math.abs(v - right[n])), 0);
    const count = Math.ceil(COUNT / hop);
    const each = meter.get(MUL) / COUNT;
    const law = (costOf(size, taps) * hop * count + 2 * size * Math.log2(size)) / COUNT;
    const lane = (v: Float64Array, upto: number): number[] => chartPoints(v, (n) => n, 1600, 0, Math.max(2, upto)).flat();
    for (let b = 1; b <= count; b++) {
      // many short blocks are shown a few at a time
      if (count > 60 && b % Math.ceil(count / 60) && b < count) continue;
      const end = Math.min(b * hop, COUNT);
      const lines = Array.from({ length: b }, (_, k) => k * hop).slice(-60).map((from) => ({ pts: [from, -1.9, from, 1.9], tone: -1, alpha: 0.25 }));
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the dry sound, cut into blocks', range: [0, COUNT, -1.9, 1.9], xLabel: 'sample', yLabel: '', lines: [...lines, { pts: lane(x, end), tone: 0.4 }] },
          { kind: 'xy', title: 'the blocks convolved and added, with the last tail', range: [0, COUNT, -1.9, 1.9], xLabel: 'sample', yLabel: '', lines: [...lines, { pts: lane(y, Math.min(end, COUNT)), tone: 0.75 }] },
        ],
        stats: [
          { label: 'Blocks', value: `${fmtInt(count)} of ${fmtInt(hop)} samples` },
          { label: 'Products a sample in blocks (counted)', value: each.toFixed(2) },
          { label: 'By the formula', value: law.toFixed(2) },
          { label: 'Products a sample by the definition', value: fmtInt(taps) },
          { label: 'Fewer by', value: `${(taps / each).toFixed(2)} times` },
          { label: 'Largest difference of a value', value: off.toExponential(1) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Products a sample', x: { label: 'taps' }, y: { label: 'products' },
          series: [
            { name: 'by the definition', points: [8, 16, 32, 64, 128, 256, 512, 1024].map((t): [number, number] => [t, t]) },
            { name: 'in blocks, the best transform', points: [8, 16, 32, 64, 128, 256, 512, 1024].map((t): [number, number] => [t, Math.min(...[2, 4, 8, 16, 32].map((k) => costOf(k * t, t)))]) },
          ] },
      };
    }
  },
};
