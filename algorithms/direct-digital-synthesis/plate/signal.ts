// Direct digital synthesis: a register of phase, a sine table read by its top bits, and the false tones
// the bits cut off put into the spectrum, measured over a whole period so that every line is a bin.
import type { SignalKernel, View } from '../../../src/engines/signal/trace';
import { fmtHz, type Meter } from '../../../src/engines/signal/trace';
import { amplitude, toDb, windowOf } from '../../../src/kernels/signal/_fft';

const FS = 48000;
/** The register's width: its range is also the length of the block whose spectrum is taken. */
export const BITS = 12;
export const RANGE = 2 ** BITS;
const SHOWN = 96;
const VIEWS = 24;
const FLOOR = -120;

/** The sine table of 2^p entries, in whole steps of an output of `out` bits, scaled to ±1. */
export function table(p: number, out: number): Float64Array {
  const top = 2 ** (out - 1) - 1;
  return Float64Array.from({ length: 2 ** p }, (_, i) => Math.floor(top * Math.sin((2 * Math.PI * i) / 2 ** p) + 0.5) / top);
}

/** n samples of the tuning word through a table of 2^p entries: an addition and a look-up each. */
export function synthesise(word: number, p: number, out: number, n: number, meter?: Meter): { phase: Uint32Array; y: Float64Array } {
  const entries = table(p, out);
  const phase = new Uint32Array(n);
  const y = new Float64Array(n);
  for (let i = 0, reg = 0; i < n; i++) {
    phase[i] = reg;
    y[i] = entries[reg >> (BITS - p)];
    reg = (reg + word) % RANGE;
  }
  meter?.add('Additions', n);
  meter?.add('Table look-ups', n);
  return { phase, y };
}

/** The strongest line beside the wave, in dB below it, and where it lies (a bin of the whole range). */
export function worstSpur(bins: ArrayLike<number>, word: number): { bin: number; db: number } {
  let bin = 0;
  for (let k = 1; k < bins.length; k++) if (k !== word && bins[k] > (bin ? bins[bin] : 0)) bin = k;
  return { bin, db: bin ? 20 * Math.log10(bins[bin] / bins[word]) : -Infinity };
}

/** The strongest false tone any word can make with p address bits: the cut phase alternating by half a step. */
export const worstCase = (p: number): number => 20 * Math.log10(Math.tan(Math.PI / 2 ** (p + 1)));

const dbText = (v: number): string => (v > -200 ? `${v.toFixed(2)} dB` : 'none');

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'word', label: 'Tuning word', min: 1, max: RANGE / 2 - 1, step: 1, value: 320 },
    { kind: 'range', key: 'p', label: 'Table address bits', min: 2, max: BITS, step: 1, value: 5 },
    { kind: 'range', key: 'out', label: 'Output bits', min: 2, max: 16, step: 1, value: 16 },
  ],
  *run(params, _seed, meter): Generator<View | null> {
    const word = Number(params.word);
    const p = Number(params.p);
    const out = Number(params.out);
    const spectrumOf = (bits: number) => amplitude(synthesise(word, bits, out, RANGE).y, windowOf('rect', RANGE), RANGE);
    const bins = spectrumOf(p);
    const spur = worstSpur(bins, word);
    yield null;
    const measured: [number, number][] = [];
    for (let b = 2; b <= BITS; b++) {
      const w = worstSpur(spectrumOf(b), word).db;
      if (w > FLOOR) measured.push([b, w]);
      yield null;
    }
    const law = Array.from({ length: BITS - 1 }, (_, i): [number, number] => [i + 2, worstCase(i + 2)]);
    const { phase, y } = synthesise(word, p, out, RANGE, meter);
    const ideal = Float64Array.from({ length: SHOWN }, (_, n) => Math.sin((2 * Math.PI * word * n) / RANGE));
    const turns = Float64Array.from(phase.subarray(0, SHOWN), (v) => v / RANGE);
    const read = Float64Array.from(phase.subarray(0, SHOWN), (v) => (v >> (BITS - p)) / 2 ** p);
    const common = (a: number, b: number): number => (b ? common(b, a % b) : a);
    const period = RANGE / common(RANGE, word);
    const used = new Set(Array.from(phase, (v) => v >> (BITS - p))).size;
    const spectrum = toDb(bins, FLOOR);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      yield {
        layout: [[0, 1], [2]],
        panels: [
          { kind: 'wave', title: `the register, in turns, and the entry its top ${p} bits read`, upto, range: [0, 1], series: [
            { name: 'phase', y: turns, tone: -1, alpha: 120 }, { name: 'entry read', y: read, tone: 0.75 }] },
          { kind: 'wave', title: 'what comes out, and the sine it stands for', upto, range: [-1.1, 1.1], series: [
            { name: 'sine', y: ideal, tone: -1, alpha: 110 }, { name: 'output', y: y.subarray(0, SHOWN), tone: 0.75 }] },
          { kind: 'spectrum', title: `Spectrum of ${RANGE} samples: the wave and its false tones`, fmax: FS / 2, floor: FLOOR, ceil: 5,
            series: [{ name: 'lines', y: spectrum, tone: 0.4, stems: true }],
            marks: [{ at: (word * FS) / RANGE, label: 'wave' }, ...(spur.bin ? [{ at: (spur.bin * FS) / RANGE, label: 'worst' }] : [])] },
        ],
        stats: [
          { label: 'Frequency', value: fmtHz((word * FS) / RANGE) },
          { label: 'One more in the word', value: fmtHz(FS / RANGE) },
          { label: 'Period of the register', value: `${period} samples` },
          { label: 'Table entries read', value: `${used} of ${2 ** p}` },
          { label: 'Strongest false tone (measured)', value: dbText(spur.db) },
          { label: 'Strongest any word can make', value: p < BITS ? dbText(worstCase(p)) : 'none: no bit is cut off' },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Strongest false tone against the table’s address bits', x: { label: 'address bits' }, y: { label: 'below the wave (dB)' },
          series: [{ name: 'this word', points: measured }, { name: 'the worst word', points: law }] },
      };
    }
  },
};
