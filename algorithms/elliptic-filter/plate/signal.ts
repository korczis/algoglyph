// Tones through an elliptic filter of the order, ripple and loss chosen: what comes out of each is measured and
// held against the law, over the whole range and once more closely within the band, with a Chebyshev filter of
// as many poles and the same ripple beside it.
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const RATE = 48000;
const TONES = 60;
const FLOOR = -120;

export interface Section { b0: number; b1: number; b2: number; a1: number; a2: number }
/** What the order and both ripples fix, with the edge at one. */
export interface Shape { selectivity: number; lone: number; zeros: number[]; ripple: number; loss: number }

/** Landen's steps down: each modulus is about a quarter of the square of the one before. */
function landen(modulus: number): number[] {
  const steps: number[] = [];
  for (let i = 0; i < 7; i++) steps.push(modulus = (modulus / (1 + Math.sqrt((1 - modulus) * (1 + modulus)))) ** 2);
  return steps;
}

/** The selectivity, the place of the lone pole and the squares of the zeros within the band. */
export function shape(order: number, rippleDb: number, lossDb: number): Shape {
  const ripple = 10 ** (rippleDb / 10) - 1;
  const loss = 10 ** (lossDb / 10) - 1;
  const small = landen(Math.sqrt(ripple / loss));
  const nome = (small[2] / 4) ** (0.25 / order);
  let over = 0;
  let under = 1;
  for (let m = 0; m < 9; m++) {
    over += nome ** (m * (m + 1));
    if (m) under += 2 * nome ** (m * m);
  }
  const selectivity = 4 * Math.sqrt(nome) * (over / under) ** 2;
  const up = landen(selectivity).reverse();
  const y = small.reduce((v, k) => (2 * v) / (1 + k + Math.sqrt((1 + k) ** 2 + 4 * k * v * v)), 1 / Math.sqrt(ripple));
  const lone = up.reduce((v, k) => ((1 + k) * v) / (1 - k * v * v), Math.sinh(Math.asinh(y) / order));
  const zeros = Array.from({ length: Math.floor(order / 2) }, (_, i) => up.reduce((c, k) => ((1 + k) * c) / (1 + k * c * c), Math.cos((Math.PI * (2 * i + 1)) / (2 * order))) ** 2);
  return { selectivity, lone, zeros, ripple, loss };
}

/** The sections for an edge in cycles a sample, the most damped first. */
export function design(f: number, order: number, form: Shape, high: boolean): Section[] {
  const k = Math.tan(Math.PI * f);
  const { lone, selectivity } = form;
  const kk = selectivity ** 2;
  const sections: Section[] = [];
  if (order % 2) {
    const a0 = high ? k + lone : 1 + lone * k;
    const b = (high ? lone : lone * k) / a0;
    sections.push({ b0: b, b1: high ? -b : b, b2: 0, a1: (high ? k - lone : lone * k - 1) / a0, a2: 0 });
  }
  for (const z of [...form.zeros].reverse()) {
    const scale = 1 + kk * z * lone * lone;
    const slope = (2 * lone * Math.sqrt((1 - kk * z) * (1 - z)) * k) / scale;
    const far = (z + lone * lone) / scale;
    const square = high ? k * k : 1;
    const level = high ? far : far * k * k;
    const a0 = square + slope + level;
    const down = (order % 2 || sections.length ? 1 : 1 / Math.sqrt(1 + form.ripple)) / a0;
    const notch = kk * z * far * square;
    const b = down * (level + notch);
    sections.push({ b0: b, b1: (high ? -2 : 2) * down * (level - notch), b2: b, a1: ((high ? 2 : -2) * (square - level)) / a0, a2: (square - slope + level) / a0 });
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

/** The law: the squared gain at f for an edge at c, both in cycles a sample, from the zeros of the fraction alone. */
export function power(f: number, c: number, order: number, form: Shape, high: boolean): number {
  const w = Math.tan(Math.PI * f) / Math.tan(Math.PI * c);
  const at = high ? 1 / w : w;
  const kk = form.selectivity ** 2;
  // each factor is one at the edge
  const wave = form.zeros.reduce((r, z) => (r * (at * at - z) * (1 - kk * z)) / ((1 - kk * z * at * at) * (1 - z)), order % 2 ? at : 1);
  return 1 / (1 + form.ripple * wave * wave);
}

/** A Chebyshev filter of as many poles and the same ripple. */
function onlyBelow(f: number, c: number, order: number, form: Shape, high: boolean): number {
  const w = Math.tan(Math.PI * f) / Math.tan(Math.PI * c);
  const at = high ? 1 / w : w;
  return 1 / (1 + form.ripple * (at <= 1 ? Math.cos(order * Math.acos(at)) : Math.cosh(order * Math.acosh(at))) ** 2);
}

/** The power of a tone that comes out: the tone and its quarter turn go through, and are read once settled. */
export function heard(f: number, sections: Section[], meter?: Meter): number {
  const kept = sections.reduce((m, s) => Math.max(m, s.a2 === 0 ? Math.abs(s.a1) : Math.sqrt(s.a2)), 0);
  const n = Math.ceil(20 / -Math.log(kept)) + 40;
  const last = (turn: number): number => {
    const tone = new Float64Array(n);
    for (let i = 0; i < n; i++) tone[i] = Math.cos(2 * Math.PI * f * i - turn);
    return filter(tone, sections, meter)[n - 1];
  };
  return last(0) ** 2 + last(Math.PI / 2) ** 2;
}

const dB = (v: number): number => Math.max(FLOOR, 10 * Math.log10(v));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'order', label: 'Order', min: 1, max: 6, step: 1, value: 4 },
    { kind: 'range', key: 'ripple', label: 'Ripple (dB)', min: 0.25, max: 2, step: 0.25, value: 1 },
    { kind: 'range', key: 'loss', label: 'Loss in the stop band (dB)', min: 40, max: 80, step: 5, value: 50 },
    { kind: 'range', key: 'cutoff', label: 'Edge of the band (Hz)', min: 1000, max: 8000, step: 250, value: 4000 },
    { kind: 'toggle', key: 'high', label: 'Keep the highs', value: false },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const order = Number(params.order);
    const c = Number(params.cutoff) / RATE;
    const ripple = Number(params.ripple);
    const loss = Number(params.loss);
    const high = params.high === true;
    const form = shape(order, ripple, loss);
    const sections = design(c, order, form, high);
    const bent = (w: number): number => Math.atan(Math.tan(Math.PI * c) * (high ? 1 / w : w)) / Math.PI;
    const stop = bent(1 / form.selectivity);
    // where the filter with a ripple on one side alone has the same loss
    const later = bent(Math.cosh(Math.acosh(Math.sqrt(form.loss / form.ripple)) / order));
    const edge = heard(c, sections, meter);
    let loudest = heard(stop, sections, meter);
    yield null;
    const line = (law: (f: number) => number, from: number, to: number, floor: number): number[] =>
      Array.from({ length: 601 }, (_, i) => from + ((to - from) * i) / 600).flatMap((f) => [(f * RATE) / 1000, Math.max(floor, dB(law(f)))]);
    const law = (f: number): number => power(f, c, order, form, high);
    const bottom = -loss - 25;
    const [from, to] = high ? [Math.max(0.0005, 0.8 * c), 0.4995] : [0.0005, 1.1 * c];
    const wide = [{ pts: line((f) => onlyBelow(f, c, order, form, high), 0.0005, 0.4995, bottom), tone: 0.5, alpha: 153 }, { pts: line(law, 0.0005, 0.4995, bottom), tone: -1, weight: 1.5 },
      { pts: [(1000 * stop * RATE) / 1e6, -loss, high ? 0 : RATE / 2000, -loss], tone: 0.1, weight: 1 }];
    const close = [{ pts: line((f) => onlyBelow(f, c, order, form, high), from, to, -2 * ripple), tone: 0.5, alpha: 153 }, { pts: line(law, from, to, -2 * ripple), tone: -1, weight: 1.5 }];
    const dots: { x: number; y: number; tone: number; r: number }[] = [];
    const near: { x: number; y: number; tone: number; r: number }[] = [];
    let off = 0;
    for (let i = 0; i < TONES; i++) {
      // half of the tones over the whole range, half within the band
      const f = i % 2 ? (i + 0.5) / (2 * TONES) : from + ((to - from) * (i + 0.5)) / TONES;
      const got = heard(f, sections, meter);
      off = Math.max(off, Math.abs(Math.sqrt(got) - Math.sqrt(law(f))));
      if (high ? f < stop : f > stop) loudest = Math.max(loudest, got);
      if (dB(got) > bottom) dots.push({ x: (f * RATE) / 1000, y: dB(got), tone: 0.75, r: 2.5 });
      if (f >= from && f <= to && dB(got) > -2 * ripple) near.push({ x: (f * RATE) / 1000, y: dB(got), tone: 0.75, r: 2.5 });
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the gain, beside a Chebyshev filter', range: [0, RATE / 2000, bottom, 5], xLabel: 'kHz', yLabel: 'dB', lines: wide, dots: [...dots] },
          { kind: 'xy', title: 'the band alone, closely', range: [(from * RATE) / 1000, (to * RATE) / 1000, -2 * ripple, 0.3 * ripple], xLabel: 'kHz', yLabel: 'dB', lines: close, dots: [...near] },
        ],
        stats: [
          { label: 'Gain of a tone at the edge (measured)', value: `${dB(edge).toFixed(2)} dB` },
          { label: 'By the law', value: `${dB(law(c)).toFixed(2)} dB` },
          { label: 'Loudest tone in the stop band (measured)', value: `${dB(loudest).toFixed(2)} dB` },
          { label: 'The loss asked for', value: `${(-loss).toFixed(2)} dB` },
          { label: 'The stop band begins at', value: fmtHz(stop * RATE) },
          { label: 'A Chebyshev filter is as far down at', value: fmtHz(later * RATE) },
          { label: 'Largest miss of a tone', value: off.toFixed(6) },
          { label: 'Sections', value: `${sections.length}` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The gain for every order', x: { label: 'frequency (kHz)' }, y: { label: 'gain (dB)' },
          series: [1, 2, 4, 6].map((o) => { const s = shape(o, ripple, loss); return { name: `order ${o}`, points: Array.from({ length: 95 }, (_, j): [number, number] => [(j + 1) / 4, dB(power((j + 1) / 192, c, o, s, high))]) }; }) },
      };
    }
  },
};
