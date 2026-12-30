// A sample rate halved by a filter that is zero at every second place: a wanted tone and the one that
// folds onto it, sent through together and measured apart by their phases, against the filter's response.
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const FS = 96000;
/** Outputs measured: every tone turns a whole number of times in them. */
const LINES = 960;
const SHOWN = 60;
const VIEWS = 30;
const FLOOR = -140;

/** The modified Bessel function I₀, by its series. */
function bessel(x: number): number {
  let sum = 1;
  for (let k = 1, term = 1; term > 1e-17 * sum; k++) { term *= (x / (2 * k)) ** 2; sum += term; }
  return sum;
}

/** One side of a half-band filter: `count` coefficients at the distances 1, 3, 5 ..., a sinc under a Kaiser window. */
export function design(count: number, stop: number): Float64Array {
  const beta = stop > 50 ? 0.1102 * (stop - 8.7) : 0.5842 * (stop - 21) ** 0.4 + 0.07886 * (stop - 21);
  const side = Float64Array.from({ length: count }, (_, k) => {
    const away = 2 * k + 1;
    return ((k % 2 ? -1 : 1) / (Math.PI * away)) * bessel(beta * Math.sqrt(1 - (away / (2 * count)) ** 2)) / bessel(beta);
  });
  const sum = side.reduce((a, b) => a + b, 0);
  return side.map((c) => c / sum / 4); // a constant passes unchanged
}

/** The gain at f, in cycles a sample of the old rate: real, because the filter is its own mirror image. */
export const gainAt = (side: Float64Array, f: number): number => 0.5 + 2 * side.reduce((s, c, k) => s + c * Math.cos(2 * Math.PI * f * (2 * k + 1)), 0);

/** The rate halved, the pairs added before they are multiplied. */
export function halve(x: Float64Array, side: Float64Array, meter?: Meter): Float64Array {
  const reach = 2 * side.length - 1;
  const at = (n: number): number => (n < 0 ? 0 : x[n]);
  meter?.add(MUL, (side.length + 1) * Math.floor(x.length / 2));
  return Float64Array.from({ length: Math.floor(x.length / 2) }, (_, m) => {
    const mid = 2 * m + 1 - reach;
    return side.reduce((s, c, k) => s + c * (at(mid + 2 * k + 1) + at(mid - 2 * k - 1)), 0.5 * at(mid));
  });
}

const dbOf = (v: number): number => Math.max(20 * Math.log10(Math.max(Math.abs(v), 1e-30)), FLOOR);

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'side', label: 'Coefficients a side', min: 1, max: 24, step: 1, value: 6 },
    { kind: 'range', key: 'stop', label: 'Stopband asked for (dB)', min: 30, max: 100, step: 5, value: 60 },
    { kind: 'range', key: 'tone', label: 'Tone (kHz)', min: 1, max: 23, step: 0.5, value: 10 },
    { kind: 'range', key: 'other', label: 'Strength of the folding tone', min: 0, max: 1, step: 0.1, value: 1 },
  ],
  *run(params, _seed, meter): Generator<View | null> {
    const side = design(Number(params.side), Number(params.stop));
    const f = (Number(params.tone) * 1000) / FS;
    const strength = Number(params.other);
    const count = side.length;
    const reach = 2 * count - 1;
    const start = 2 * count; // outputs until the filter is full
    const turn = 2 * Math.PI;
    const wanted = (n: number): number => Math.sin(turn * f * n);
    // a quarter turn from the wanted one at the even samples, so that the two are told apart on one line
    const folding = (n: number): number => Math.cos(turn * ((0.5 - f) * n));
    const x = Float64Array.from({ length: 2 * (start + LINES) }, (_, n) => wanted(n) + strength * folding(n));
    const y = halve(x, side, meter);
    yield null;
    let s = 0;
    let c = 0;
    for (let m = start; m < start + LINES; m++) { const mid = 2 * m + 1 - reach; s += y[m] * Math.sin(turn * f * mid); c += y[m] * Math.cos(turn * f * mid); }
    const passes = (2 * s) / LINES;
    const folds = strength > 0 ? (2 * c) / LINES / strength : 0;
    const law = gainAt(side, f);
    const lawFolds = gainAt(side, 0.5 - f);
    yield null;
    const whole = new Float64Array(4 * count - 1);
    whole[reach] = 0.5;
    side.forEach((v, k) => { whole[reach - 2 * k - 1] = v; whole[reach + 2 * k + 1] = v; });
    const curve = (of: (g: number) => number): [number, number][] => Array.from({ length: 241 }, (_, i) => [((i / 240) * FS) / 2000, dbOf(of(i / 480))]);
    const old = Array.from({ length: 2 * SHOWN }, (_, i) => ({ x: i / 2, y: x[2 * start + 1 - reach + i], tone: -1, r: 2 }));
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const pts: number[] = [];
      for (let i = 0; i < upto; i++) pts.push(i, y[start + i]);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the samples of both tones, and every second value of the filtered signal', range: [-1, SHOWN, -2.2, 2.2], xLabel: 'time in samples of the new rate', yLabel: 'value', lines: [{ pts, tone: 0.75, weight: 1.5 }], dots: [...old, ...Array.from({ length: upto }, (_, i) => ({ x: i, y: y[start + i], tone: 0.75, r: 2.5 }))] },
          { kind: 'wave', title: 'the filter: a half in the middle, and nothing at every second place', series: [{ name: 'coefficients', y: whole, tone: 0.4, stems: true }] },
        ],
        stats: [
          { label: 'Rates', value: `${fmtHz(FS)} to ${fmtHz(FS / 2)}` },
          { label: 'Tone passes (measured)', value: passes.toFixed(6) },
          { label: 'By the response', value: law.toFixed(6) },
          { label: 'Tone that folds onto it', value: fmtHz(FS * (0.5 - f)) },
          { label: 'Folding tone passes (measured)', value: strength > 0 ? `${dbOf(folds).toFixed(2)} dB` : 'not sent' },
          { label: 'Folding tone by the response', value: `${dbOf(lawFolds).toFixed(2)} dB` },
          { label: 'The two gains together', value: strength > 0 ? (passes + folds).toFixed(6) : 'not sent' },
          { label: 'Multiplications an output', value: String(count + 1) },
          { label: 'Length of the filter', value: String(whole.length) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The gain, and what it leaves to one', x: { label: 'frequency (kHz)' }, y: { label: 'gain (dB)' },
          series: [{ name: 'gain', points: curve((g) => gainAt(side, g)) }, { name: 'one less the gain', points: curve((g) => 1 - gainAt(side, g)) }] },
      };
    }
  },
};
