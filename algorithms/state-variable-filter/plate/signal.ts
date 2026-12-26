// Tones through a state-variable filter, all three outputs measured at once and held against the three curves the
// pull and the damping give. Then the hard test: the filter is struck once and the frequency is thrown to a new
// place in every sample, while the energy in the two integrators is watched.
import { mulberry32 } from '../../../src/engines/signal/input';
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const TONES = 48;
const WILD = 4000;

export interface Split { low: Float64Array; band: Float64Array; high: Float64Array; energy: Float64Array }

/** The filter over a signal; `pull` may differ from sample to sample. */
export function split(x: ArrayLike<number>, pull: (n: number) => number, damping: number, meter?: Meter): Split {
  const make = (): Float64Array => new Float64Array(x.length);
  const out: Split = { low: make(), band: make(), high: make(), energy: make() };
  let first = 0;
  let second = 0;
  for (let n = 0; n < x.length; n++) {
    const g = pull(n);
    const high = (x[n] - (g + damping) * first - second) / (1 + g * (g + damping));
    const band = first + g * high;
    const low = second + g * band;
    first = band + g * high;
    second = low + g * band;
    out.low[n] = low;
    out.band[n] = band;
    out.high[n] = high;
    out.energy[n] = first * first + second * second;
  }
  meter?.add(MUL, 6 * x.length);
  return out;
}

/** How strong a tone at `f`, a share of the rate, comes out of low, band and high. */
export function curves(f: number, pull: number, damping: number): [number, number, number] {
  const w = Math.tan(Math.PI * f) / pull;
  const size = Math.hypot(1 - w * w, damping * w);
  return [1 / size, w / size, (w * w) / size];
}

/** The same, measured: a tone and its quarter turn go through, and the pair's size is read once settled. */
export function heard(f: number, pull: number, damping: number, meter?: Meter): [number, number, number] {
  // how much is left after one sample of the slower of the two ways the loop forgets
  const apart = damping * damping - 4;
  const kept = apart < 0
    ? Math.sqrt((1 - pull * damping + pull * pull) / (1 + pull * damping + pull * pull))
    : Math.max(...[1, -1].map((side) => (pull * (damping + side * Math.sqrt(apart))) / 2).map((p) => Math.abs(1 - p) / (1 + p)));
  const n = Math.ceil(14 / -Math.log(Math.min(kept, 0.9999))) + 20;
  const tone = (turn: number): Split => split(Float64Array.from({ length: n }, (_, k) => Math.cos(2 * Math.PI * f * k - turn)), () => pull, damping, meter);
  const [c, s] = [tone(0), tone(Math.PI / 2)];
  const size = (k: 'low' | 'band' | 'high'): number => Math.hypot(c[k][n - 1], s[k][n - 1]);
  return [size('low'), size('band'), size('high')];
}

const db = (v: number): number => 20 * Math.log10(Math.max(v, 1e-4));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'at', label: 'Frequency (share of the rate)', min: 0.01, max: 0.45, step: 0.005, value: 0.1 },
    { kind: 'range', key: 'resonance', label: 'Resonance', min: 0.5, max: 10, step: 0.1, value: 3 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const at = Number(params.at);
    const damping = 1 / Number(params.resonance);
    const pull = Math.tan(Math.PI * at);
    const peak = heard(at, pull, damping, meter);
    yield null;
    const rnd = mulberry32(seed);
    const thrown = Float64Array.from({ length: WILD }, () => Math.tan(Math.PI * (0.001 + 0.49 * rnd())));
    // struck through a wide open filter, then left alone
    const wild = split(Float64Array.from({ length: WILD }, (_, n) => (n ? 0 : 1)), (n) => (n ? thrown[n] : 1), damping / 50, meter).energy;
    let grew = 0;
    for (let n = 1; n < WILD; n++) grew = Math.max(grew, wild[n] / wild[n - 1]);
    const line = (k: number): number[] => Array.from({ length: 481 }, (_, i) => 0.002 + (i * 0.49) / 480).flatMap((f) => [f, Math.max(-50, db(curves(f, pull, damping)[k]))]);
    const tones = [0.4, 0.75, 0.1];
    const lines = [0, 1, 2].map((k) => ({ pts: line(k), tone: tones[k], weight: 1.5 }));
    const dots: { x: number; y: number; tone: number; r: number }[] = [];
    const top = Math.max(6, db(1 / damping) + 6);
    let off = 0;
    for (let i = 0; i < TONES; i++) {
      const f = (i + 0.5) / (2 * TONES);
      const law = curves(f, pull, damping);
      heard(f, pull, damping, meter).forEach((v, k) => {
        off = Math.max(off, Math.abs(v - law[k]));
        if (db(v) > -50) dots.push({ x: f, y: db(v), tone: tones[k], r: 2.5 });
      });
      const upto = Math.ceil((WILD * (i + 1)) / TONES);
      const fall: number[] = [];
      for (let n = 0; n < upto; n += 10) fall.push(n, Math.max(-80, 10 * Math.log10(Math.max(wild[n] / wild[0], 1e-9))));
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'low, band and high: the curves and the tones as measured', range: [0, 0.5, -50, top], xLabel: 'share of the rate', yLabel: 'dB', lines, dots: [...dots] },
          { kind: 'xy', title: 'struck once, the frequency thrown about in every sample: the energy held', range: [0, WILD, -80, 5], xLabel: 'samples', yLabel: 'dB', lines: [{ pts: [0, 0, WILD, 0], tone: -1, alpha: 0.4 }, { pts: fall, tone: 0.4, weight: 1.5 }] },
        ],
        stats: [
          { label: 'Band at its frequency (measured)', value: `${peak[1].toFixed(3)} times` },
          { label: 'Resonance', value: `${(1 / damping).toFixed(3)} times` },
          { label: 'Low and high there', value: `${peak[0].toFixed(3)} and ${peak[2].toFixed(3)} times` },
          { label: 'Largest miss of a tone', value: off.toFixed(5) },
          { label: 'Largest growth of the energy, frequency thrown about', value: `${grew.toFixed(6)} times` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Low, band and high', x: { label: 'share of the rate' }, y: { label: 'dB' },
          series: ['low', 'band', 'high'].map((name, k) => ({ name, points: Array.from({ length: 121 }, (_, j): [number, number] => { const g = 0.004 + (j * 0.49) / 121; return [g, Math.max(-60, db(curves(g, pull, damping)[k]))]; }) })) },
      };
    }
  },
};
