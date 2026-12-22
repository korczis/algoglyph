// Does a union of intervals cover a window, drawn one arrival at a time. The intervals of a seeded
// request stand in rows by arrival order over the window [0, 100]; the top bar is the covered
// prefix [lo, reach]. An interval is dark once the prefix holds it (behind, extending or absorbed)
// and light while it waits past the reach. Each step is one arrival: what it did, what the prefix
// absorbed, and the answer. The chart follows the reach and the waiting list over the arrivals.
import { type Layer, type NumericKernel, type NumericRun, type XY } from '../../../src/engines/numeric/trace';

export const LO = 0;
export const HI = 100;

export type Action = 'behind' | 'extends' | 'waits';
export interface Row { a: number; b: number; action: Action; before: number; reach: number; absorbed: [number, number][]; waiting: number; covered: boolean }

/** The package's online prefix: one row per arrival, the waiting list ordered by start. */
export function cover(lo: number, hi: number, intervals: [number, number][]): Row[] {
  let reach = lo;
  const waiting: [number, number][] = [];
  return intervals.map(([a, b]) => {
    const before = reach;
    const action: Action = b <= reach ? 'behind' : a <= reach ? 'extends' : 'waits';
    if (action === 'extends') reach = b;
    if (action === 'waits') {
      const at = waiting.findIndex((w) => w[0] >= a);
      if (at >= 0 && waiting[at][0] === a) waiting[at][1] = Math.max(waiting[at][1], b);
      else waiting.splice(at < 0 ? waiting.length : at, 0, [a, b]);
    }
    const absorbed: [number, number][] = [];
    while (waiting.length && waiting[0][0] <= reach) {
      const w = waiting.shift()!;
      absorbed.push(w);
      reach = Math.max(reach, w[1]);
    }
    return { a, b, action, before, reach, absorbed, waiting: waiting.length, covered: reach >= hi };
  });
}

/** A seeded mulberry32 stream: the same seed, the same request. */
function stream(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The request the plate shows: `count` intervals that chain across the window with overlaps,
 * shuffled into the order of arrival the `order` seed gives; with `gap` on, the chain breaks once
 * in the middle.
 */
export function requestOf(params: Record<string, unknown>): [number, number][] {
  const count = Math.min(24, Math.max(2, Math.round(Number(params.count ?? 10))));
  const rnd = stream(Math.round(Number(params.order ?? 7)));
  const gap = Number(params.gap ?? 0) >= 1;
  const cuts = [LO, ...Array.from({ length: count - 1 }, (_, k) => Math.round(((k + 1) * (HI - LO)) / count)), HI];
  const out: [number, number][] = cuts.slice(0, -1).map((c, k) => [Math.max(LO - 4, c - Math.floor(rnd() * 4)), cuts[k + 1] + (k === count - 1 ? Math.floor(rnd() * 4) : 0)]);
  if (gap) { const k = Math.floor(count / 2); out[k] = [out[k][0] + 2, out[k][1]]; out[k - 1] = [out[k - 1][0], Math.min(out[k - 1][1], out[k][0] - 1)]; }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

export const kernel: NumericKernel = {
  params: [
    { kind: 'range', key: 'count', label: 'Intervals', min: 2, max: 24, step: 1, value: 10, rebuild: true },
    { kind: 'range', key: 'order', label: 'Order of arrival (a seed)', min: 1, max: 60, step: 1, value: 7, rebuild: true },
    { kind: 'range', key: 'gap', label: 'Leave a gap (0 or 1)', min: 0, max: 1, step: 1, value: 0, rebuild: true },
  ],
  aspect: 16 / 9,
  run({ params }): NumericRun {
    const ivs = requestOf(params);
    const rows = cover(LO, HI, ivs);
    const n = ivs.length;
    const steps = rows.map((r, k) => {
      // an arrived interval still waits exactly while it starts past the reach
      const bars: [number, number, number, number, number][] = ivs.slice(0, k + 1).map(([a, b], i) =>
        [a, n - i, Math.max(0.4, b - a), 0.7, a > r.reach ? 0.25 : i === k ? 0.95 : 0.7]);
      const layers: Layer[] = [
        { kind: 'rects', rects: [[LO, n + 1.2, HI - LO, 0.6, 0.15]], alpha: 0.6 },
        { kind: 'rects', rects: [[LO, n + 1.2, Math.max(0, Math.min(r.reach, HI + 4) - LO), 0.6, r.covered ? 0.95 : 0.6]] },
        { kind: 'rects', rects: bars, alpha: 0.8 },
        { kind: 'text', x: Math.min(r.reach, HI), y: n + 2.1, text: `reach ${r.reach}${r.covered ? ': covered' : ''}`, align: r.reach > 70 ? 'right' : 'left' },
      ];
      const absorbed = r.absorbed.map(([a, b]) => `[${a}, ${b}]`).join(' ') || 'none';
      return {
        layers,
        stats: [
          { label: 'Arrival', value: `${k + 1} of ${n}: [${r.a}, ${r.b}]` },
          { label: 'Against the reach', value: `${r.action}: ${r.action === 'behind' ? `it ends within [${LO}, ${r.before}]` : r.action === 'extends' ? `it starts within the prefix and moves the reach from ${r.before} to ${r.b}` : `it starts past ${r.before} and waits`}` },
          { label: 'Absorbed', value: absorbed },
          { label: 'Waiting', value: String(r.waiting) },
          { label: 'Covers [0, 100]', value: r.covered ? 'yes' : 'not yet' },
        ],
      };
    });
    const reach: XY[] = rows.map((r, k) => [k + 1, r.reach]);
    const waiting: XY[] = rows.map((r, k) => [k + 1, r.waiting]);
    return {
      panels: [{ title: 'The window [0, 100]: the covered prefix on top, one row per arrival (light: waiting)', x: [LO - 6, HI + 6], y: [0, n + 2.6] }],
      steps,
      chart: {
        title: 'The reach and the waiting list, arrival by arrival', x: { label: 'arrival' },
        y: { label: 'reach / intervals waiting' },
        series: [{ name: 'reach', points: reach, step: true }, { name: 'waiting', points: waiting, step: true }],
      },
    };
  },
};
