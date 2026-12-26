// An unknown path of eight weights with noise at its end, and a filter that learns it from what goes in and
// what comes out. The error power it settles at is held against the sum of the noise and what the steps
// themselves stir up; the input is plus or minus one at random, for which that sum has a closed form.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32, noise } from '../../../src/engines/signal/input';

const COUNT = 40000;
const SHOWN = 1500;
const VIEWS = 32;
const SMOOTH = 40;
/** The path to be found: an echo that dies away. */
const PATH = [0.2, 1, -0.6, 0.5, -0.35, 0.2, -0.1, 0.05];

export interface Learnt { error: Float64Array; weights: Float64Array; apart: Float64Array }

/** The filter over the whole signal; `apart` is the squared distance from `goal` after every sample. */
export function adapt(x: ArrayLike<number>, wanted: ArrayLike<number>, taps: number, rate: number, goal: ArrayLike<number>, meter?: Meter): Learnt {
  const weights = new Float64Array(taps);
  const error = new Float64Array(x.length);
  const apart = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let guess = 0;
    for (let i = 0; i < taps && i <= n; i++) guess += weights[i] * x[n - i];
    error[n] = wanted[n] - guess;
    for (let i = 0; i < taps && i <= n; i++) weights[i] += rate * error[n] * x[n - i];
    let far = 0;
    for (let i = 0; i < Math.max(taps, goal.length); i++) far += ((goal[i] ?? 0) - (weights[i] ?? 0)) ** 2;
    apart[n] = far;
  }
  meter?.add(MUL, 2 * taps * x.length);
  return { error, weights, apart };
}

/** The error power it settles at, for an input of plus or minus one: the noise, and what the steps stir up. */
export const settled = (hiss: number, taps: number, rate: number): number => hiss + (hiss * rate * taps) / (2 - rate * taps);

const db = (v: number): number => 10 * Math.log10(Math.max(v, 1e-12));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'rate', label: 'Rate', min: 0.002, max: 0.12, step: 0.002, value: 0.02 },
    { kind: 'range', key: 'taps', label: 'Weights of the filter', min: 8, max: 16, step: 1, value: 8 },
    { kind: 'range', key: 'noise', label: 'Noise at the end of the path', min: 0.01, max: 0.5, step: 0.01, value: 0.1 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const rate = Number(params.rate);
    const taps = Number(params.taps);
    const level = Number(params.noise);
    const rnd = mulberry32(seed);
    const x = Float64Array.from({ length: COUNT }, () => (rnd() < 0.5 ? -1 : 1));
    const hiss = noise(COUNT, rnd);
    const strength = hiss.reduce((s, v) => s + v * v, 0) / COUNT;
    const wanted = x.map((_, n) => PATH.reduce((s, h, i) => s + h * (n >= i ? x[n - i] : 0), 0) + level * hiss[n]);
    const { error, weights, apart } = adapt(x, wanted, taps, rate, PATH, meter);
    yield null;
    const from = COUNT / 2;
    const power = error.subarray(from).reduce((s, v) => s + v * v, 0) / (COUNT - from);
    const law = settled(level * level * strength, taps, rate);
    const lost = apart.findIndex((v) => v < 0.01 * apart[0]);
    const curve = (upto: number): number[] => {
      const pts: number[] = [];
      for (let n = SMOOTH; n <= upto; n += 5) pts.push(n, db(error.subarray(n - SMOOTH, n).reduce((s, v) => s + v * v, 0) / SMOOTH));
      return pts;
    };
    const low = Math.floor(db(law) / 10) * 10 - 5;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const now = v === VIEWS ? weights : adapt(x.subarray(0, upto), wanted, taps, rate, PATH).weights;
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the error power as it learns, and the level it should settle at', range: [0, SHOWN, low, 10], xLabel: 'sample', yLabel: 'dB', lines: [{ pts: [0, db(law), SHOWN, db(law)], tone: -1, alpha: 0.5 }, { pts: curve(upto), tone: 0.75, weight: 1.5 }] },
          { kind: 'xy', title: 'the weights (strong) on the path to be found', range: [-0.7, taps - 0.3, -0.9, 1.3], xLabel: 'samples ago', yLabel: '', lines: [{ pts: [-0.7, 0, taps - 0.3, 0], tone: -1, alpha: 0.4 }], dots: [...Array.from({ length: taps }, (_, i) => ({ x: i, y: PATH[i] ?? 0, tone: 0.3, r: 6 })), ...Array.from(now, (w, i) => ({ x: i, y: w, tone: 0.75, r: 3 }))] },
        ],
        stats: [
          { label: 'Error power, settled (measured)', value: `${db(power).toFixed(2)} dB` },
          { label: 'Noise and what the steps stir up', value: `${db(law).toFixed(2)} dB` },
          { label: 'The noise alone', value: `${db(level * level * strength).toFixed(2)} dB` },
          { label: 'Within a tenth of the way after', value: lost < 0 ? 'never' : `${lost + 1} samples` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'What a faster rate costs', x: { label: 'rate' }, y: { label: 'settled error, dB' },
          series: [{ name: `${taps} weights`, points: Array.from({ length: 40 }, (_, i): [number, number] => [(i + 1) * 0.003, db(settled(level * level * strength, taps, (i + 1) * 0.003))]) }] },
      };
    }
  },
};
