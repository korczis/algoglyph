// A wide band brought down by running sums that overflow and differences that do not mind: a wanted tone
// and one from the band that folds onto it, measured in the output and held against the filter's own
// response, with registers as wide as the arithmetic asks for, or narrower.
import { fmtHz, fmtInt, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

/** The rate the samples come in at. */
const FS = 2_400_000;
/** What the filter spends: it never multiplies. */
export const ADDITIONS = 'Additions';
/** Bits of a sample. */
const BITS_IN = 16;
/** The widest register: a double adds whole numbers of this size exactly. */
const WIDEST = 52;
/** The largest sample. */
const LOUD = 2 ** (BITS_IN - 1) - 1;
const LINES = 480;
const SHOWN = 64;
const VIEWS = 32;
const FLOOR = -160;

/** The response at f, in cycles a sample of the old rate, against that at 0. */
export function droop(f: number, down: number, stages: number, delay: number): number {
  const s = Math.sin(Math.PI * f);
  return Math.abs(s) < 1e-15 ? 1 : Math.abs(Math.sin(Math.PI * f * down * delay) / (down * delay * s)) ** stages;
}

/** The bits that hold any answer to samples of `bitsIn` bits. */
export const wordLength = (down: number, stages: number, delay: number, bitsIn = BITS_IN): number => Math.ceil(stages * Math.log2(down * delay)) + bitsIn;

export interface Trace { y: Float64Array; first: Float64Array; last: Float64Array; wraps: number }

/** The filter over whole samples in registers of `bits` bits; `first` and `last` are the running sums at every sample. */
export function decimate(x: Float64Array, down: number, stages: number, delay: number, bits: number, meter?: Meter): Trace {
  const size = 2 ** bits;
  const half = size / 2;
  let wraps = 0;
  const wrap = (v: number): number => {
    if (v >= half) { wraps++; return v - size; }
    if (v < -half) { wraps++; return v + size; }
    return v;
  };
  const sums = new Float64Array(stages);
  const kept = Array.from({ length: stages }, () => new Float64Array(delay));
  const y = new Float64Array(Math.floor(x.length / down));
  const first = new Float64Array(x.length);
  const last = new Float64Array(x.length);
  x.forEach((v0, n) => {
    let v = v0;
    for (let s = 0; s < stages; s++) v = sums[s] = wrap(sums[s] + v);
    first[n] = sums[0];
    last[n] = v;
    if ((n + 1) % down) return;
    const m = (n + 1) / down - 1;
    for (const line of kept) { const before = line[m % delay]; line[m % delay] = v; v = wrap(v - before); }
    y[m] = v;
  });
  meter?.add(ADDITIONS, stages * (x.length + y.length));
  return { y, first, last, wraps };
}

/** The amplitude of line k of the last LINES values. */
export function lineAt(y: Float64Array, k: number): number {
  let re = 0;
  let im = 0;
  const from = y.length - LINES;
  for (let m = 0; m < LINES; m++) { const a = (2 * Math.PI * ((k * m) % LINES)) / LINES; re += y[from + m] * Math.cos(a); im += y[from + m] * Math.sin(a); }
  return (2 * Math.hypot(re, im)) / LINES;
}

const dbOf = (v: number): number => Math.max(20 * Math.log10(Math.max(v, 1e-30)), FLOOR);

export const kernel: SignalKernel = {
  aspect: 16 / 10,
  params: [
    { kind: 'range', key: 'down', label: 'Down by R', min: 2, max: 32, step: 1, value: 10 },
    { kind: 'range', key: 'stages', label: 'Stages N', min: 1, max: 6, step: 1, value: 4 },
    { kind: 'range', key: 'delay', label: 'Delay M', min: 1, max: 2, step: 1, value: 1 },
    { kind: 'range', key: 'tone', label: 'Tone, of the new rate', min: 0.025, max: 0.45, step: 0.025, value: 0.1 },
    { kind: 'range', key: 'spare', label: 'Register, bits more than needed', min: -6, max: 2, step: 1, value: 0 },
  ],
  *run(params, _seed, meter): Generator<View | null> {
    const [down, stages, delay] = [Number(params.down), Number(params.stages), Number(params.delay)];
    const need = wordLength(down, stages, delay);
    const bits = Math.min(WIDEST, Math.max(BITS_IN + 1, need + Number(params.spare)));
    const out = FS / down;
    const line = Math.round(Number(params.tone) * LINES);
    const f = line / LINES / down; // cycles a sample of the old rate
    const count = (LINES + stages * delay + 1) * down;
    const alone = (g: number): Float64Array => Float64Array.from({ length: count }, (_, n) => Math.round(LOUD * Math.sin(2 * Math.PI * g * n + 0.3)));
    const wanted = alone(f);
    const t = decimate(wanted, down, stages, delay, bits, meter);
    yield null;
    // the same strength from just below the new rate, which folds onto the wanted tone's line
    const other = decimate(alone(1 / down - f), down, stages, delay, bits);
    yield null;
    const gain = (down * delay) ** stages;
    const level = lineAt(t.y, line) / gain / LOUD;
    const folded = lineAt(other.y, line) / gain / LOUD;
    const law = droop(f, down, stages, delay);
    const lawFolded = droop(1 / down - f, down, stages, delay);
    const curve = Array.from({ length: 401 }, (_, i): [number, number] => [(i / 400) * Math.min(4 * out, FS / 2) / 1000, dbOf(droop(((i / 400) * Math.min(4 * out, FS / 2)) / FS, down, stages, delay))]);
    const half = 2 ** (bits - 1);
    const start = stages * delay * down; // the filter is full from here on
    const span = Math.min(SHOWN * down, t.last.length - start);
    const pts = (y: Float64Array, upto: number, scale: number): number[] => {
      const p: number[] = [];
      const step = Math.max(1, Math.floor(span / 640));
      for (let i = 0; i < upto; i += step) p.push(i / down, y[start + i] / scale);
      return p;
    };
    const kept = SHOWN - 1;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((span * v) / VIEWS);
      const values: number[] = [];
      for (let m = 0; m < Math.min(kept, Math.floor(upto / down)); m++) values.push(m + 1, t.y[stages * delay + m] / gain / LOUD);
      yield {
        layout: [[0], [1], [2]],
        panels: [
          { kind: 'xy', title: 'the samples coming in', range: [0, SHOWN, -1.2, 1.2], xLabel: 'time in samples of the new rate', yLabel: 'of full scale', lines: [{ pts: pts(wanted, upto, LOUD), tone: -1 }] },
          { kind: 'xy', title: `the last running sum in its register of ${bits} bits, wrapping`, range: [0, SHOWN, -1.1, 1.1], xLabel: 'time in samples of the new rate', yLabel: 'of the register', lines: [{ pts: pts(t.last, upto, half), tone: 0.4 }, { pts: [0, 1, SHOWN, 1], tone: -1 }, { pts: [0, -1, SHOWN, -1], tone: -1 }] },
          { kind: 'xy', title: 'what comes out after the differences, by the gain', range: [0, SHOWN, -1.2, 1.2], xLabel: 'time in samples of the new rate', yLabel: 'of full scale', lines: [{ pts: values, tone: 0.75, weight: 1.5 }], dots: Array.from({ length: values.length / 2 }, (_, i) => ({ x: values[2 * i], y: values[2 * i + 1], tone: 0.75, r: 2 })) },
        ],
        stats: [
          { label: 'Rates', value: `${fmtHz(FS)} to ${fmtHz(out)}` },
          { label: 'Gain', value: fmtInt(gain) },
          { label: 'Bits needed', value: String(need) },
          { label: 'Additions that overflowed', value: fmtInt(t.wraps) },
          { label: 'Tone in the output (measured)', value: `${dbOf(level).toFixed(2)} dB` },
          { label: 'Tone by the response', value: `${dbOf(law).toFixed(2)} dB` },
          { label: 'Folding tone (measured)', value: `${dbOf(folded).toFixed(2)} dB` },
          { label: 'Folding tone by the response', value: `${dbOf(lawFolded).toFixed(2)} dB` },
          { label: 'Additions a sample coming in', value: (stages * (1 + 1 / down)).toFixed(2) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'What the filter passes', x: { label: 'frequency (kHz)' }, y: { label: 'gain (dB)' },
          series: [{ name: 'response', points: curve }, { name: 'tone, and the one that folds onto it', points: [[(f * FS) / 1000, dbOf(law)], [((1 / down - f) * FS) / 1000, dbOf(lawFolded)]] }] },
      };
    }
  },
};
