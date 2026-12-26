// The Goertzel algorithm on a tone in noise: the recursion read sample by sample, what it answers
// held against the transform summed by its definition, and its multiplications against an FFT's.
import { str } from '../../../src/core/plate';
import { mulberry32, addNoise, readerInput, readerSeries, tones } from '../../../src/engines/signal/input';
import { fmtHz, fmtInt, Meter, MUL, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { amplitude, argmax, fft, toDb, windowOf } from '../../../src/kernels/signal/_fft';

const FS = 8000;
const VIEWS = 24;
/** Half the width of the sweep the chart draws, in bins, and its step. */
const REACH = 5;
const FINE = 0.125;

/** The two values the recursion carries. */
export interface State { s1: number; s2: number }

/** One sample: one multiplication. */
export function step(s: State, c: number, x: number, meter?: Meter): number {
  const s0 = x + c * s.s1 - s.s2;
  s.s2 = s.s1;
  s.s1 = s0;
  meter?.add(MUL);
  return s0;
}

/** |X(ω)|² off the last two values: four multiplications. */
export function powerOf(s: State, c: number, meter?: Meter): number {
  meter?.add(MUL, 4);
  return Math.max(s.s1 * s.s1 + s.s2 * s.s2 - c * s.s1 * s.s2, 0);
}

/** |X(ω)|² of x at w radians a sample, by the recursion. */
export function goertzel(x: ArrayLike<number>, w: number, meter?: Meter): number {
  const c = 2 * Math.cos(w);
  const s: State = { s1: 0, s2: 0 };
  for (let n = 0; n < x.length; n++) step(s, c, x[n], meter);
  return powerOf(s, c, meter);
}

/** The same by the definition, Σ x[n]·e^(−jωn), a sine and a cosine for every sample. */
export function direct(x: ArrayLike<number>, w: number, upto = x.length): number {
  let re = 0;
  let im = 0;
  for (let n = 0; n < upto; n++) { re += x[n] * Math.cos(w * n); im -= x[n] * Math.sin(w * n); }
  return re * re + im * im;
}

/** What a block of n samples answers `off` bins from a unit tone: the Dirichlet kernel. */
export function dirichlet(off: number, n: number): number {
  const a = Math.PI * off;
  return Math.abs(Math.sin(a / n)) < 1e-12 ? 1 : Math.abs(Math.sin(a) / (n * Math.sin(a / n)));
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  // the lab asks one frequency, an eighth of the rate: the recursion over the shared signal
  lab(x, _fs, meter) {
    const c = 2 * Math.cos(Math.PI / 4);
    const s: State = { s1: 0, s2: 0 };
    const states = Float64Array.from(x, (v) => step(s, c, v, meter));
    const share = (2 * powerOf(s, c, meter)) / (x.length * x.reduce((e, v) => e + v * v, 0) || 1);
    return { kind: 'wave', title: `fs/8 holds ${(100 * share).toFixed(2)} % of the energy`, series: [{ name: 's[n]', y: states, tone: 0.75 }] };
  },
  params: [
    { kind: 'range', key: 'off', label: 'Asked frequency, bins from the tone', min: -4, max: 4, step: 0.25, value: 0 },
    { kind: 'range', key: 'snr', label: 'Tone over noise (dB)', min: -20, max: 40, step: 5, value: 10 },
    { kind: 'select', key: 'n', label: 'Block length N', value: '256',
      options: ['64', '128', '256', '512'].map((v) => ({ value: v, label: `${v} samples` })) },
    { kind: 'select', key: 'signal', label: 'Signal', value: 'tone', options: [
      { value: 'tone', label: 'A tone in noise' }] },
  ],
  *run(params, seed, meter, data): Generator<View | null> {
    const n = Number(str(params, 'n'));
    const off = Number(params.off);
    const yours = readerSeries(params, 'signal', data);
    const rnd = mulberry32(seed);
    const fs = yours ? n : FS;
    let k0 = Math.round(n * (0.1 + 0.25 * rnd()));
    const x = yours ? Float64Array.from({ length: n }, (_, i) => yours[i] ?? 0)
      : addNoise(tones(n, fs, [{ f: (k0 * fs) / n, a: 1, ph: rnd() * 2 * Math.PI }]), rnd, Number(params.snr));
    const bins = amplitude(x, windowOf('rect', n), n);
    // a reader's series has no known tone: its strongest bin, the constant part aside, stands for one
    if (yours) k0 = argmax(bins, 1);
    const spectrum = toDb(bins, -80);
    const asked = Math.min(n / 2 - 0.25, Math.max(0.25, k0 + off));
    const w = (2 * Math.PI * asked) / n;
    const c = 2 * Math.cos(w);
    const whole = new Meter();
    fft(Float64Array.from(x), new Float64Array(n), whole);
    yield null;

    const sweep: [number, number][] = [];
    const law: [number, number][] = [];
    const peak = yours ? bins[k0] : 1;
    for (let o = -REACH; o <= REACH; o += FINE) {
      if (k0 + o <= 0 || k0 + o >= n / 2) continue;
      sweep.push([o, (2 * Math.sqrt(goertzel(x, (2 * Math.PI * (k0 + o)) / n))) / n]);
      law.push([o, peak * dirichlet(o, n)]);
    }
    yield null;

    const s: State = { s1: 0, s2: 0 };
    const states = new Float64Array(n);
    let energy = 0;
    let read = 0;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((n * v) / VIEWS);
      for (; read < upto; read++) {
        states[read] = step(s, c, x[read], meter);
        energy += x[read] * x[read];
      }
      // only the last view's reading belongs to the run; the earlier ones are the plate looking in
      const power = powerOf(s, c, v === VIEWS ? meter : undefined);
      const sum = direct(x, w, upto);
      const amp = (2 * Math.sqrt(power)) / upto;
      yield {
        layout: [[0, 1], [2]],
        panels: [
          { kind: 'wave', title: `${n} samples at ${fmtHz(fs)}`, upto, series: [{ name: 'x[n]', y: x, tone: -1 }] },
          { kind: 'wave', title: 's[n] = x[n] + c·s[n−1] − s[n−2]', upto, series: [{ name: 's[n]', y: states, tone: 0.75 }] },
          { kind: 'spectrum', title: 'Every bin of the block, by an FFT; the recursion answers one frequency', fmax: fs / 2, floor: -80, ceil: 5,
            series: [{ name: 'DFT bins', y: spectrum, tone: 0.4, stems: true }],
            marks: [{ at: (asked * fs) / n, label: 'asked' }] },
        ],
        stats: [
          ...(yours ? [readerInput(yours, fs, Math.min(n, yours.length))] : []),
          { label: 'Samples read', value: `${upto} of ${n}` },
          { label: 'Asked frequency', value: `${fmtHz((asked * fs) / n)}, bin ${asked.toFixed(2)}` },
          { label: 'Power by the recursion', value: power.toPrecision(8) },
          { label: 'Power by the definition', value: sum.toPrecision(8) },
          { label: 'Gap of the two, as a part of N·Σx²', value: (Math.abs(power - sum) / (upto * energy || 1)).toExponential(1) },
          { label: 'Amplitude at the asked frequency', value: amp.toFixed(4) },
          { label: 'Amplitude a tone alone would give', value: yours ? 'no reference on your data' : dirichlet(asked - k0, n).toFixed(4) },
          { label: 'Share of the block’s energy', value: ((2 * power) / (upto * energy || 1)).toFixed(4) },
          { label: 'Multiplications of an FFT of the block', value: fmtInt(whole.get(MUL)) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Amplitude the recursion answers around the tone', x: { label: 'asked frequency (bins from the tone)' }, y: { label: 'amplitude' },
          series: [{ name: 'recursion', points: sweep }, { name: 'a tone alone', points: law }] },
      };
    }
  },
};
