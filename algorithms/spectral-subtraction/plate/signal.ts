// A voice of a few harmonics in white noise, with a quiet start and pauses. The noise is learnt from the start
// and taken from every frame. In the pauses nothing but noise is there, and what is left of it is held against
// the law of the magnitudes of white noise; over the voice the distance from the clean sound is measured.
import { gaussian, mulberry32 } from '../../../src/core/random';
import { fmtInt, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { fft, windowOf } from '../../../src/kernels/signal/_fft';

const COUNT = 16384;
const RATE = 8000;
const QUIET = 4096;
const VIEWS = 40;

export interface Cleaned { y: Float64Array; noise: Float64Array; before: Float64Array[]; after: Float64Array[] }

/** The magnitudes of every frame before and after, and the signal put together again. */
export function cleaned(x: Float64Array, frame: number, quiet: number, over: number, floor: number, meter?: Meter): Cleaned {
  const half = frame / 2;
  const w = windowOf('hann', frame);
  const spectra: { from: number; re: Float64Array; im: Float64Array; mag: Float64Array }[] = [];
  const noise = new Float64Array(half + 1);
  let heard = 0;
  for (let from = -half; from < x.length; from += half) {
    const re = Float64Array.from(w, (v, i) => v * (x[from + i] ?? 0));
    const im = new Float64Array(frame);
    fft(re, im, meter);
    const mag = Float64Array.from({ length: half + 1 }, (_, k) => Math.hypot(re[k], im[k]));
    meter?.add(MUL, 2 * frame + 2);
    if (from >= 0 && from + frame <= quiet) { heard++; mag.forEach((v, k) => { noise[k] += v; }); }
    spectra.push({ from, re, im, mag });
  }
  noise.forEach((v, k) => { noise[k] = v / heard; });
  const y = new Float64Array(x.length);
  const after = spectra.map(({ from, re, im, mag }) => {
    const left = mag.map((v, k) => Math.max(floor * v, v - over * noise[k]));
    for (let k = 0; k < frame; k++) {
      const at = Math.min(k, frame - k);
      const g = mag[at] > 0 ? left[at] / mag[at] : 1;
      re[k] *= g; im[k] *= g;
    }
    meter?.add(MUL, 2 * frame);
    fft(re, im, meter, true);
    for (let i = 0; i < frame; i++) if (from + i >= 0 && from + i < x.length) y[from + i] += re[i];
    return left;
  });
  return { y, noise, before: spectra.map((s) => s.mag), after };
}

/** The share of white noise's energy that is left: its magnitudes follow Rayleigh's law with a mean of √(π/2). */
export function leftOf(over: number, floor: number): number {
  const mean = Math.sqrt(Math.PI / 2);
  const cells = 4000;
  let sum = 0;
  for (let i = 1; i < cells; i++) {
    const r = (i * 12) / cells;
    sum += (i % 2 ? 4 : 2) * Math.max(floor * r, r - over * mean) ** 2 * r * Math.exp((-r * r) / 2);
  }
  return (sum * 12) / cells / 3 / 2;
}

/** The voice: harmonics of a gliding pitch, in three bursts with pauses between them. */
function voice(): { x: Float64Array; speaks: (n: number) => boolean } {
  const bursts = [[4600, 7400], [8800, 11400], [12600, 14600]];
  const x = new Float64Array(COUNT);
  bursts.forEach(([a, b], j) => {
    let phase = 0;
    for (let n = a; n < b; n++) {
      phase += (2 * Math.PI * (140 + 40 * j + 60 * Math.sin((2 * Math.PI * (n - a)) / 3500))) / RATE;
      const rise = Math.sin((Math.PI * (n - a)) / (b - a)) ** 0.5;
      for (let h = 1; h <= 8; h++) x[n] += (rise * Math.sin(h * phase)) / h ** 0.7;
    }
  });
  return { x, speaks: (n) => bursts.some(([a, b]) => n >= a && n < b) };
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'over', label: 'The noise is taken (times)', min: 0, max: 4, step: 0.25, value: 1 },
    { kind: 'range', key: 'floor', label: 'Share always left', min: 0, max: 0.5, step: 0.05, value: 0.05 },
    { kind: 'range', key: 'snr', label: 'Voice above the noise (dB)', min: -5, max: 30, step: 1, value: 5 },
    { kind: 'select', key: 'frame', label: 'Length of a frame', value: '256', options: ['64', '128', '256', '512'].map((value) => ({ value, label: `${value} samples` })) },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const over = Number(params.over);
    const floor = Number(params.floor);
    const frame = Number(params.frame);
    const half = frame / 2;
    const { x: clean, speaks } = voice();
    const spoken = clean.reduce((s, _, n) => s + (speaks(n) ? 1 : 0), 0);
    const power = clean.reduce((s, v) => s + v * v, 0) / spoken;
    const rnd = mulberry32(seed);
    const strong = Math.sqrt(power / 10 ** (Number(params.snr) / 10));
    const x = clean.map((v) => v + strong * gaussian(rnd));
    yield null;
    const { y, before, after } = cleaned(x, frame, QUIET, over, floor, meter);
    yield null;
    // the pauses after the noise was learnt: frames that no voice touches
    let was = 0;
    let left = 0;
    before.forEach((mag, j) => {
      const from = (j - 1) * half;
      if (from < QUIET || from + frame > COUNT || speaks(from) || speaks(from + half) || speaks(from + frame - 1)) return;
      for (let k = 1; k < half; k++) { was += mag[k] ** 2; left += after[j][k] ** 2; }
    });
    const ratio = (v: Float64Array): number => {
      let wrong = 0;
      for (let n = 0; n < COUNT; n++) if (speaks(n)) wrong += (v[n] - clean[n]) ** 2;
      return 10 * Math.log10((power * spoken) / wrong);
    };
    const came = ratio(x);
    const went = ratio(y);
    const top = 20 * Math.log10(before.reduce((m, mag) => mag.reduce((a, v) => Math.max(a, v), m), 0));
    const rows = (mags: Float64Array[]): Float32Array[] => mags.map((mag) => Float32Array.from(mag, (v) => Math.max(-80, 20 * Math.log10(Math.max(v, 1e-9)) - top)));
    const wet = rows(before);
    const dry = rows(after);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.ceil((wet.length * v) / VIEWS);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'waterfall', title: 'as it came: noise alone, then a voice in it', rows: wet, upto, fmax: RATE / 2, floor: -60, ceil: 0 },
          { kind: 'waterfall', title: 'with the noise taken from every frequency', rows: dry, upto, fmax: RATE / 2, floor: -60, ceil: 0 },
        ],
        stats: [
          { label: 'Noise left in the pauses (measured)', value: `${((100 * left) / was).toFixed(2)} %` },
          { label: 'By the law of white noise', value: `${(100 * leftOf(over, floor)).toFixed(2)} %` },
          { label: 'Voice over error before', value: `${came.toFixed(2)} dB` },
          { label: 'Voice over error after', value: `${went.toFixed(2)} dB` },
          { label: 'Frames', value: `${fmtInt(wet.length)} of ${fmtInt(frame)} samples` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Noise left in the pauses', x: { label: 'times the noise is taken' }, y: { label: 'share of its energy (%)' },
          series: [0, 0.1, 0.3].map((b) => ({ name: `floor ${b}`, points: Array.from({ length: 33 }, (_, i): [number, number] => [i / 8, 100 * leftOf(i / 8, b)]) })) },
      };
    }
  },
};
