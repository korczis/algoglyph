// A sound of soft and loud stretches through a compressor: the levels before and after, and the reduction in
// force. The settled loud level is held against the curve, and the time the reduction takes to go 63 % of
// the way against the attack time that was set.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32 } from '../../../src/engines/signal/input';

const RATE = 8000;
const COUNT = 8000;
const LOUD_AT = 1600;
const LOUD_END = 4800;
const SOFT = -30;
const VIEWS = 32;
const HOP = 20;

const db = (v: number): number => (v < 1e-10 ? -200 : 20 * Math.log10(v));
/** The share kept from sample to sample for a time in milliseconds. */
export const share = (ms: number): number => Math.exp(-1000 / (ms * RATE));

export interface Curve { threshold: number; ratio: number; attack: number; release: number }

/** Every sample turned down, and the reduction in force at each. */
export function compress(x: Float64Array, c: Curve, meter?: Meter): { y: Float64Array; held: Float64Array } {
  const y = new Float64Array(x.length);
  const held = new Float64Array(x.length);
  let was = 0;
  for (let n = 0; n < x.length; n++) {
    const asked = Math.max(0, db(Math.abs(x[n])) - c.threshold) * (1 - 1 / c.ratio);
    const k = was < asked ? c.attack : c.release;
    was = k * was + (1 - k) * asked;
    held[n] = was;
    y[n] = x[n] * 10 ** (-was / 20);
  }
  meter?.add(MUL, 4 * x.length);
  return { y, held };
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'threshold', label: 'Threshold (dB)', min: -40, max: 0, step: 1, value: -20 },
    { kind: 'range', key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 1, value: 4 },
    { kind: 'range', key: 'attack', label: 'Attack (ms)', min: 1, max: 50, step: 1, value: 10 },
    { kind: 'range', key: 'release', label: 'Release (ms)', min: 10, max: 300, step: 10, value: 100 },
    { kind: 'range', key: 'loud', label: 'Loud level (dB)', min: -20, max: 0, step: 1, value: -2 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const threshold = Number(params.threshold);
    const ratio = Number(params.ratio);
    const loud = Number(params.loud);
    const rnd = mulberry32(seed);
    // plus or minus one at random: a sound whose level is the same at every sample
    const x = Float64Array.from({ length: COUNT }, (_, n) => (rnd() < 0.5 ? -1 : 1) * 10 ** ((n >= LOUD_AT && n < LOUD_END ? loud : SOFT) / 20));
    const curve: Curve = { threshold, ratio, attack: share(Number(params.attack)), release: share(Number(params.release)) };
    const { y, held } = compress(x, curve, meter);
    yield null;
    const first = held[LOUD_AT - 1];
    const goal = Math.max(0, loud - threshold) * (1 - 1 / ratio);
    let at = LOUD_AT;
    while (at < LOUD_END && held[at] - first < (1 - Math.exp(-1)) * (goal - first)) at++;
    const level = (v: Float64Array, to: number): number[] => {
      const pts: number[] = [];
      for (let n = 0; n < to; n += HOP) pts.push((1000 * n) / RATE, db(Math.abs(v[n])));
      return pts;
    };
    const end = (1000 * COUNT) / RATE;
    const grows = goal > first + 0.01;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((COUNT * v) / VIEWS);
      const force: number[] = [];
      for (let n = 0; n < upto; n += HOP) force.push((1000 * n) / RATE, -held[n]);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the level coming in, going out (strong), and the threshold', range: [0, end, -45, 5], xLabel: 'ms', yLabel: 'dB', lines: [{ pts: [0, threshold, end, threshold], tone: -1, alpha: 128 }, { pts: level(x, upto), tone: 0.4 }, { pts: level(y, upto), tone: 0.75, weight: 2 }] },
          { kind: 'xy', title: 'the gain in force', range: [0, end, -Math.max(6, goal * 1.2), 2], xLabel: 'ms', yLabel: 'dB', lines: [{ pts: [0, -goal, end, -goal], tone: -1, alpha: 128 }, { pts: force, tone: 0.75, weight: 2 }] },
        ],
        stats: [
          { label: 'Loud level going out (measured)', value: `${db(Math.abs(y[LOUD_END - 1])).toFixed(2)} dB` },
          { label: 'By the curve', value: `${(loud - goal).toFixed(2)} dB` },
          { label: '63 % of the way after (measured)', value: grows ? `${((1000 * (at - LOUD_AT + 1)) / RATE).toFixed(1)} ms` : 'nothing to turn down' },
          { label: 'Loud over soft, in and out', value: `${(loud - SOFT).toFixed(1)} and ${(db(Math.abs(y[LOUD_END - 1])) - db(Math.abs(y[LOUD_AT - 1]))).toFixed(1)} dB` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'What goes out for what comes in', x: { label: 'level in, dB' }, y: { label: 'level out, dB' },
          series: [...new Set([1, 2, 4, 20, ratio])].sort((a, b) => a - b).map((r) => ({ name: `${r} to 1`, points: Array.from({ length: 23 }, (_, i): [number, number] => [2 * i - 44, 2 * i - 44 - Math.max(0, 2 * i - 44 - threshold) * (1 - 1 / r)]) })) },
      };
    }
  },
};
