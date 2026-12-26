// A recording with a bump and a ripple in it, filtered from its start and then from its end by a Butterworth
// low-pass. The bump comes late out of the first pass and is brought back by the second. The other readouts send a
// bump and a tone of their own through both passes.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const SIZE = 400;
const FRAMES = 40;

/** A Butterworth low-pass as a row of sections b0, b1, b2, a1, a2; `edge` is a share of the rate. */
export function flatRow(edge: number, count: number): number[][] {
  const k = Math.tan(Math.PI * edge);
  return Array.from({ length: count }, (_, i) => {
    const damping = 2 * Math.sin((Math.PI * (2 * i + 1)) / (4 * count));
    const d = 1 + damping * k + k * k;
    return [(k * k) / d, (2 * k * k) / d, (k * k) / d, (2 * (k * k - 1)) / d, (1 - damping * k + k * k) / d];
  });
}

/** One pass from the first sample to the last; `settled` starts as if the first had been there for ever. */
export function onceThrough(x: number[], row: number[][], settled: boolean, meter?: Meter): number[] {
  return row.reduce((line, [b0, b1, b2, a1, a2]) => {
    const held = settled ? line[0] / (1 + a1 + a2) : 0;
    let [one, two] = [held, held];
    meter?.add(MUL, 5 * line.length);
    return line.map((v) => {
      const fed = v - a1 * one - a2 * two;
      const y = b0 * fed + b1 * one + b2 * two;
      [two, one] = [one, fed];
      return y;
    });
  }, x);
}

/** The first pass, and the same filter over it from the end. */
export function bothWays(x: number[], row: number[][], settled: boolean, meter?: Meter): { once: number[]; both: number[] } {
  const once = onceThrough(x, row, settled, meter);
  return { once, both: onceThrough([...once].reverse(), row, settled, meter).reverse() };
}

const bump = (n: number, at: number): number => Math.exp(-(((n - at) / 14) ** 2));
const middle = (y: number[]): number => y.reduce((s, v, n) => s + n * v, 0) / y.reduce((s, v) => s + v, 0);

/** How strong the tone `f` is in the 400 samples in the middle, a whole number of its periods. */
function strength(y: number[], f: number): number {
  const from = (y.length - 400) / 2;
  let [c, s] = [0, 0];
  for (let n = from; n < from + 400; n++) {
    c += y[n] * Math.cos(2 * Math.PI * f * n);
    s += y[n] * Math.sin(2 * Math.PI * f * n);
  }
  return Math.hypot(c, s) / 200;
}

const db = (v: number): number => Math.max(-80, 20 * Math.log10(Math.max(v, 1e-9)));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'edge', label: 'Edge of the filter (share of the rate)', min: 0.02, max: 0.2, step: 0.005, value: 0.04 },
    { kind: 'range', key: 'sections', label: 'Sections', min: 1, max: 4, step: 1, value: 2 },
    { kind: 'toggle', key: 'settled', label: 'Settled at both ends', value: true },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const edge = Number(params.edge);
    const settled = Boolean(params.settled);
    const row = flatRow(edge, Number(params.sections));
    // the ripple dies out towards both ends, so the recording starts and ends at exactly one
    const x = Array.from({ length: SIZE }, (_, n) => 1 + bump(n, 200) + 0.2 * Math.sin((Math.PI * n) / (SIZE - 1)) ** 2 * Math.sin(2 * Math.PI * 0.31 * n));
    const { once, both } = bothWays(x, row, settled, meter);
    yield null;
    const alone = bothWays(Array.from({ length: 1600 }, (_, n) => bump(n, 800)), row, false, meter);
    const tone = bothWays(Array.from({ length: 1600 }, (_, n) => Math.cos(2 * Math.PI * edge * n)), row, false, meter);
    const [one, two] = [strength(tone.once, edge), strength(tone.both, edge)];
    const sag = Math.max(Math.abs(both[0] - 1), Math.abs(both[SIZE - 1] - 1));
    yield null;
    const k = Math.tan(Math.PI * edge);
    const gain = (f: number): number => 1 / Math.sqrt(1 + (Math.tan(Math.PI * f) / k) ** (4 * row.length));
    const grid = Array.from({ length: 250 }, (_, i) => i / 500);
    const pts = (y: number[], from: number, to: number): number[] => y.slice(from, to).flatMap((v, i) => [from + i, v]);
    for (let i = 1; i <= FRAMES; i++) {
      const done = Math.round((2 * SIZE * i) / FRAMES);
      const lines = [{ pts: pts(x, 0, SIZE), tone: -1, alpha: 0.5 }, { pts: pts(once, 0, Math.min(done, SIZE)), tone: 0.4, weight: 1.5 }];
      if (done > SIZE) lines.push({ pts: pts(both, 2 * SIZE - done, SIZE), tone: 0.75, weight: 2 });
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the recording (pale), after the pass from its start, and after the pass from its end', range: [0, SIZE, -0.2, 2.4], xLabel: 'sample', yLabel: 'value', lines },
          { kind: 'xy', title: 'how strongly a tone passes: once, and both ways', range: [0, 0.5, -80, 5], xLabel: 'share of the rate', yLabel: 'dB', lines: [{ pts: grid.flatMap((f) => [f, db(gain(f))]), tone: 0.4, weight: 1.5 }, { pts: grid.flatMap((f) => [f, db(gain(f) ** 2)]), tone: 0.75, weight: 2 }, { pts: [edge, -80, edge, 5], tone: -1, alpha: 0.4 }] },
        ],
        stats: [
          { label: 'A bump comes late after one pass', value: `${(middle(alone.once) - 800).toFixed(2)} samples` },
          { label: 'A bump comes late after both', value: `${Math.abs(middle(alone.both) - 800).toFixed(2)} samples` },
          { label: 'Tone at the edge after both', value: `${two.toFixed(4)} times` },
          { label: 'Square of its strength after one', value: `${(one * one).toFixed(4)} times` },
          { label: 'Largest miss at an end', value: sag.toFixed(4) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'How late one pass is, by the edge of the filter', x: { label: 'edge, share of the rate' }, y: { label: 'samples' },
          series: [1, 2, 3, 4].map((count) => ({ name: `${2 * count} poles`, points: Array.from({ length: 37 }, (_, i): [number, number] => {
            const e = 0.02 + 0.005 * i;
            return [e, flatRow(e, count).reduce((s, [b0, b1, b2, a1, a2]) => s + (b1 + 2 * b2) / (b0 + b1 + b2) - (a1 + 2 * a2) / (1 + a1 + a2), 0)];
          }) })) },
      };
    }
  },
};
