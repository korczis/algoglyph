// The notches of a phaser through one sweep of its gain. At every moment the gain is held, tones go through the
// chain and are added to themselves, and their strengths are drawn over the curve the phase of the chain gives.
// The lowest notch is then looked for by sending tones alone, not by the formula.
import { mulberry32 } from '../../../src/engines/signal/input';
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const VIEWS = 24;
const TONES = 40;

/** The gain at sample n: a triangle from `low` to `high` and back. */
export function gainAt(n: number, low: number, high: number, period: number): number {
  const p = n % period;
  return low + (2 * (high - low) * Math.min(p, period - p)) / period;
}

/** What leaves a chain of `stages` allpass stages; `gain` says the gain at every sample. */
export function chain(x: ArrayLike<number>, stages: number, gain: (n: number) => number, meter?: Meter): Float64Array {
  const kept = new Float64Array(stages);
  const y = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    const g = gain(n);
    let v = x[n];
    for (let s = 0; s < stages; s++) {
      const old = kept[s];
      kept[s] = v + g * old;
      v = old - g * kept[s];
    }
    y[n] = v;
  }
  meter?.add(MUL, 2 * stages * x.length);
  return y;
}

/** By how much one stage turns a tone at `f`, a share of the rate, in radians: from 0 to half a turn. */
export const turn = (f: number, gain: number): number => 2 * Math.atan2((1 + gain) * Math.sin(Math.PI * f), (1 - gain) * Math.cos(Math.PI * f));

/** How strong a tone comes out while the gain stands still. */
export const strength = (f: number, stages: number, gain: number, mix: number): number => Math.hypot(1 + mix * Math.cos(stages * turn(f, gain)), mix * Math.sin(stages * turn(f, gain)));

/** Where the k-th notch lies, a share of the rate; k from 0. A chain taken off has its notches a half turn on. */
export function notch(k: number, stages: number, gain: number, mix: number): number {
  const angle = ((mix >= 0 ? 2 * k + 1 : 2 * k) * Math.PI) / stages;
  return Math.atan2((1 - gain) * Math.sin(angle / 2), (1 + gain) * Math.cos(angle / 2)) / Math.PI;
}

/** The strength of a tone as measured: the tone and its quarter turn go through until the chain has settled. */
export function measured(f: number, stages: number, gain: number, mix: number, meter?: Meter): number {
  const n = 60 + Math.ceil((16 + 4 * stages) / (1 - Math.abs(gain)));
  const last = (at: number): number => {
    const x = Float64Array.from({ length: n }, (_, k) => Math.cos(2 * Math.PI * f * k - at));
    return x[n - 1] + mix * chain(x, stages, () => gain, meter)[n - 1];
  };
  return Math.hypot(last(0), last(Math.PI / 2));
}

/** The lowest notch above the constant, found by tones alone: the first dip of a coarse walk, then ever finer. */
export function findNotch(stages: number, gain: number, mix: number, meter?: Meter): { f: number; left: number } {
  const hear = (f: number): number => measured(f, stages, gain, mix, meter);
  const place = (i: number): number => i / 240;
  let i = 1;
  let [before, here] = [hear(place(0)), hear(place(1))];
  while (i < 120) {
    const next = hear(place(i + 1));
    if (here < before && here <= next) break;
    before = here;
    here = next;
    i++;
  }
  let [lo, hi] = [place(i - 1), Math.min(0.5, place(i + 1))];
  for (let k = 0; k < 30; k++) {
    const a = lo + (hi - lo) / 3;
    const b = hi - (hi - lo) / 3;
    if (hear(a) < hear(b)) hi = b; else lo = a;
  }
  const f = (lo + hi) / 2;
  return { f, left: hear(f) };
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'stages', label: 'Allpass stages', min: 2, max: 12, step: 1, value: 4 },
    { kind: 'range', key: 'low', label: 'Gain at the start', min: -0.8, max: 0.8, step: 0.05, value: 0.2 },
    { kind: 'range', key: 'high', label: 'Gain in the middle', min: -0.8, max: 0.8, step: 0.05, value: 0.8 },
    { kind: 'range', key: 'mix', label: 'Chain added', min: -1, max: 1, step: 0.05, value: 1 },
    { kind: 'range', key: 'period', label: 'One way up and down (samples)', min: 200, max: 12000, step: 200, value: 4000 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const stages = Number(params.stages);
    const low = Number(params.low);
    const high = Math.max(low, Number(params.high));
    const mix = Number(params.mix);
    const period = Number(params.period);
    // with nothing of the chain added there is no notch to look for
    const found = mix === 0 ? null : [low, high].map((g) => findNotch(stages, g, mix, meter));
    // a chain taken off cancels the constant itself; the notch looked for is the next one up
    const first = mix >= 0 ? 0 : 1;
    const law = [low, high].map((g) => notch(first, stages, g, mix));
    yield null;
    const noise = mulberry32(seed);
    const x = Float64Array.from({ length: 4 * period }, () => 2 * noise() - 1);
    const energy = (v: Float64Array): number => v.reduce((s, u) => s + u * u, 0);
    const kept = energy(chain(x, stages, (n) => gainAt(n, low, high, period), meter)) / energy(x);
    const count = mix === 0 ? 0 : mix > 0 ? Math.ceil(stages / 2) : Math.floor(stages / 2) + 1;
    const paths = Array.from({ length: count }, (_, k) => Array.from({ length: 101 }, (_, i) => [(i * period) / 100, notch(k, stages, gainAt((i * period) / 100, low, high, period), mix)]).flat());
    for (let v = 0; v <= VIEWS; v++) {
      const now = (v * period) / VIEWS;
      const g = gainAt(now, low, high, period);
      const curve = Array.from({ length: 501 }, (_, i) => [i / 1000, strength(i / 1000, stages, g, mix)]).flat();
      const dots = Array.from({ length: TONES }, (_, i) => {
        const f = (i + 0.5) / (2 * TONES);
        return { x: f, y: measured(f, stages, g, mix, meter), tone: 0.75, r: 3 };
      });
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'where the notches are through one sweep', range: [0, period, 0, 0.5], xLabel: 'samples', yLabel: 'share of the rate', lines: [...paths.map((pts) => ({ pts, tone: 0.4, weight: 1.5 })), { pts: [now, 0, now, 0.5], tone: 0.75, alpha: 0.7 }] },
          { kind: 'xy', title: 'how strong every tone comes out now, and tones as measured', range: [0, 0.5, 0, (1 + Math.abs(mix)) * 1.1], xLabel: 'share of the rate', yLabel: 'times', lines: [{ pts: curve, tone: 0.4, weight: 1.5 }], dots },
        ],
        stats: [
          { label: 'Notches', value: String(count) },
          { label: 'Lowest notch at the start (measured)', value: found ? `${found[0].f.toFixed(4)} of the rate` : 'none' },
          { label: 'By the phase, at the start', value: found ? `${law[0].toFixed(4)} of the rate` : 'none' },
          { label: 'Lowest notch in the middle (measured)', value: found ? `${found[1].f.toFixed(4)} of the rate` : 'none' },
          { label: 'By the phase, in the middle', value: found ? `${law[1].toFixed(4)} of the rate` : 'none' },
          { label: 'What is left there', value: found ? `${found[1].left.toFixed(4)} times` : 'all of it' },
          { label: 'Energy out of the moving chain', value: `${(100 * kept).toFixed(2)} %` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'How strong every tone comes out', x: { label: 'share of the rate' }, y: { label: 'times' },
          series: [low, (low + high) / 2, high].map((gain) => ({ name: `gain ${gain.toFixed(2)}`, points: Array.from({ length: 201 }, (_, i): [number, number] => [i / 400, strength(i / 400, stages, gain, mix)]) })) },
      };
    }
  },
};
