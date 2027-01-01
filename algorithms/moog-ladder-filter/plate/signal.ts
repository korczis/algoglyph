// Tones through a Moog ladder: what comes out of each is measured and held against the law of four stages in a
// loop. Beside it a sawtooth goes through the same ladder while its cut-off falls, as a synthesizer plays it.
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const RATE = 48000;
const TONES = 48;
/** Samples of the sawtooth shown, and of one of its periods. */
const SHOWN = 1440;
const PERIOD = 240;
const FLOOR = -80;

/** The ladder over a signal; `pull` may differ from sample to sample. */
export function ladder(x: ArrayLike<number>, pull: (n: number) => number, resonance: number, meter?: Meter): Float64Array {
  const out = new Float64Array(x.length);
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  let g = NaN;
  let share = 0;
  let rest = 0;
  let loop = 0;
  for (let n = 0; n < x.length; n++) {
    const now = pull(n);
    if (now !== g) {
      g = now;
      rest = 1 / (1 + g);
      share = g * rest;
      loop = 1 / (1 + resonance * share ** 4);
    }
    const brings = rest * (d + share * (c + share * (b + share * a)));
    let half = share * ((x[n] - resonance * brings) * loop - a);
    let v = a + half;
    a = v + half;
    half = share * (v - b);
    v = b + half;
    b = v + half;
    half = share * (v - c);
    v = c + half;
    c = v + half;
    half = share * (v - d);
    v = d + half;
    d = v + half;
    out[n] = v;
  }
  meter?.add(MUL, 10 * x.length);
  return out;
}

/** The law: how strong a tone at f comes out, for a cut-off at c, both in cycles a sample. */
export function gain(f: number, c: number, resonance: number): number {
  const w = Math.tan(Math.PI * f) / Math.tan(Math.PI * c);
  return 1 / Math.hypot(1 - 6 * w * w + w ** 4 + resonance, 4 * w * (1 - w * w));
}

/** After how many samples no more than a millionth of the start is left in the ladder. */
export function settled(c: number, resonance: number): number {
  const g = Math.tan(Math.PI * c);
  // the poles lie on a circle about -1; the slowest to die is the one nearest to singing
  const far = (g * resonance ** 0.25) / Math.SQRT2;
  const kept = Math.max(...[1, -1].map((side) => Math.sqrt(((1 - g + side * far) ** 2 + far ** 2) / ((1 + g - side * far) ** 2 + far ** 2))));
  // four stages alike forget one after another, so the start dies away slower than one stage alone would let it
  let n = Math.ceil(14 / -Math.log(kept));
  while (kept ** n * (1 + (n * (1 - kept)) / kept) ** 3 > 1e-7) n += 1 + (n >> 5);
  return n;
}

/** The same, measured: the tone and its quarter turn go through, and the pair's size is read once settled. */
export function heard(f: number, c: number, resonance: number, meter?: Meter): number {
  const g = Math.tan(Math.PI * c);
  const n = settled(c, resonance);
  const last = (turn: number): number => {
    const tone = new Float64Array(n);
    for (let k = 0; k < n; k++) tone[k] = Math.cos(2 * Math.PI * f * k - turn);
    return ladder(tone, () => g, resonance, meter)[n - 1];
  };
  return Math.hypot(last(0), last(Math.PI / 2));
}

const dB = (v: number): number => Math.max(FLOOR, 20 * Math.log10(v));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'cutoff', label: 'Cut-off (Hz)', min: 500, max: 8000, step: 50, value: 1000 },
    { kind: 'range', key: 'resonance', label: 'Resonance', min: 0, max: 3.9, step: 0.1, value: 3 },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const cutoff = Number(params.cutoff);
    const c = cutoff / RATE;
    const resonance = Number(params.resonance);
    const peak = heard(c, c, resonance, meter);
    const still = ladder(new Float64Array(settled(c, resonance)).fill(1), () => Math.tan(Math.PI * c), resonance, meter).at(-1)!;
    yield null;
    // the cut-off falls from three octaves above, or as far up as there is room, to where it was set
    const above = Math.min(8, 20000 / cutoff);
    const pulls = Float64Array.from({ length: SHOWN }, (_, n) => Math.tan(Math.PI * c * above ** (1 - n / (SHOWN - 1))));
    const saw = Float64Array.from({ length: SHOWN }, (_, n) => 1 - (2 * (n % PERIOD)) / PERIOD);
    const played = ladder(saw, (n) => pulls[n], resonance, meter);
    const loud = played.reduce((m, v) => Math.max(m, Math.abs(v)), 1) * 1.1;
    // octaves from the cut-off, up to just below half the rate
    const high = Math.min(4, Math.log2(0.495 / c));
    const place = (o: number): number => c * 2 ** o;
    const line = (r: number): number[] => Array.from({ length: 401 }, (_, i) => -4 + ((high + 4) * i) / 400).flatMap((o) => [o, dB(gain(place(o), c, r))]);
    const lines = [{ pts: line(0), tone: 0.5, alpha: 153 }, { pts: line(resonance), tone: -1, weight: 1.5 }];
    const dots: { x: number; y: number; tone: number; r: number }[] = [];
    const top = Math.max(6, dB(peak) + 6);
    let off = 0;
    for (let i = 0; i < TONES; i++) {
      const o = -4 + ((high + 4) * (i + 0.5)) / TONES;
      const got = heard(place(o), c, resonance, meter);
      off = Math.max(off, Math.abs(got - gain(place(o), c, resonance)));
      if (dB(got) > FLOOR) dots.push({ x: o, y: dB(got), tone: 0.75, r: 2.5 });
      const upto = Math.ceil((SHOWN * (i + 1)) / TONES);
      const wave = (s: Float64Array, to: number): number[] => Array.from(s.subarray(0, to)).flatMap((v, n) => [(1000 * n) / RATE, v]);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the gain, and without resonance', range: [-4, 4, FLOOR, top], xLabel: 'octaves from the cut-off', yLabel: 'dB', lines, dots: [...dots] },
          { kind: 'xy', title: 'a sawtooth as the cut-off falls', range: [0, (1000 * SHOWN) / RATE, -loud, loud], xLabel: 'ms', yLabel: '', lines: [{ pts: wave(saw, SHOWN), tone: -1, alpha: 102 }, { pts: wave(played, upto), tone: 0.75, weight: 1.5 }] },
        ],
        stats: [
          { label: 'A tone at the cut-off (measured)', value: `${peak.toFixed(4)} times` },
          { label: 'One over 4 less the resonance', value: `${(1 / (4 - resonance)).toFixed(4)} times` },
          { label: 'A constant (measured)', value: `${still.toFixed(4)} times` },
          { label: 'One over 1 and the resonance', value: `${(1 / (1 + resonance)).toFixed(4)} times` },
          { label: 'An octave above the cut-off', value: `${(20 * Math.log10(gain(Math.min(2 * c, 0.495), c, resonance))).toFixed(1)} dB` },
          { label: 'Largest miss of a tone', value: off.toFixed(5) },
          { label: 'Cut-off', value: fmtHz(cutoff) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The gain for more and more resonance', x: { label: 'octaves from the cut-off' }, y: { label: 'gain (dB)' },
          series: [0, 1, 2, 3, 3.9].map((r) => ({ name: `resonance ${r}`, points: Array.from({ length: 81 }, (_, j): [number, number] => { const at = -4 + ((high + 4) * j) / 80; return [at, dB(gain(place(at), c, r))]; }) })) },
      };
    }
  },
};
