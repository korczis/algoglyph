// Noise that grows loud half way, with targets in both halves. The threshold follows the noise; a fixed one,
// right for the quiet half, is drawn for comparison and drowns in the loud half. The rate of false alarms is
// counted over many more cells of steady noise.
import { mulberry32 } from '../../../src/engines/signal/input';
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const SHOWN = 240;
/** The cells the false alarms are counted over, a part to a frame: all at once would hold the page. */
const PARTS = 8;
const PART = 50000;
const VIEWS = 40;
/** The targets' cells: far enough apart not to stand among each other's neighbours. */
const TARGETS = [40, 100, 170, 220];

/** The threshold of every cell. The sums slide: one power comes and one goes at each side. */
export function thresholds(x: Float64Array, guard: number, train: number, rate: number, meter?: Meter): Float64Array {
  const factors = Float64Array.from({ length: 2 * train + 1 }, (_, m) => (m ? rate ** (-1 / m) - 1 : 0));
  const upto = new Float64Array(x.length + 1);
  for (let n = 0; n < x.length; n++) upto[n + 1] = upto[n] + x[n];
  const at = (n: number): number => Math.max(0, Math.min(x.length, n));
  meter?.add(MUL, x.length);
  return Float64Array.from(x, (_, n) => {
    const [a, b, c, d] = [at(n - guard - train), at(n - guard), at(n + guard + 1), at(n + guard + 1 + train)];
    return factors[b - a + d - c] * (upto[b] - upto[a] + upto[d] - upto[c]);
  });
}

const db = (v: number): number => 10 * Math.log10(Math.max(v, 1e-6));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'select', key: 'rate', label: 'False alarms', value: '0.001', options: [{ value: '0.05', label: '50 in a thousand' }, { value: '0.01', label: '10 in a thousand' }, { value: '0.001', label: '1 in a thousand' }] },
    { kind: 'range', key: 'train', label: 'Neighbours to a side', min: 2, max: 32, step: 1, value: 12 },
    { kind: 'range', key: 'guard', label: 'Guard cells to a side', min: 0, max: 6, step: 1, value: 2 },
    { kind: 'range', key: 'step', label: 'The noise grows by (dB)', min: 0, max: 30, step: 1, value: 15 },
    { kind: 'range', key: 'target', label: 'Targets over the noise (dB)', min: 5, max: 30, step: 1, value: 18 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const [rate, train, guard, step, target] = ['rate', 'train', 'guard', 'step', 'target'].map((k) => Number(params[k]));
    const rnd = mulberry32(seed);
    const quiet = (): number => -Math.log(1 - rnd());
    const level = (n: number): number => (n < SHOWN / 2 ? 1 : 10 ** (step / 10));
    // a target spills a tenth of its power into the cells beside it
    const spill = (n: number): number => TARGETS.reduce((s, t) => s + (n === t ? 1 : Math.abs(n - t) === 1 ? 0.1 : 0), 0) * 10 ** (target / 10);
    const x = Float64Array.from({ length: SHOWN }, (_, n) => level(n) * (quiet() + spill(n)));
    const line = thresholds(x, guard, train, rate, meter);
    const fixed = -Math.log(rate);
    yield null;
    let alarms = 0;
    for (let part = 0; part < PARTS; part++) {
      const steady = Float64Array.from({ length: PART }, quiet);
      const over = thresholds(steady, guard, train, rate);
      for (let n = 0; n < PART; n++) if (steady[n] > over[n]) alarms += 1 / (PARTS * PART);
      yield null;
    }
    const hits = [...x.keys()].filter((n) => x[n] > line[n]);
    const isTarget = (n: number): boolean => TARGETS.some((t) => Math.abs(n - t) <= 1);
    const drowned = [...x.keys()].filter((n) => x[n] > fixed && !isTarget(n)).length;
    const top = Math.max(...Array.from(x, db), ...Array.from(line, db)) + 3;
    const curve = (v: ArrayLike<number>, to: number): number[] => Array.from({ length: to }, (_, n) => [n, db(v[n])]).flat();
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.ceil((SHOWN * v) / VIEWS);
      yield {
        panels: [{
          kind: 'xy', title: 'the power of every cell, the threshold that follows it (strong) and a fixed one (level)', range: [0, SHOWN, -20, top], xLabel: 'cell', yLabel: 'dB',
          lines: [{ pts: curve(x, SHOWN), tone: -1, alpha: 179 }, { pts: [0, db(fixed), SHOWN, db(fixed)], tone: 0.4, alpha: 179 }, { pts: curve(line, upto), tone: 0.75, weight: 2 }],
          dots: hits.filter((n) => n < upto).map((n) => ({ x: n, y: db(x[n]), tone: isTarget(n) ? 0.75 : 0.1, r: 4 })),
        }],
        stats: [
          { label: 'False alarms in steady noise (measured)', value: `${(1000 * alarms).toFixed(3)} in 1000` },
          { label: 'Asked for', value: `${(1000 * rate).toFixed(3)} in 1000` },
          { label: 'Measured over asked for', value: (alarms / rate).toFixed(3) },
          { label: 'Targets found', value: `${TARGETS.filter((t) => hits.includes(t)).length} of ${TARGETS.length}` },
          { label: 'Other hits shown', value: `${hits.filter((n) => !isTarget(n)).length}` },
          { label: 'Other hits with the fixed threshold', value: `${drowned}` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'What the threshold costs over a noise known exactly', x: { label: 'neighbours in all' }, y: { label: 'dB' },
          series: [0.01, 0.001, 0.000001].map((r) => ({ name: `${r} false alarms`, points: Array.from({ length: 32 }, (_, i): [number, number] => [2 * i + 2, 10 * Math.log10(((2 * i + 2) * (r ** (-1 / (2 * i + 2)) - 1)) / -Math.log(r))]) })) },
      };
    }
  },
};
