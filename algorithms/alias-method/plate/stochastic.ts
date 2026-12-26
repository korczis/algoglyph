// A loaded die thrown many times by its alias table: the table as columns of two shades, and how often every
// side came up against its weight. The table is also asked what it draws from every part of the line, and
// the work of a throw is counted beside that of a walk along the running sums.
import { num, str } from '../../../src/core/plate';
import { fmt, pct } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel, StochasticOps } from '../../../src/engines/stochastic/trace';

export interface Table { keep: Float64Array; alias: Int32Array }

/** Vose's construction: every poor column topped up by one rich entry, in linear time. */
export function build(weights: ArrayLike<number>): Table {
  const n = weights.length;
  const sum = Array.from(weights).reduce((s, w) => s + w, 0);
  const left = Float64Array.from(weights, (w) => (w * n) / sum);
  const keep = new Float64Array(n).fill(1);
  const alias = Int32Array.from({ length: n }, (_, i) => i);
  const poor: number[] = [];
  const rich: number[] = [];
  left.forEach((v, i) => (v < 1 ? poor : rich).push(i));
  while (poor.length && rich.length) {
    const s = poor.pop()!;
    const l = rich[rich.length - 1];
    keep[s] = left[s];
    alias[s] = l;
    left[l] -= 1 - left[s];
    if (left[l] < 1) poor.push(rich.pop()!);
  }
  return { keep, alias };
}

/** One throw: one number, one column, one comparison. */
export function draw({ keep, alias }: Table, u: number): number {
  const place = u * keep.length;
  const i = Math.floor(place);
  return place - i < keep[i] ? i : alias[i];
}

/** What the table gives every entry, as a share of the line from 0 to 1. */
export function given({ keep, alias }: Table): Float64Array {
  const out = new Float64Array(keep.length);
  keep.forEach((k, i) => { out[i] += k / keep.length; out[alias[i]] += (1 - k) / keep.length; });
  return out;
}

const FRAMES = 60;
const ROWS = 60;

function weightsOf(shape: string, n: number, ops: StochasticOps): number[] {
  if (shape === 'rank') return Array.from({ length: n }, (_, i) => 1 / (i + 1));
  if (shape === 'dice') return Array.from({ length: n }, (_, i) => Math.min(i + 1, n - i));
  return Array.from({ length: n }, () => ops.rnd());
}

export interface AliasResult { counts: number[]; share: number[]; table: Table; chi: number }

export const kernel: StochasticKernel<AliasResult> = {
  params: [
    { kind: 'range', key: 'sides', label: 'Sides', min: 2, max: 24, step: 1, value: 11, rebuild: true },
    { kind: 'select', key: 'shape', label: 'Weights', value: 'dice', options: [{ value: 'dice', label: 'the sum of two dice' }, { value: 'rank', label: 'one over the rank' }, { value: 'chance', label: 'at random' }], rebuild: true },
    { kind: 'range', key: 'throws', label: 'Throws', min: 1000, max: 50000, step: 1000, value: 20000, rebuild: true },
  ],
  chart: { title: 'Largest gap between a side’s share and its weight', x: { label: 'throws', log: true }, y: { label: 'gap', log: true } },
  *run(ops, cfg) {
    const n = Math.round(num(cfg, 'sides'));
    const throws = num(cfg, 'throws');
    const weights = weightsOf(str(cfg, 'shape'), n, ops);
    const sum = weights.reduce((s, w) => s + w, 0);
    const share = weights.map((w) => w / sum);
    const table = build(weights);
    const worst = given(table).reduce((m, v, i) => Math.max(m, Math.abs(v - share[i])), 0);
    const field = { w: n * 8, h: ROWS, values: new Float64Array(n * 8 * ROWS) };
    for (let j = 0; j < ROWS; j++) for (let c = 0; c < field.w; c++) {
      const i = Math.floor(c / 8);
      field.values[j * field.w + c] = ((j + 0.5) / ROWS < table.keep[i] ? i : table.alias[i]) / Math.max(1, n - 1);
    }
    const counts = new Array<number>(n).fill(0);
    let walked = 0;
    let done = 0;
    let chi = 0;
    for (let f = 1; f <= FRAMES; f++) {
      const end = Math.round(throws * (f / FRAMES) ** 2);
      for (; done < end; done++) {
        const side = draw(table, ops.rnd());
        counts[side]++;
        walked += side + 1;
      }
      if (!done) continue;
      const gap = share.reduce((m, p, i) => Math.max(m, Math.abs(counts[i] / done - p)), 0);
      chi = share.reduce((s, p, i) => s + (p > 0 ? (counts[i] - done * p) ** 2 / (done * p) : 0), 0) / (n - 1);
      if (gap > 0) ops.point('largest gap', done, gap);
      ops.point('one standard error of the heaviest side', done, Math.sqrt(Math.max(...share) * (1 - Math.max(...share)) / done));
      ops.frame([
        { kind: 'plot', title: 'the table: a column for every side, its own part below and the alias above', x: [0, n], y: [0, 1], field, marks: Array.from({ length: n - 1 }, (_, i) => ({ x: i + 1, tone: -1 })) },
        { kind: 'bars', title: 'how often every side came up, and its weight as a tick', x: [0, Math.max(...share) * 1.25], rows: share.map((p, i) => ({ label: String(i + 1), lo: 0, hi: counts[i] / done, tone: i / Math.max(1, n - 1), mark: p })) },
      ], [
        { label: 'Throws', value: fmt(done) },
        { label: 'Largest error of the table itself', value: worst.toExponential(1) },
        { label: 'Largest gap in the throws', value: pct(gap, 2) },
        { label: 'Chi-square per degree of freedom', value: fmt(chi, 3) },
        { label: 'Comparisons a throw, by the table', value: '1' },
        { label: 'By a walk along the running sums', value: fmt(walked / done, 2) },
      ]);
      yield;
    }
    return { counts, share, table, chi };
  },
};
