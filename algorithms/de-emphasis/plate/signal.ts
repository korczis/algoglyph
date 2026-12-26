// Music sent with its treble raised through the noise of an FM link, and brought down again: the noise
// measured before and after in the band one hears, against the filter's own sum and the closed form of
// the analogue network every station and receiver was first built with.
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32, noise } from '../../../src/engines/signal/input';

/** The top of the audio band an FM station sends. */
const TOP = 15000;
const BLOCK = 1024;
const BLOCKS = 48;
const SHOWN = 480;
const VIEWS = 30;

/** The receiver: every output the sample's share and the rest of the output before; d is the constant in samples. */
export function undo(x: Float64Array, d: number, meter?: Meter): Float64Array {
  const y = new Float64Array(x.length);
  const take = 1 / (1 + d);
  const keep = d * take;
  let before = 0;
  for (let n = 0; n < x.length; n++) y[n] = before = take * x[n] + keep * before;
  meter?.add(MUL, 2 * x.length);
  return y;
}

/** The station: the signal and d times its difference. */
export const boost = (y: Float64Array, d: number): Float64Array => y.map((v, n) => v + d * (v - (n ? y[n - 1] : 0)));

/** The receiver's gain in power at f, in cycles a sample. */
export const powerAt = (f: number, d: number): number => 1 / ((1 + d * (1 - Math.cos(2 * Math.PI * f))) ** 2 + (d * Math.sin(2 * Math.PI * f)) ** 2);

/** By how much the analogue network cuts noise that grows with the frequency, up to `top`; both in Hz. */
export function analogueWin(top: number, corner: number): number {
  const r = top / corner;
  return r ** 3 / (3 * (r - Math.atan(r)));
}

/** The power of every line up to `count`, averaged over the blocks under a Hann window. */
export function spectrum(x: Float64Array, count: number): Float64Array {
  const p = new Float64Array(count);
  const cos = Float64Array.from({ length: BLOCK }, (_, n) => Math.cos((2 * Math.PI * n) / BLOCK));
  const blocks = Math.floor(x.length / BLOCK);
  for (let b = 0; b < blocks; b++) {
    const s = x.subarray(b * BLOCK, (b + 1) * BLOCK).map((v, n) => v * (1 - cos[n]));
    for (let k = 1; k < count; k++) {
      let re = 0;
      let im = 0;
      for (let n = 0, a = 0; n < BLOCK; n++, a = (a + k) % BLOCK) { re += s[n] * cos[a]; im += s[n] * cos[(a + BLOCK / 4) % BLOCK]; }
      p[k] += (re * re + im * im) / blocks;
    }
  }
  return p;
}

const dB = (v: number): number => 10 * Math.log10(v);
const total = (v: Float64Array): number => v.reduce((a, b) => a + b, 0);

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'tau', label: 'Time constant (µs)', min: 25, max: 100, step: 25, value: 50 },
    { kind: 'range', key: 'rate', label: 'Sample rate (kHz)', min: 48, max: 384, step: 48, value: 192 },
    { kind: 'range', key: 'noise', label: 'Noise of the link', min: 0, max: 1, step: 0.1, value: 0.5 },
  ],
  *run(params, seed, meter): Generator<View | null> {
    const tau = Number(params.tau);
    const fs = Number(params.rate) * 1000;
    const loud = Number(params.noise);
    const d = (tau * fs) / 1e6;
    const corner = 1e6 / (2 * Math.PI * tau);
    // the discriminator takes differences of a phase, so its noise is a difference too and grows with the frequency
    const w = noise(BLOCK * BLOCKS + 1, mulberry32(seed));
    const hiss = Float64Array.from({ length: BLOCK * BLOCKS }, (_, n) => (loud * 0.15 * (w[n + 1] - w[n]) * fs) / 192000);
    const music = Float64Array.from({ length: BLOCK * BLOCKS }, (_, n) => { const t = (2 * Math.PI * n) / fs; return 0.7 * Math.sin(700 * t) + 0.25 * Math.sin(3100 * t) + 0.08 * Math.sin(9000 * t); });
    yield null;
    const cut = undo(hiss, d);
    const sent = boost(music, d);
    const heard = undo(sent.map((v, n) => v + hiss[n]), d, meter);
    yield null;
    const lines = Math.floor((TOP * BLOCK) / fs) + 1;
    const before = spectrum(hiss, lines);
    yield null;
    const after = spectrum(cut, lines);
    const slope = Float64Array.from({ length: lines }, (_, k) => 4 * Math.sin((Math.PI * k) / BLOCK) ** 2);
    const law = dB(total(slope) / total(slope.map((v, k) => v * powerAt(k / BLOCK, d))));
    const measured = loud > 0 ? dB(total(before) / total(after)) : 0;
    let left = 0;
    undo(sent, d).forEach((v, n) => { left = Math.max(left, Math.abs(v - music[n])); });
    const from = 4 * BLOCK;
    const ref = before.length > 1 ? Math.max(...before, 1e-30) : 1;
    const inDb = (p: Float64Array): number[] => Array.from(p, (v) => Math.max(dB(Math.max(v / ref, 1e-12)), -60));
    const curve = (of: (f: number) => number): [number, number][] => Array.from({ length: 121 }, (_, i) => { const f = 100 * 150 ** (i / 120); return [f / 1000, of(f)]; });
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const plain: number[] = [];
      const with_: number[] = [];
      for (let i = 0; i < upto; i++) { const ms = (1000 * i) / fs; plain.push(ms, music[from + i] + hiss[from + i]); with_.push(ms, heard[from + i]); }
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the music through the link: as it is, and raised before and brought down after', range: [0, (1000 * SHOWN) / fs, -1.8, 1.8], xLabel: 'time (ms)', yLabel: 'value', lines: [{ pts: plain, tone: -1 }, { pts: with_, tone: 0.75, weight: 1.5 }] },
          { kind: 'xy', title: 'the noise by frequency, before and after', range: [0, TOP / 1000, -62, 4], xLabel: 'frequency (kHz)', yLabel: 'power (dB)', lines: loud > 0 ? [{ pts: inDb(before).flatMap((p, k) => (k ? [(k * fs) / BLOCK / 1000, p] : [])), tone: -1 }, { pts: inDb(after).flatMap((p, k) => (k ? [(k * fs) / BLOCK / 1000, p] : [])), tone: 0.75, weight: 1.5 }] : [] },
        ],
        stats: [
          { label: 'Corner', value: fmtHz(corner) },
          { label: 'Share kept of the output before', value: (d / (1 + d)).toFixed(4) },
          { label: 'Noise brought down (measured)', value: loud > 0 ? `${measured.toFixed(2)} dB` : 'no noise' },
          { label: 'By the filter’s response', value: `${law.toFixed(2)} dB` },
          { label: 'By the analogue network', value: `${dB(analogueWin(TOP, corner)).toFixed(2)} dB` },
          { label: 'Largest change to the music', value: left.toExponential(1) },
          { label: 'Raised at 15 kHz by the station', value: `${dB(1 / powerAt(TOP / fs, d)).toFixed(2)} dB` },
          { label: 'And by the analogue one', value: `${dB(1 + (TOP / corner) ** 2).toFixed(2)} dB` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The receiver’s response', x: { label: 'frequency (kHz)', log: true }, y: { label: 'gain (dB)' },
          series: [{ name: 'this filter', points: curve((f) => dB(powerAt(f / fs, d))) }, { name: 'the analogue network', points: curve((f) => -dB(1 + (f / corner) ** 2)) }] },
      };
    }
  },
};
