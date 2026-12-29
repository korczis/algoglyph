// AM envelope detection on a station made here: the sample's path in the plane, the length of it, and
// what is left above the carrier, held against the message that was sent. The distortion of an
// over-modulated station and the noise of a weak one are measured beside their closed forms.
import { mulberry32, noise } from '../../../src/engines/signal/input';
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const FS = 8000;
const LEN = 4096;
/** Whole cycles of the message in the record, so that every average over it is exact. */
const CYCLES = 96;
const SHOWN = 512;
const VIEWS = 24;
/** The strongest carrier the control reaches, where the chart ends. */
const STRONG = 60;

export interface Iq { re: Float64Array; im: Float64Array }

/** The phase of the message at sample n. */
const theta = (n: number): number => (2 * Math.PI * CYCLES * n) / LEN;

/**
 * A carrier of length 1 with a tone on it `depth` deep, `offset` Hz beside the dial and `phase` round,
 * and noise of unit samples `hiss` scaled so that the carrier is `cnr` dB above it (Infinity: none).
 */
export function station(depth: number, offset: number, phase: number, cnr: number, hiss: Iq): Iq {
  const sigma = Math.sqrt(0.5 * 10 ** (-cnr / 10));
  const re = new Float64Array(LEN);
  const im = new Float64Array(LEN);
  for (let n = 0; n < LEN; n++) {
    const a = 1 + depth * Math.cos(theta(n));
    const turn = (2 * Math.PI * offset * n) / FS + phase;
    re[n] = a * Math.cos(turn) + sigma * hiss.re[n];
    im[n] = a * Math.sin(turn) + sigma * hiss.im[n];
  }
  return { re, im };
}

/** The length of every sample: two multiplications and a square root. */
export function envelope({ re, im }: Iq, meter?: Meter): Float64Array {
  meter?.add(MUL, 2 * re.length);
  meter?.add('Square roots', re.length);
  return Float64Array.from(re, (v, n) => Math.sqrt(v * v + im[n] * im[n]));
}

/** The carrier averaged over `average` samples and the audio above it, in carriers. */
export function receive(env: Float64Array, average: number, meter?: Meter): { carrier: Float64Array; audio: Float64Array } {
  const carrier = new Float64Array(env.length);
  const audio = new Float64Array(env.length);
  const part = 1 / average;
  let c = 0;
  for (let n = 0; n < env.length; n++) {
    if (c === 0) c = env[n];
    c = (1 - part) * c + part * env[n];
    carrier[n] = c;
    audio[n] = c > 0 ? (env[n] - c) / c : 0;
  }
  meter?.add(MUL, 2 * env.length);
  meter?.add('Divisions', env.length);
  return { carrier, audio };
}

/** The tone in an envelope and everything else in it but its constant, each as a power. */
export function split(env: Float64Array): { tone: number; rest: number } {
  let mean = 0;
  let square = 0;
  let along = 0;
  env.forEach((e, n) => { mean += e / LEN; square += (e * e) / LEN; along += (2 * e * Math.cos(theta(n))) / LEN; });
  const tone = (along * along) / 2;
  return { tone, rest: Math.max(square - mean * mean - tone, 0) };
}

/** Harmonics over the tone in |1 + depth·cos θ|: none up to a depth of 1, then what the fold makes. */
export function foldedDistortion(depth: number): number {
  if (depth <= 1) return 0;
  const turn = Math.acos(-1 / depth); // where the envelope reaches zero
  const mean = (2 * turn - Math.PI + 2 * depth * Math.sin(turn)) / Math.PI;
  const tone = (2 / Math.PI) * (2 * Math.sin(turn) + depth * (turn - Math.PI / 2 + Math.sin(2 * turn) / 2));
  return Math.sqrt((1 + (depth * depth) / 2 - mean * mean) / ((tone * tone) / 2) - 1);
}

const inDb = ({ tone, rest }: { tone: number; rest: number }): number => 10 * Math.log10(tone / rest);
const percent = (v: number): string => `${(100 * v).toFixed(2)} %`;

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'depth', label: 'Modulation depth', min: 0.1, max: 1.5, step: 0.05, value: 0.8 },
    { kind: 'range', key: 'offset', label: 'Tuning error (Hz)', min: 0, max: 200, step: 5, value: 20 },
    { kind: 'range', key: 'cnr', label: 'Carrier above the noise (dB)', min: 0, max: STRONG, step: 1, value: 30 },
    { kind: 'range', key: 'average', label: 'Carrier averaged over (samples)', min: 1, max: 2000, step: 1, value: 400 },
  ],
  *run(params, seed, meter): Generator<View | null> {
    const depth = Number(params.depth);
    const offset = Number(params.offset);
    const cnr = Number(params.cnr);
    const average = Number(params.average);
    const rnd = mulberry32(seed);
    const phase = 2 * Math.PI * rnd();
    const hiss: Iq = { re: noise(LEN, rnd), im: noise(LEN, rnd) };
    const clean = envelope(station(depth, offset, phase, Infinity, hiss));
    const tuned = envelope(station(depth, 0, 0, Infinity, hiss));
    const moved = clean.reduce((most, e, n) => Math.max(most, Math.abs(e - tuned[n])), 0);
    const parts = split(clean);
    const distortion = Math.sqrt(parts.rest / parts.tone);
    yield null;
    const measured: [number, number][] = [];
    for (let level = 0; level <= STRONG; level += 5) {
      measured.push([level, inDb(split(envelope(station(depth, offset, phase, level, hiss))))]);
      yield null;
    }
    const strong = (level: number): number => level + 20 * Math.log10(depth);
    const law = measured.map(([level]): [number, number] => [level, strong(level)]);
    const iq = station(depth, offset, phase, cnr, hiss);
    const env = envelope(iq, meter);
    const { carrier, audio } = receive(env, average, meter);
    const heard = inDb(split(env));
    const message = Float64Array.from({ length: SHOWN }, (_, n) => depth * Math.cos(theta(n)));
    const peak = env.reduce((a, b) => Math.max(a, b), 0);
    const valley = env.reduce((a, b) => Math.min(a, b), Infinity);
    const reach = peak * 1.05;
    const loud = Math.max(depth, audio.subarray(0, SHOWN).reduce((a, b) => Math.max(a, Math.abs(b)), 0)) * 1.05;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const path: number[] = [];
      for (let n = 0; n < upto; n++) path.push(iq.re[n], iq.im[n]);
      yield {
        layout: [[0], [1, 2]],
        panels: [
          { kind: 'xy', title: 'the samples in the plane, and the length of the last one', range: [-reach, reach, -reach, reach], equal: true, xLabel: 'I', yLabel: 'Q',
            lines: [{ pts: path, tone: 0.4, weight: 1 }],
            arrows: [{ x0: 0, y0: 0, x1: iq.re[upto - 1], y1: iq.im[upto - 1], tone: 0.85 }] },
          { kind: 'wave', title: 'the envelope, and the carrier averaged from it', upto, range: [0, reach], series: [
            { name: 'envelope', y: env.subarray(0, SHOWN), tone: 0.4 }, { name: 'carrier', y: carrier.subarray(0, SHOWN), tone: 0.85 }] },
          { kind: 'wave', title: 'the audio, and the message that was sent', upto, range: [-loud, loud], series: [
            { name: 'message', y: message, tone: -1, alpha: 120 }, { name: 'audio', y: audio.subarray(0, SHOWN), tone: 0.75 }] },
        ],
        stats: [
          { label: 'Message', value: fmtHz((CYCLES * FS) / LEN) },
          { label: 'Depth read off the envelope', value: percent((peak - valley) / (peak + valley)) },
          { label: 'Distortion without noise (measured)', value: percent(distortion) },
          { label: 'Distortion of a folded envelope', value: percent(foldedDistortion(depth)) },
          { label: 'Message above the rest (measured)', value: `${heard.toFixed(2)} dB` },
          { label: 'Message if only noise spoiled it', value: `${strong(cnr).toFixed(2)} dB` },
          { label: 'What the tuning error changes', value: moved.toExponential(1) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Message above noise and distortion against the carrier’s strength', x: { label: 'carrier above the noise (dB)' }, y: { label: 'message above the rest (dB)' },
          series: [{ name: 'measured', points: measured }, { name: 'only the noise along the sample', points: law }] },
      };
    }
  },
};
