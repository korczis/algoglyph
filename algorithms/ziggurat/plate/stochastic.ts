// Numbers drawn by the ziggurat: the layers over the curve with the last tries as points, green where the place
// alone decided and in another shade where the curve had to be asked, and the numbers drawn against the curve.
// How often the place alone decides is counted beside what the ends of the layers say.
import { num, str } from '../../../src/core/plate';
import { fmt, pct } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

export type Shape = 'normal' | 'exponential';
export interface Table { shape: Shape; area: number; edges: Float64Array }
export interface Tries { inside: number; edge: number; missed: number; tail: number }

export const curve = (shape: Shape, x: number): number => Math.exp(shape === 'normal' ? (-x * x) / 2 : -x);

/** The area under the curve beyond r: e^-r, or for the normal its continued fraction. */
export function beyond(shape: Shape, r: number): number {
  if (shape === 'exponential') return Math.exp(-r);
  let below = r;
  for (let k = 60; k > 0; k--) below = r + k / below;
  return curve(shape, r) / below;
}

/** The layers of one area, their outer end found by halving. */
export function build(shape: Shape, layers: number): Table {
  const stack = (r: number): Table | null => {
    const area = r * curve(shape, r) + beyond(shape, r);
    const edges = new Float64Array(layers + 1);
    edges[0] = area / curve(shape, r);
    edges[1] = r;
    let top = curve(shape, r);
    for (let i = 1; i < layers; i++) {
      top += area / edges[i];
      if (i === layers - 1) return top > 1 ? null : { shape, area, edges };
      if (top >= 1) return null;
      edges[i + 1] = shape === 'normal' ? Math.sqrt(-2 * Math.log(top)) : -Math.log(top);
    }
    return null;
  };
  let low = 1;
  let high = 12;
  for (let k = 0; k < 52; k++) {
    const middle = (low + high) / 2;
    if (stack(middle)) high = middle; else low = middle;
  }
  return stack(high)!;
}

/** One number of the curve; `tries` counts how each try ended, `seen` is told every point tried. */
export function draw(t: Table, rnd: () => number, tries: Tries, seen?: (x: number, y: number, how: keyof Tries) => void): number {
  const { shape, edges } = t;
  const layers = edges.length - 1;
  for (;;) {
    const spot = rnd() * layers;
    const i = Math.floor(spot);
    const sign = shape === 'normal' && spot - i >= 0.5 ? -1 : 1;
    const x = rnd() * edges[i];
    if (x < edges[i + 1]) {
      tries.inside++;
      seen?.(x, i ? (curve(shape, edges[i]) + curve(shape, edges[i + 1])) / 2 : curve(shape, edges[1]) / 2, 'inside');
      return sign * x;
    }
    if (i === 0) {
      tries.tail++;
      const r = edges[1];
      for (;;) {
        const a = -Math.log(1 - rnd()) / (shape === 'normal' ? r : 1);
        if (shape === 'exponential' || -2 * Math.log(1 - rnd()) >= a * a) {
          seen?.(r + a, 0, 'tail');
          return sign * (r + a);
        }
      }
    }
    const foot = curve(shape, edges[i]);
    const y = foot + rnd() * (curve(shape, edges[i + 1]) - foot);
    const how = y < curve(shape, x) ? 'edge' : 'missed';
    tries[how]++;
    seen?.(x, y, how);
    if (how === 'edge') return sign * x;
  }
}

/** The share of tries that the place alone decides. */
export const atOnce = ({ edges }: Table): number => {
  let s = 0;
  for (let i = 0; i + 1 < edges.length; i++) s += edges[i + 1] / edges[i];
  return s / (edges.length - 1);
};

const FRAMES = 60;
const BINS = 40;
const KEPT = 400;
const TONES: Record<keyof Tries, number> = { inside: 0.45, edge: 0.75, tail: 0.75, missed: 1 };

export interface ZigguratResult { tries: Tries; table: Table; mean: number; variance: number; chi: number }

export const kernel: StochasticKernel<ZigguratResult> = {
  params: [
    { kind: 'select', key: 'shape', label: 'Curve', value: 'normal', options: [{ value: 'normal', label: 'normal' }, { value: 'exponential', label: 'exponential' }], rebuild: true },
    { kind: 'range', key: 'layers', label: 'Layers', min: 4, max: 256, step: 4, value: 16, rebuild: true },
    { kind: 'range', key: 'draws', label: 'Numbers drawn', min: 2000, max: 50000, step: 1000, value: 20000, rebuild: true },
  ],
  chart: { title: 'Share of the tries that the place alone decides', x: { label: 'tries', log: true }, y: { label: 'share' } },
  *run(ops, cfg) {
    const shape = str(cfg, 'shape') as Shape;
    const layers = Math.round(num(cfg, 'layers'));
    const draws = num(cfg, 'draws');
    const table = build(shape, layers);
    const { edges, area } = table;
    const share = atOnce(table);
    const whole = shape === 'normal' ? Math.sqrt(Math.PI / 2) : 1;
    const lo = shape === 'normal' ? -4 : 0;
    const hi = shape === 'normal' ? 4 : 8;
    const reach = edges[0] * 1.15;
    const tries: Tries = { inside: 0, edge: 0, missed: 0, tail: 0 };
    const bins = new Array<number>(BINS).fill(0);
    const pts: [number, number][] = [];
    const tones: number[] = [];
    const stairs = Array.from({ length: layers }, (_, i) => {
      const foot = i ? curve(shape, edges[i]) : 0;
      const top = curve(shape, edges[i + 1]);
      return { pts: [[0, foot], [edges[i], foot], [edges[i], top], [0, top]] as [number, number][], tone: -1, alpha: 0.35 };
    });
    const line = Array.from({ length: 161 }, (_, k): [number, number] => [(k / 160) * reach, curve(shape, (k / 160) * reach)]);
    const density = Array.from({ length: 161 }, (_, k): [number, number] => { const x = lo + ((hi - lo) * k) / 160; return [x, curve(shape, x) / (shape === 'normal' ? 2 * whole : whole)]; });
    // ten classes of one chance each, for the chi-square: the running area of the curve on a fine grid
    const cuts: number[] = [];
    const span = 12;
    for (let k = 0, sum = 0; k < 120000 && cuts.length < 9; k++) {
      sum += (curve(shape, ((k + 0.5) / 120000) * span) * span) / 120000 / whole;
      if (sum >= (cuts.length + 1) / 10) cuts.push(((k + 1) / 120000) * span);
    }
    const classes = new Array<number>(10).fill(0);
    let done = 0;
    let first = 0;
    let second = 0;
    let chi = 0;
    for (let f = 1; f <= FRAMES; f++) {
      const end = Math.round(draws * (f / FRAMES) ** 2);
      for (; done < end; done++) {
        const x = draw(table, () => ops.rnd(), tries, (a, y, how) => {
          pts.push([Math.min(a, reach), y]);
          tones.push(TONES[how]);
        });
        if (pts.length > 4 * KEPT) { pts.splice(0, pts.length - KEPT); tones.splice(0, tones.length - KEPT); }
        first += x;
        second += x * x;
        const b = Math.floor(((x - lo) / (hi - lo)) * BINS);
        if (b >= 0 && b < BINS) bins[b]++;
        const c = cuts.findIndex((v) => Math.abs(x) < v);
        classes[c < 0 ? 9 : c]++;
      }
      if (!done) continue;
      const all = tries.inside + tries.edge + tries.missed + tries.tail;
      const asked = tries.edge + tries.missed;
      chi = classes.reduce((s, c) => s + (c - done / 10) ** 2 / (done / 10), 0) / 9;
      ops.point('counted', all, tries.inside / all);
      ops.point('by the ends of the layers', all, share);
      ops.frame([
        { kind: 'plot', title: 'layers, and last tries', x: [0, reach], y: [0, 1.02], lines: [...stairs, { pts: line, tone: 0.75, weight: 2 }], dots: [{ pts: pts.slice(-KEPT), tones: tones.slice(-KEPT), size: 3, alpha: 0.8 }] },
        { kind: 'hist', title: 'draws, and the curve', lo, hi, bins: [...bins], tone: 0.45, density },
      ], [
        { label: 'Numbers drawn', value: fmt(done) },
        { label: 'Decided by the place alone', value: pct(tries.inside / all, 2) },
        { label: 'By the ends of the layers', value: pct(share, 2) },
        { label: 'Looks at the curve for a number', value: fmt(asked / done, 4) },
        { label: 'Tries for a number', value: fmt(all / done, 4) },
        { label: 'Layers over curve, by area', value: fmt((layers * area) / whole, 4) },
        { label: 'Chi-square per degree of freedom', value: fmt(chi, 3) },
      ]);
      yield;
    }
    const mean = first / done;
    return { tries, table, mean, variance: second / done - mean * mean, chi };
  },
};
