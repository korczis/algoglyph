// A digital phase-locked loop catching a tone in noise: the error it sees, the frequency it holds, and
// the tone turned back by its oscillator. What it slips on the way in is counted, and what the noise
// leaves of its phase is measured beside the linear loop's own answer to noise.
import { mulberry32, noise } from '../../../src/engines/signal/input';
import { fmtHz, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const FS = 8000;
const LEN = 16000;
const SHOWN = 600;
const VIEWS = 30;
/** Where the loop is taken to have settled, for what is measured of it. */
const TAIL = 12000;

export interface Trail { error: Float64Array; frequency: Float64Array; phase: Float64Array }
const wrap = (v: number): number => v - Math.floor(v + 0.5);

/** The loop over IQ samples: a turn back, an arctangent, and two corrections, phases in turns. */
export function lock(re: Float64Array, im: Float64Array, kp: number, ki: number, meter?: Meter): Trail {
  const n = re.length;
  const out: Trail = { error: new Float64Array(n), frequency: new Float64Array(n), phase: new Float64Array(n) };
  let f = 0;
  let phase = 0;
  for (let k = 0; k < n; k++) {
    const c = Math.cos(2 * Math.PI * phase);
    const s = Math.sin(2 * Math.PI * phase);
    const e = Math.atan2(im[k] * c - re[k] * s, re[k] * c + im[k] * s) / (2 * Math.PI);
    out.phase[k] = phase;
    out.error[k] = e;
    out.frequency[k] = f;
    f += ki * e;
    phase += f + kp * e; // unwrapped, so that whole turns lost against the tone can be counted
  }
  meter?.add(MUL, 6 * n);
  meter?.add('Arctangents', n);
  return out;
}

/** The gains of a loop of this damping whose own frequency is `natural` radians a sample. */
export const gains = (natural: number, damping: number): { kp: number; ki: number } => ({ kp: 2 * damping * natural, ki: natural * natural });

/** How much of the variance of a small phase noise the oscillator's phase takes over: its answer to one kick, squared and summed. */
export function noiseGain(kp: number, ki: number): number {
  let phase = 0;
  let f = 0;
  let sum = 0;
  for (let k = 0; k < 20000; k++) {
    const e = (k ? 0 : 1) - phase;
    sum += phase * phase;
    f += ki * e;
    phase += f + kp * e;
  }
  return sum;
}

const degrees = (turns: number): string => `${(360 * turns).toFixed(2)}°`;

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'offset', label: 'Tone beside the oscillator (Hz)', min: -400, max: 400, step: 5, value: 60 },
    { kind: 'range', key: 'natural', label: 'Loop’s own frequency (Hz)', min: 5, max: 200, step: 5, value: 40 },
    { kind: 'range', key: 'damping', label: 'Damping', min: 0.2, max: 2, step: 0.05, value: 0.7 },
    { kind: 'range', key: 'snr', label: 'Tone above the noise (dB)', min: 0, max: 60, step: 1, value: 20 },
  ],
  *run(params, seed, meter): Generator<View | null> {
    const offset = Number(params.offset);
    const snr = Number(params.snr);
    const { kp, ki } = gains((2 * Math.PI * Number(params.natural)) / FS, Number(params.damping));
    const rnd = mulberry32(seed);
    const begin = 0.8 * (rnd() - 0.5); // the tone's phase at the start, in turns
    const sigma = Math.sqrt(0.5 * 10 ** (-snr / 10));
    const hiss = [noise(LEN, rnd), noise(LEN, rnd)];
    const truth = (k: number): number => begin + (offset * k) / FS;
    const re = Float64Array.from({ length: LEN }, (_, k) => Math.cos(2 * Math.PI * truth(k)) + sigma * hiss[0][k]);
    const im = Float64Array.from({ length: LEN }, (_, k) => Math.sin(2 * Math.PI * truth(k)) + sigma * hiss[1][k]);
    yield null;
    const t = lock(re, im, kp, ki, meter);
    yield null;
    // against the tone itself: the oscillator's phase error, without the noise of the sample it is read from
    const behind = Float64Array.from(t.phase, (p, k) => truth(k) - p);
    const slips = Math.abs(Math.round(behind[LEN - 1]) - Math.round(behind[0]));
    let last = LEN;
    while (last > 0 && Math.abs(wrap(behind[last - 1])) <= 0.1) last--;
    let found = 0;
    let jitter = 0;
    for (let k = LEN - TAIL; k < LEN; k++) { found += (t.frequency[k] * FS) / TAIL; jitter += wrap(behind[k]) ** 2 / TAIL; }
    const law = (sigma / (2 * Math.PI)) * Math.sqrt(noiseGain(kp, ki));
    const locked = last < LEN - TAIL;
    const hz = t.frequency.subarray(0, SHOWN).map((v) => v * FS);
    const reach = Math.max(Math.abs(offset), hz.reduce((a, b) => Math.max(a, Math.abs(b)), 0), 10) * 1.1;
    const goal = new Float64Array(SHOWN).fill(offset);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const dots: { x: number; y: number; tone: number; r: number }[] = [];
      for (let k = Math.max(0, upto - 80); k < upto; k++) {
        const a = 2 * Math.PI * t.error[k];
        const r = Math.hypot(re[k], im[k]);
        dots.push({ x: r * Math.cos(a), y: r * Math.sin(a), tone: 0.4 + (0.5 * (k - upto + 81)) / 80, r: 2 });
      }
      yield {
        layout: [[0], [1, 2]],
        panels: [
          { kind: 'xy', title: 'the last samples, turned back by the oscillator', range: [-1.6, 1.6, -1.6, 1.6], equal: true, xLabel: 'in phase', yLabel: 'a quarter ahead', dots },
          { kind: 'wave', title: 'the phase error, in turns', upto, range: [-0.5, 0.5], series: [{ name: 'error', y: t.error.subarray(0, SHOWN), tone: 0.4 }] },
          { kind: 'wave', title: 'the frequency it holds, and the tone’s (Hz)', upto, range: [-reach, reach], series: [
            { name: 'tone', y: goal, tone: -1, alpha: 120 }, { name: 'loop', y: hz, tone: 0.8 }] },
        ],
        stats: [
          { label: 'Tone', value: fmtHz(offset) },
          { label: 'Frequency found', value: fmtHz(found) },
          { label: 'Locked after', value: locked ? `${((1000 * last) / FS).toFixed(1)} ms` : 'not locked' },
          { label: 'Whole turns slipped', value: `${slips}` },
          { label: 'Phase jitter (measured)', value: locked ? degrees(Math.sqrt(jitter)) : 'not locked' },
          { label: 'Phase jitter of the linear loop', value: degrees(law) },
          { label: 'Gains kp and ki', value: `${kp.toFixed(4)} and ${ki.toExponential(2)}` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Frequency held while the loop catches the tone', x: { label: 'time (ms)' }, y: { label: 'frequency (Hz)' },
          series: [{ name: 'loop', points: Array.from({ length: Math.ceil(upto / 4) }, (_, k): [number, number] => [(4000 * k) / FS, hz[4 * k]]) },
            { name: 'tone', points: [[0, offset], [(1000 * SHOWN) / FS, offset]] }] },
      };
    }
  },
};
