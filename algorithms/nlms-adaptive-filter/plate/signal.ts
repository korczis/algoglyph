// One recording played at different volumes, and two filters that learn the path in it: the plain LMS rule with a
// fixed step and the normalised one. The input is plus or minus the same height at random, so at a volume of 0 dB
// a full filter holds a power of just the number of its weights, and both rules are the same. For such an input the
// mean square of the distance over many runs has a closed form: how fast it falls and where it rests.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32, noise } from '../../../src/engines/signal/input';

const COUNT = 6000;
const SHOWN = 600;
const VIEWS = 30;
const LOWEST = -20;
const HIGHEST = 20;
const APART = 2;
/** The path to be found: an echo that dies away. */
const PATH = [0.2, 1, -0.6, 0.5, -0.35, 0.2, -0.1, 0.05];
const TAPS = PATH.length;

export interface Followed { error: Float64Array; weights: Float64Array; apart: Float64Array }

/**
 * The filter over a whole signal. `step` says what the error is multiplied with, from the power held: a constant
 * for the plain rule, the rate over the power for the normalised one. `apart` is the squared distance from `goal`
 * after every sample; a filter that has run away stops, and its distance is then endless.
 */
export function follow(x: ArrayLike<number>, wanted: ArrayLike<number>, taps: number, step: (power: number) => number, goal: ArrayLike<number>, meter?: Meter): Followed {
  const weights = new Float64Array(taps);
  const error = new Float64Array(x.length);
  const apart = new Float64Array(x.length).fill(Infinity);
  for (let n = 0; n < x.length; n++) {
    let guess = 0;
    let power = 0;
    for (let i = 0; i < taps && i <= n; i++) { guess += weights[i] * x[n - i]; power += x[n - i] * x[n - i]; }
    error[n] = wanted[n] - guess;
    const by = step(power) * error[n];
    let far = 0;
    for (let i = 0; i < Math.max(taps, goal.length); i++) {
      if (i < taps && i <= n) weights[i] += by * x[n - i];
      far += ((goal[i] ?? 0) - (weights[i] ?? 0)) ** 2;
    }
    meter?.add(MUL, 3 * taps);
    if (far > 1e12) break;
    apart[n] = far;
  }
  return { error, weights, apart };
}

/** The normalised step: the rate over the power held. */
export const normalised = (rate: number, small = 0) => (power: number): number => (power > 1e-12 ? rate / (small + power) : 0);

/** The squared distance left after one sample, as a part of the one before, on average over all directions. */
export const shrinks = (rate: number, taps: number): number => 1 - (rate * (2 - rate)) / taps;

/** The squared distance the weights rest at: `noise` is the noise power for each unit of the input's. */
export const restsAt = (rate: number, ratio: number): number => (rate * ratio) / (2 - rate);

const db = (v: number): number => 10 * Math.log10(Math.max(v, 1e-12));
const times = (v: number): number => 10 ** (v / 20);
const near = (apart: Float64Array): number => apart.findIndex((v) => v < 0.01 * PATH.reduce((s, h) => s + h * h, 0)) + 1;
const said = (n: number): string => (n ? `${n} samples` : 'never');

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'volume', label: 'Volume of the recording, dB', min: LOWEST, max: HIGHEST, step: 1, value: -10 },
    { kind: 'range', key: 'rate', label: 'Rate', min: 0.1, max: 1, step: 0.05, value: 0.5 },
    { kind: 'range', key: 'noise', label: 'Noise in the recording', min: 0, max: 0.1, step: 0.01, value: 0.03 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const volume = Number(params.volume);
    const rate = Number(params.rate);
    const level = Number(params.noise);
    const rnd = mulberry32(seed);
    const x = Float64Array.from({ length: COUNT }, () => (rnd() < 0.5 ? -1 : 1));
    const hiss = noise(COUNT, rnd, level);
    const wanted = x.map((_, n) => PATH.reduce((s, h, i) => s + h * (n >= i ? x[n - i] : 0), 0) + hiss[n]);
    const at = (v: number): [Float64Array, Float64Array] => [x.map((s) => times(v) * s), wanted.map((s) => times(v) * s)];
    const plain = (): number => rate / TAPS;
    const [here, asked] = at(volume);
    const even = follow(here, asked, TAPS, normalised(rate), PATH, meter);
    const fixed = follow(here, asked, TAPS, plain, PATH, meter);
    yield null;
    const learnt: [number, number, number][] = [];
    for (let v = LOWEST; v <= HIGHEST; v += APART) {
      const [a, b] = at(v);
      learnt.push([v, near(follow(a, b, TAPS, normalised(rate), PATH, meter).apart), near(follow(a, b, TAPS, plain, PATH, meter).apart)]);
      yield null;
    }
    const from = COUNT / 2;
    const rest = even.apart.subarray(from).reduce((s, v) => s + v, 0) / (COUNT - from);
    const law = restsAt(rate, hiss.reduce((s, v) => s + v * v, 0) / COUNT);
    const curve = (apart: Float64Array, upto: number): number[] => {
      const pts: number[] = [];
      for (let n = 0; n < upto; n += 2) if (apart[n] < 1e3) pts.push(n + 1, Math.max(-60, db(apart[n])));
      return pts;
    };
    const line = (k: 1 | 2): number[] => learnt.filter((p) => p[k] > 0).flatMap((p) => [p[0], Math.log10(p[k])]);
    const now = (n: number, tone: number): { x: number; y: number; tone: number; r: number }[] => (n ? [{ x: volume, y: Math.log10(n), tone, r: 5 }] : []);
    const [evenAfter, fixedAfter] = [near(even.apart), near(fixed.apart)];
    const awake = fixed.apart.at(-1)! < Infinity;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'distance to the path: normalised strong, plain thin', range: [0, SHOWN, -60, 30], xLabel: 'sample', yLabel: 'dB', lines: [...(law > 0 ? [{ pts: [0, db(law), SHOWN, db(law)], tone: -1, alpha: 128 }] : []), { pts: curve(fixed.apart, upto), tone: 0.3, weight: 1.2 }, { pts: curve(even.apart, upto), tone: 0.75, weight: 2.2 }] },
          { kind: 'xy', title: 'samples to learn it by volume, powers of ten', range: [LOWEST - 1, HIGHEST + 1, 1, 4], xLabel: 'volume, dB', yLabel: '', lines: [{ pts: [volume, 1, volume, 4], tone: -1, alpha: 102 }, { pts: line(2), tone: 0.3, weight: 1.2 }, { pts: line(1), tone: 0.75, weight: 2.2 }], dots: [...now(fixedAfter, 0.3), ...now(evenAfter, 0.75)] },
        ],
        stats: [
          { label: 'Normalised, within a tenth after', value: said(evenAfter) },
          { label: 'Plain rule, within a tenth after', value: awake ? said(fixedAfter) : 'runs away' },
          { label: 'Mean of many runs, normalised', value: `${Math.round(Math.log(0.01) / Math.log(shrinks(rate, TAPS)))} samples` },
          { label: 'Rests at a distance of (measured)', value: rest > 1e-12 ? `${db(rest).toFixed(2)} dB` : 'nothing' },
          { label: 'Rests at a distance of (expected)', value: law > 0 ? `${db(law).toFixed(2)} dB` : 'nothing' },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Samples to learn the path, by volume', x: { label: 'volume, dB' }, y: { label: 'samples' },
          series: [{ name: 'normalised', points: learnt.filter((p) => p[1]).map((p): [number, number] => [p[0], p[1]]) }, { name: 'plain', points: learnt.filter((p) => p[2]).map((p): [number, number] => [p[0], p[2]]) }] },
      };
    }
  },
};
