// A Butterworth filter of coils and capacitors and the digital one the transform makes of it, one over the other.
// Tones are sent through the digital filter and read off once it has settled. The second picture is the squeeze:
// where on the digital scale every analog frequency ends up.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const TONES = 48;

export interface Digital { top: number[]; low: number[] }

const widen = (p: number[], sign: number): number[] => Array.from({ length: p.length + 1 }, (_, i) => (p[i] ?? 0) + sign * (p[i - 1] ?? 0));

/** `above` over `below`, polynomials in s with the constant first, as a filter of delays. */
export function digital(above: number[], below: number[], pull: number, meter?: Meter): Digital {
  let factor = [1];
  let top: number[] = [];
  let low: number[] = [];
  for (let power = below.length - 1; power >= 0; power--) {
    const [a, b] = [above[power] ?? 0, below[power]];
    if (top.length === 0) [top, low] = [[a], [b]];
    else {
      factor = widen(factor, 1).map((v) => v * pull);
      top = widen(top, -1).map((v, i) => v + a * factor[i]);
      low = widen(low, -1).map((v, i) => v + b * factor[i]);
      meter?.add(MUL, 3 * factor.length);
    }
  }
  return { top: top.map((v) => v / low[0]), low: low.map((v) => v / low[0]) };
}

/** The Butterworth polynomial of an order, the constant first: the product over its poles on the unit circle. */
export function maximallyFlat(order: number): number[] {
  let p = order % 2 ? [1, 1] : [1];
  for (let k = 1; k <= Math.floor(order / 2); k++) {
    const damping = 2 * Math.sin((Math.PI * (2 * k - 1)) / (2 * order));
    p = Array.from({ length: p.length + 2 }, (_, i) => (p[i] ?? 0) + damping * (p[i - 1] ?? 0) + (p[i - 2] ?? 0));
  }
  return p;
}

/** How strong a tone at `f`, a share of the rate, comes out: it and its quarter turn go through until settled. */
export function through({ top, low }: Digital, f: number, count: number, meter?: Meter): number {
  const last = (turn: number): number => {
    const x = Float64Array.from({ length: count }, (_, n) => Math.cos(2 * Math.PI * f * n - turn));
    const y = new Float64Array(count);
    for (let n = 0; n < count; n++) for (let i = 0; i < top.length && i <= n; i++) y[n] += top[i] * x[n - i] - (i ? low[i] * y[n - i] : 0);
    meter?.add(MUL, 2 * top.length * count);
    return y[count - 1];
  };
  return Math.hypot(last(0), last(Math.PI / 2));
}

const db = (v: number): number => Math.max(-60, 20 * Math.log10(Math.max(v, 1e-9)));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'at', label: 'Edge of the analog filter (share of the rate)', min: 0.02, max: 0.45, step: 0.005, value: 0.3 },
    { kind: 'range', key: 'order', label: 'Order', min: 1, max: 4, step: 1, value: 2 },
    { kind: 'toggle', key: 'matched', label: 'Match the edge', value: true },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const at = Number(params.at);
    const order = Number(params.order);
    // matched: the tangent brings the edge to its own place; not matched: only low frequencies stay where they were
    const pull = params.matched ? Math.tan(Math.PI * at) : Math.PI * at;
    const filter = digital([1], maximallyFlat(order), pull, meter);
    // the pole nearest to the circle says how long the filter needs to settle
    const lean = Math.sin(Math.PI / (2 * order));
    const kept = Math.sqrt((1 - 2 * pull * lean + pull * pull) / (1 + 2 * pull * lean + pull * pull));
    const count = Math.ceil(14 / -Math.log(Math.max(kept, 1e-3))) + 30;
    const flat = (w: number): number => 1 / Math.sqrt(1 + w ** (2 * order));
    const edge = through(filter, at, count, meter);
    yield null;
    const grid = Array.from({ length: 401 }, (_, i) => (i * 0.499) / 400);
    const analog = grid.flatMap((f) => [f, db(flat(f / at))]);
    const made = grid.flatMap((f) => [f, db(flat(Math.tan(Math.PI * f) / pull))]);
    const lands = (f: number): number => Math.atan((pull * f) / at) / Math.PI;
    const squeeze = Array.from({ length: 201 }, (_, i) => (i * 1.5) / 200).flatMap((f) => [f, lands(f)]);
    const dots: { x: number; y: number; tone: number; r: number }[] = [];
    let off = 0;
    for (let i = 0; i < TONES; i++) {
      const f = (i + 0.5) / (2 * TONES);
      const v = through(filter, f, count, meter);
      off = Math.max(off, Math.abs(v - flat(Math.tan(Math.PI * f) / pull)));
      if (db(v) > -60) dots.push({ x: f, y: db(v), tone: 0.75, r: 2.5 });
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the analog filter (pale), the digital one, and tones sent through it', range: [0, 0.5, -60, 5], xLabel: 'share of the rate', yLabel: 'dB', lines: [{ pts: analog, tone: -1, weight: 2, alpha: 179 }, { pts: made, tone: 0.4, weight: 1.5 }, { pts: [at, -60, at, 5], tone: -1, alpha: 102 }], dots: [...dots] },
          { kind: 'xy', title: 'where every analog frequency ends up', range: [0, 1.5, 0, 0.55], xLabel: 'analog, share of the rate', yLabel: 'digital', lines: [{ pts: [0, 0, 0.5, 0.5], tone: -1, alpha: 128 }, { pts: [0, 0.5, 1.5, 0.5], tone: -1, alpha: 102 }, { pts: squeeze, tone: 0.4, weight: 1.5 }], dots: [{ x: at, y: lands(at), tone: 0.75, r: 5 }] },
        ],
        stats: [
          { label: 'Strength at the edge (measured)', value: `${edge.toFixed(4)} times` },
          { label: 'Strength of the analog filter there', value: `${flat(1).toFixed(4)} times` },
          { label: 'The edge ends up at', value: `${lands(at).toFixed(4)} of the rate` },
          { label: 'An octave above it', value: `${lands(2 * at).toFixed(4)} of the rate` },
          { label: 'Largest miss of a tone', value: off.toFixed(5) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Where every analog frequency ends up, the edge matched', x: { label: 'analog, share of the rate' }, y: { label: 'digital' },
          series: [0.1, 0.2, 0.3].map((e) => ({ name: `edge at ${e}`, points: Array.from({ length: 101 }, (_, k): [number, number] => [k / 100, Math.atan((Math.tan(Math.PI * e) * k) / (100 * e)) / Math.PI]) })) },
      };
    }
  },
};
