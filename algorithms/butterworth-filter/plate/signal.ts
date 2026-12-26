// White noise through a Butterworth filter of the order chosen: the gain measured on it line by line, held
// against the law, and a square wave beside it, to see what the steepness costs in time.
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32, noise } from '../../../src/engines/signal/input';

const RATE = 48000;
const BLOCK = 1024;
const BLOCKS = 48;
const SHOWN = 480;
/** Samples of half a period of the square wave. */
const HALF = 160;
const VIEWS = 30;
const FLOOR = -80;

export interface Section { b0: number; b1: number; b2: number; a1: number; a2: number }

/** The sections for a cut-off in cycles a sample, the most damped first. */
export function design(f: number, order: number, high: boolean): Section[] {
  const k = Math.tan(Math.PI * f);
  const sections: Section[] = [];
  if (order % 2) {
    const a0 = 1 + k;
    const b = (high ? 1 : k) / a0;
    sections.push({ b0: b, b1: high ? -b : b, b2: 0, a1: (k - 1) / a0, a2: 0 });
  }
  for (let i = Math.floor(order / 2) - 1; i >= 0; i--) {
    const d = 2 * Math.sin((Math.PI * (2 * i + 1)) / (2 * order));
    const a0 = 1 + d * k + k * k;
    const b = (high ? 1 : k * k) / a0;
    sections.push({ b0: b, b1: high ? -2 * b : 2 * b, b2: b, a1: (2 * (k * k - 1)) / a0, a2: (1 - d * k + k * k) / a0 });
  }
  return sections;
}

/** The signal through one section after another. */
export function filter(x: Float64Array, sections: Section[], meter?: Meter): Float64Array {
  let y = x;
  for (const s of sections) {
    const out = new Float64Array(x.length);
    let p = 0;
    let q = 0;
    for (let n = 0; n < x.length; n++) {
      const v = s.b0 * y[n] + p;
      p = s.b1 * y[n] - s.a1 * v + q;
      q = s.b2 * y[n] - s.a2 * v;
      out[n] = v;
    }
    y = out;
  }
  meter?.add(MUL, 5 * sections.length * x.length);
  return y;
}

/** The law: the squared gain at f for a cut-off at c, both in cycles a sample, as the bilinear transform bends them. */
export function power(f: number, c: number, order: number, high: boolean): number {
  const w = Math.tan(Math.PI * f) / Math.tan(Math.PI * c);
  return 1 / (1 + (high ? 1 / w : w) ** (2 * order));
}

/** The power of every line of a block, summed over the blocks under a Hann window. */
export function spectrum(x: Float64Array): Float64Array {
  const p = new Float64Array(BLOCK / 2);
  const cos = Float64Array.from({ length: BLOCK }, (_, n) => Math.cos((2 * Math.PI * n) / BLOCK));
  for (let b = 0; b + BLOCK <= x.length; b += BLOCK) {
    const s = x.subarray(b, b + BLOCK).map((v, n) => v * (1 - cos[n]));
    for (let k = 1; k < p.length; k++) {
      let re = 0;
      let im = 0;
      for (let n = 0, a = 0; n < BLOCK; n++, a = (a + k) % BLOCK) { re += s[n] * cos[a]; im += s[n] * cos[(a + BLOCK / 4) % BLOCK]; }
      p[k] += re * re + im * im;
    }
  }
  return p;
}

const dB = (v: number): number => Math.max(FLOOR, 10 * Math.log10(v));

/** Summed power of the lines within a tenth of an octave of f, the output's over the input's. */
export function gainNear(before: Float64Array, after: Float64Array, f: number): number {
  let a = 0;
  let b = 0;
  for (let k = Math.ceil(f * BLOCK * 2 ** -0.1); k <= f * BLOCK * 2 ** 0.1 && k < before.length; k++) { a += after[k]; b += before[k]; }
  return a / b;
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'order', label: 'Order', min: 1, max: 8, step: 1, value: 4 },
    { kind: 'range', key: 'cutoff', label: 'Cut-off (Hz)', min: 1000, max: 8000, step: 250, value: 3000 },
    { kind: 'toggle', key: 'high', label: 'Keep the highs', value: false },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const order = Number(params.order);
    const c = Number(params.cutoff) / RATE;
    const high = params.high === true;
    const sections = design(c, order, high);
    const x = noise(BLOCK * (BLOCKS + 1), mulberry32(seed));
    const y = filter(x, sections, meter);
    yield null;
    // the first block is left out: the filter is still filling
    const before = spectrum(x.subarray(BLOCK));
    yield null;
    const after = spectrum(y.subarray(BLOCK));
    yield null;
    const square = Float64Array.from({ length: SHOWN }, (_, n) => (Math.floor(n / HALF) % 2 ? -1 : 1));
    const passed = filter(square, sections);
    // how far the first edge of a low-pass overshoots the level it settles on
    const edge = filter(new Float64Array(8 * RATE / 1000).fill(1), design(c, order, false));
    const overshoot = 100 * Math.max(0, edge.reduce((m, v) => Math.max(m, v), 0) - 1);
    const far = high ? c / 2 : c * 2;
    const measured: number[] = [];
    const law: number[] = [];
    for (let k = 1; k < BLOCK / 2; k++) {
      measured.push((k * RATE) / BLOCK / 1000, dB(after[k] / before[k]));
      law.push((k * RATE) / BLOCK / 1000, dB(power(k / BLOCK, c, order, high)));
    }
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const wave = (s: Float64Array, to: number): number[] => Array.from(s.subarray(0, to)).flatMap((u, n) => [(1000 * n) / RATE, u]);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: `a square wave through the filter`, range: [0, (1000 * SHOWN) / RATE, -1.5, 1.5], xLabel: 'ms', yLabel: '', lines: [{ pts: wave(square, SHOWN), tone: -1 }, { pts: wave(passed, upto), tone: 0.75, weight: 1.5 }] },
          { kind: 'xy', title: 'the gain measured on noise, over the law', range: [0, RATE / 2000, FLOOR, 5], xLabel: 'kHz', yLabel: 'dB', lines: [{ pts: measured.slice(0, 2 * Math.round((v * measured.length) / 2 / VIEWS)), tone: 0.75 }, { pts: law, tone: -1, weight: 1.5 }] },
        ],
        stats: [
          { label: 'Cut-off', value: fmtHz(c * RATE) },
          { label: 'Gain at the cut-off (measured)', value: `${dB(gainNear(before, after, c)).toFixed(2)} dB` },
          { label: 'By the law', value: `${dB(power(c, c, order, high)).toFixed(2)} dB` },
          { label: high ? 'Gain an octave below' : 'Gain an octave above', value: `${dB(power(far, c, order, high)).toFixed(2)} dB` },
          { label: 'Overshoot of a low-pass at an edge', value: `${overshoot.toFixed(1)} %` },
          { label: 'Sections', value: `${sections.length}` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The gain for every order', x: { label: 'frequency (kHz)' }, y: { label: 'gain (dB)' },
          series: [1, 2, 4, 8].map((o) => ({ name: `order ${o}`, points: Array.from({ length: 95 }, (_, i): [number, number] => [(i + 1) / 4, dB(power((i + 1) / 192, c, o, high))]) })) },
      };
    }
  },
};
