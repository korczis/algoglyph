// A humming tone that wanders, buried in white noise, and the filter that brings it back best. Its weights are
// computed from one recording, by Levinson's recursion, and then judged on a second one that it has not seen.
// Both spectra are known here, so the best response and the least error of any linear filter, even one that
// could see the whole future, are known too and drawn beside it.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32, noise } from '../../../src/engines/signal/input';

const COUNT = 16000;
const SHOWN = 160;
const BINS = 200;
/** How long the hum rings: each round of its loop keeps so much. */
const KEEPS = 0.9;

export interface Best { weights: Float64Array; left: number }

/**
 * The best weights for one tap, two taps and so on, from what the samples have in common with themselves (`own`)
 * and with the wanted signal (`cross`) so many places earlier. `left` is the part of `energy` that remains.
 */
export function* bestWeights(own: ArrayLike<number>, cross: ArrayLike<number>, energy: number, meter?: Meter): Generator<Best> {
  let foretold = Float64Array.of(1);
  let power = own[0];
  let left = energy;
  let weights = new Float64Array(0);
  for (let m = 0; m < cross.length; m++) {
    if (m > 0) {
      const turn = foretold.reduce((s, v, j) => s + v * own[m - j], 0) / power;
      const old = foretold;
      foretold = Float64Array.from({ length: m + 1 }, (_, j) => (old[j] ?? 0) - (j ? turn * old[m - j] : 0));
      power *= 1 - turn * turn;
    }
    const gap = cross[m] - weights.reduce((s, w, j) => s + w * own[m - j], 0);
    const gain = gap / power;
    const before = weights;
    weights = Float64Array.from({ length: m + 1 }, (_, j) => (before[j] ?? 0) + gain * foretold[m - j]);
    left -= gain * gap;
    meter?.add(MUL, 4 * m + 4);
    yield { weights, left };
  }
}

/** How much `signal` has in common with `x` so many places earlier, for the first `lags` places, for each sample. */
export function common(x: ArrayLike<number>, signal: ArrayLike<number>, lags: number, meter?: Meter): Float64Array {
  meter?.add(MUL, lags * x.length);
  return Float64Array.from({ length: lags }, (_, k) => { let s = 0; for (let n = k; n < x.length; n++) s += signal[n] * x[n - k]; return s / x.length; });
}

/** The strength of a filter's response at a frequency in cycles a sample. */
export function response(weights: ArrayLike<number>, at: number): number {
  let [re, im] = [0, 0];
  for (let i = 0; i < weights.length; i++) { re += weights[i] * Math.cos(2 * Math.PI * at * i); im -= weights[i] * Math.sin(2 * Math.PI * at * i); }
  return Math.hypot(re, im);
}

/** The spectrum of a hum of power 1 around `tone`: white noise sent round a loop with two memories. */
export function humSpectrum(tone: number): (at: number) => number {
  const [a, b] = [2 * KEEPS * Math.cos(2 * Math.PI * tone), -KEEPS * KEEPS];
  // the power of such a loop, fed with a power of 1
  const power = (1 - b) / ((1 + b) * ((1 - b) ** 2 - a * a));
  return (at) => {
    const w = 2 * Math.PI * at;
    return 1 / (power * ((1 - a * Math.cos(w) - b * Math.cos(2 * w)) ** 2 + (a * Math.sin(w) + b * Math.sin(2 * w)) ** 2));
  };
}

const db = (v: number): number => 10 * Math.log10(Math.max(v, 1e-12));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'taps', label: 'Weights', min: 1, max: 32, step: 1, value: 24 },
    { kind: 'range', key: 'wait', label: 'Samples the answer may wait', min: 0, max: 16, step: 1, value: 8 },
    { kind: 'range', key: 'noise', label: 'Noise beside the hum', min: 0.2, max: 2, step: 0.1, value: 1 },
    { kind: 'range', key: 'tone', label: 'Pitch, cycles a sample', min: 0.03, max: 0.4, step: 0.01, value: 0.06 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const taps = Number(params.taps);
    const wait = Number(params.wait);
    const level = Number(params.noise);
    const tone = Number(params.tone);
    const rnd = mulberry32(seed);
    const hum = humSpectrum(tone);
    const [a, b] = [2 * KEEPS * Math.cos(2 * Math.PI * tone), -KEEPS * KEEPS];
    const feed = Math.sqrt(hum(0)) * (1 - a - b);
    const recording = (): { clean: Float64Array; heard: Float64Array } => {
      const driven = noise(COUNT + 200, rnd);
      for (let n = 0; n < driven.length; n++) driven[n] = feed * driven[n] + a * (driven[n - 1] ?? 0) + b * (driven[n - 2] ?? 0);
      const clean = driven.slice(200);
      const hiss = noise(COUNT, rnd, level);
      return { clean, heard: clean.map((v, n) => v + hiss[n]) };
    };
    const late = (clean: Float64Array): Float64Array => clean.map((_, n) => clean[n - wait] ?? 0);
    const learn = recording();
    const wanted = late(learn.clean);
    yield null;
    const own = common(learn.heard, learn.heard, taps, meter);
    yield null;
    const cross = common(learn.heard, wanted, taps, meter);
    const steps = [...bestWeights(own, cross, wanted.reduce((s, v) => s + v * v, 0) / COUNT, meter)];
    yield null;
    const fresh = recording();
    const target = late(fresh.clean);
    const through = (weights: Float64Array, from: number, to: number): Float64Array => Float64Array.from({ length: to - from }, (_, n) => weights.reduce((s, w, i) => s + w * (fresh.heard[from + n - i] ?? 0), 0));
    const answer = through(steps[taps - 1].weights, 0, COUNT);
    meter.add(MUL, taps * COUNT);
    yield null;
    const missed = answer.reduce((s, v, n) => s + (v - target[n]) ** 2, 0) / COUNT;
    const bins = Array.from({ length: BINS }, (_, k) => (k + 0.5) / (2 * BINS));
    const least = bins.reduce((s, at) => s + (hum(at) * level * level) / (hum(at) + level * level), 0) / BINS;
    const ideal = bins.flatMap((at) => [at, hum(at) / (hum(at) + level * level)]);
    const [from, to] = [1000, 1000 + SHOWN];
    const heard = fresh.heard.slice(from - wait, to - wait);
    for (let m = 1; m <= taps; m++) {
      const { weights } = steps[m - 1];
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'wave', title: 'heard faint, hum grey, filtered strong', range: [-3.5, 3.5], series: [{ name: 'heard', y: heard, tone: 0.3, alpha: 90 }, { name: 'hum', y: target.slice(from, to), tone: -1, alpha: 130 }, { name: 'filtered', y: through(weights, from, to), tone: 0.75 }] },
          { kind: 'xy', title: 'what passes, and the best response', range: [0, 0.5, 0, 1.15], xLabel: 'cycles a sample', yLabel: '', lines: [{ pts: ideal, tone: -1, alpha: 128, weight: 1.5 }, { pts: bins.flatMap((at) => [at, Math.min(1.15, response(weights, at))]), tone: 0.75, weight: 2 }] },
        ],
        stats: [
          { label: 'Error on a new recording', value: `${db(missed).toFixed(2)} dB` },
          { label: 'Error where it was computed', value: `${db(steps[taps - 1].left).toFixed(2)} dB` },
          { label: 'Least for any linear filter', value: `${db(least).toFixed(2)} dB` },
          { label: 'Error without a filter', value: `${db(level * level).toFixed(2)} dB` },
          { label: 'Shown now', value: `${m} of ${taps} weights` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'What one weight more is worth', x: { label: 'weights' }, y: { label: 'error, dB' },
          series: [{ name: 'computed', points: steps.map((s, k): [number, number] => [k + 1, db(s.left)]) }, { name: 'least', points: [[1, db(least)], [Math.max(2, taps), db(least)]] }] },
      };
    }
  },
};
