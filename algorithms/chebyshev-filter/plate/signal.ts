// White noise through a Chebyshev filter of the order and ripple chosen: the gain measured on it line by line,
// held against the polynomial and against a Butterworth filter of as many poles, with a square wave beside it.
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

/** The Chebyshev polynomial of the first kind, by its recursion. */
export function chebyshev(n: number, w: number): number {
  let before = 1;
  let wave = w;
  for (let i = 1; i < n; i++) [before, wave] = [wave, 2 * w * wave - before];
  return wave;
}

/** What the ripple in decibels weighs the polynomial with, squared. */
const weight = (ripple: number): number => 10 ** (ripple / 10) - 1;

/** The sections for an edge in cycles a sample, the most damped first. */
export function design(f: number, order: number, ripple: number, high: boolean): Section[] {
  const k = Math.tan(Math.PI * f);
  const width = Math.sinh(Math.asinh(1 / Math.sqrt(weight(ripple))) / order);
  const sections: Section[] = [];
  const add = (square: number, slope: number, level: number): void => {
    const a0 = square + slope + level;
    const b = (level / a0) * (order % 2 || sections.length ? 1 : 10 ** (-ripple / 20));
    sections.push({ b0: b, b1: high ? -2 * b : 2 * b, b2: b, a1: ((high ? 2 : -2) * (square - level)) / a0, a2: (square - slope + level) / a0 });
  };
  if (order % 2) {
    const a0 = high ? k + width : 1 + width * k;
    const b = (high ? width : width * k) / a0;
    sections.push({ b0: b, b1: high ? -b : b, b2: 0, a1: (high ? k - width : width * k - 1) / a0, a2: 0 });
  }
  for (let i = Math.floor(order / 2) - 1; i >= 0; i--) {
    const angle = (Math.PI * (2 * i + 1)) / (2 * order);
    const far = width ** 2 + Math.cos(angle) ** 2;
    add(high ? k * k : 1, 2 * width * Math.sin(angle) * k, high ? far : far * k * k);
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

/** The law: the squared gain at f for an edge at c, both in cycles a sample, as the bilinear transform bends them. */
export function power(f: number, c: number, order: number, ripple: number, high: boolean): number {
  const w = Math.tan(Math.PI * f) / Math.tan(Math.PI * c);
  return 1 / (1 + weight(ripple) * chebyshev(order, high ? 1 / w : w) ** 2);
}

/** The gain of a Butterworth filter of as many poles that leaves the same ripple at the same edge. */
function level(f: number, c: number, order: number, ripple: number, high: boolean): number {
  const w = Math.tan(Math.PI * f) / Math.tan(Math.PI * c);
  return 1 / (1 + weight(ripple) * (high ? 1 / w : w) ** (2 * order));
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

/** The power a tone at f keeps on its way through, once the filter has settled; the tone repeats every 192 samples. */
export function toneGain(f: number, sections: Section[]): number {
  const x = Float64Array.from({ length: 48 * 192 }, (_, n) => Math.sin(2 * Math.PI * f * n));
  const kept = (v: Float64Array): number => v.subarray(24 * 192).reduce((t, u) => t + u * u, 0);
  return kept(filter(x, sections)) / kept(x);
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'order', label: 'Order', min: 1, max: 8, step: 1, value: 4 },
    { kind: 'range', key: 'ripple', label: 'Ripple (dB)', min: 0.25, max: 4, step: 0.25, value: 1 },
    { kind: 'range', key: 'cutoff', label: 'Edge of the band (Hz)', min: 1000, max: 8000, step: 250, value: 3000 },
    { kind: 'toggle', key: 'high', label: 'Keep the highs', value: false },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const order = Number(params.order);
    const c = Number(params.cutoff) / RATE;
    const ripple = Number(params.ripple);
    const high = params.high === true;
    const sections = design(c, order, ripple, high);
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
    const edge = filter(new Float64Array(8 * RATE / 1000).fill(1), design(c, order, ripple, false));
    const settled = edge[edge.length - 1];
    const overshoot = 100 * Math.max(0, edge.reduce((m, v) => Math.max(m, v), 0) / settled - 1);
    let apart = 0;
    const far = high ? c / 2 : c * 2;
    const measured: number[] = [];
    const law: number[] = [];
    const flat: number[] = [];
    for (let k = 1; k < BLOCK / 2; k++) {
      measured.push((k * RATE) / BLOCK / 1000, dB(after[k] / before[k]));
      law.push((k * RATE) / BLOCK / 1000, dB(power(k / BLOCK, c, order, ripple, high)));
      // within the band the noise is loud enough to read every line
      if (high ? k / BLOCK > c : k / BLOCK < c) apart = Math.max(apart, Math.abs(measured[measured.length - 1] - law[law.length - 1]));
      flat.push((k * RATE) / BLOCK / 1000, dB(level(k / BLOCK, c, order, ripple, high)));
    }
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const wave = (s: Float64Array, to: number): number[] => Array.from(s.subarray(0, to)).flatMap((u, n) => [(1000 * n) / RATE, u]);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: `a square wave through the filter`, range: [0, (1000 * SHOWN) / RATE, -1.5, 1.5], xLabel: 'ms', yLabel: '', lines: [{ pts: wave(square, SHOWN), tone: -1 }, { pts: wave(passed, upto), tone: 0.75, weight: 1.5 }] },
          { kind: 'xy', title: 'the gain measured on noise, the law, and an unrippled filter of as many poles', range: [0, RATE / 2000, FLOOR, 5], xLabel: 'kHz', yLabel: 'dB', lines: [{ pts: measured.slice(0, 2 * Math.round((v * measured.length) / 2 / VIEWS)), tone: 0.75 }, { pts: law, tone: -1, weight: 1.5 }, { pts: flat, tone: 0.5, alpha: 0.6 }] },
        ],
        stats: [
          { label: 'Edge of the band', value: fmtHz(c * RATE) },
          { label: 'Gain of a tone at the edge (measured)', value: `${dB(toneGain(c, sections)).toFixed(2)} dB` },
          { label: 'By the law', value: `${dB(power(c, c, order, ripple, high)).toFixed(2)} dB` },
          { label: 'Noise off the law within the band, at most', value: `${apart.toFixed(2)} dB` },
          { label: high ? 'Gain an octave below' : 'Gain an octave above', value: `${dB(power(far, c, order, ripple, high)).toFixed(2)} dB` },
          { label: 'The same without a ripple', value: `${dB(level(far, c, order, ripple, high)).toFixed(2)} dB` },
          { label: 'Overshoot of a low-pass at an edge', value: `${overshoot.toFixed(1)} %` },
          { label: 'Sections', value: `${sections.length}` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The gain for every order', x: { label: 'frequency (kHz)' }, y: { label: 'gain (dB)' },
          series: [1, 2, 4, 8].map((o) => ({ name: `order ${o}`, points: Array.from({ length: 95 }, (_, i): [number, number] => [(i + 1) / 4, dB(power((i + 1) / 192, c, o, ripple, high))]) })) },
      };
    }
  },
};
