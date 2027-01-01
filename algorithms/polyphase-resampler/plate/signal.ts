// A tone brought to another sample rate by one filter split into phases: which coefficients meet which
// samples, what comes out, and the false tones the filter lets through, measured in the output and held
// against the filter's own response at the frequencies they come from.
import { fmtHz, fmtInt, MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

/** The rate the signal comes in at. */
const FS = 8000;
/** Outputs measured: a multiple of every number up to 8, so that every false tone falls on a line. */
const LINES = 1680;
const SHOWN = 48;
const VIEWS = 24;
const FLOOR = -140;

/** The modified Bessel function I₀, by its series. */
export function bessel(x: number): number {
  let sum = 1;
  for (let k = 1, term = 1; term > 1e-17 * sum; k++) { term *= (x / (2 * k)) ** 2; sum += term; }
  return sum;
}

/**
 * A low-pass filter for the ratio up/down: a sinc cut off at half of the slower rate, `reach` samples of
 * the slower rate long on each side, under a Kaiser window for `stop` dB, every coefficient at the fast rate.
 */
export function design(up: number, down: number, reach: number, stop: number): Float64Array {
  const slow = Math.max(up, down);
  const half = reach * slow;
  const beta = stop > 50 ? 0.1102 * (stop - 8.7) : 0.5842 * (stop - 21) ** 0.4 + 0.07886 * (stop - 21);
  const h = Float64Array.from({ length: 2 * half + 1 }, (_, j) => {
    const t = (j - half) / slow;
    const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
    return sinc * bessel(beta * Math.sqrt(1 - ((j - half) / half) ** 2)) / bessel(beta);
  });
  const sum = h.reduce((a, b) => a + b, 0);
  return h.map((v) => (v * up) / sum);
}

/** `count` outputs of the polyphase resampler, the signal read by its sample's number. */
export function resample(x: (n: number) => number, h: Float64Array, up: number, down: number, count: number, meter?: Meter): Float64Array {
  let products = 0;
  const y = Float64Array.from({ length: count }, (_, m) => {
    const newest = Math.floor((m * down) / up);
    let sum = 0;
    for (let j = (m * down) % up, k = newest; j < h.length; j += up, k--) { sum += h[j] * x(k); products++; }
    return sum;
  });
  meter?.add(MUL, products);
  return y;
}

/** The filter's answer to a turning arrow of f cycles a coefficient: its real and imaginary part. */
function answer(h: Float64Array, f: number): [number, number] {
  let re = 0;
  let im = 0;
  h.forEach((v, j) => { re += v * Math.cos(2 * Math.PI * f * j); im -= v * Math.sin(2 * Math.PI * f * j); });
  return [re, im];
}

/** |H| of the filter at f, in cycles a coefficient. */
export const response = (h: Float64Array, f: number): number => Math.hypot(...answer(h, f));

/**
 * The height of every line that a sine on line `line` of the output leaves there. The zeros copy it to
 * every multiple of the old rate above it; the filter answers each copy, and copies that fold onto one
 * line add with their phases.
 */
export function copiesOnLines(h: Float64Array, up: number, down: number, line: number): Map<number, number> {
  const sums = new Map<number, [number, number]>();
  for (let k = 0; k < up; k++) {
    const place = line + (k * LINES * down) / up;
    const [re, im] = answer(h, place / (LINES * down));
    const at = place % LINES;
    // past half the rate a sine is seen turning the other way
    const [l, a, b] = at > LINES / 2 ? [LINES - at, -re, im] : [at, re, im];
    const [x, y] = sums.get(l) ?? [0, 0];
    sums.set(l, [x + a / up, y + b / up]);
  }
  return new Map([...sums].map(([l, [re, im]]) => [l, l % (LINES / 2) === 0 ? Math.abs(im) : Math.hypot(re, im)]));
}

/** The amplitude of every line of a block, 0 to half the rate. */
export function lines(y: Float64Array): Float64Array {
  const n = y.length;
  const turn = Float64Array.from({ length: n }, (_, k) => Math.cos((2 * Math.PI * k) / n));
  const quarter = n / 4;
  return Float64Array.from({ length: n / 2 + 1 }, (_, k) => {
    let re = 0;
    let im = 0;
    for (let m = 0, p = 0; m < n; m++, p = (p + k) % n) { re += y[m] * turn[p]; im += y[m] * turn[(p + quarter) % n]; }
    return ((k === 0 || k === n / 2 ? 1 : 2) * Math.hypot(re, im)) / n;
  });
}

const dbOf = (v: number): number => Math.max(20 * Math.log10(Math.max(v, 1e-30)), FLOOR);
const dbText = (v: number): string => (v > FLOOR ? `${v.toFixed(2)} dB` : 'none');

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'up', label: 'Up by L', min: 1, max: 8, step: 1, value: 3 },
    { kind: 'range', key: 'down', label: 'Down by M', min: 1, max: 8, step: 1, value: 5 },
    { kind: 'range', key: 'tone', label: 'Tone, of half the slower rate', min: 0.05, max: 0.95, step: 0.05, value: 0.4 },
    { kind: 'range', key: 'reach', label: 'Filter: slow samples each side', min: 1, max: 24, step: 1, value: 4 },
    { kind: 'range', key: 'stop', label: 'Filter: stopband asked for (dB)', min: 30, max: 100, step: 5, value: 60 },
  ],
  *run(params, _seed, meter): Generator<View | null> {
    const up = Number(params.up);
    const down = Number(params.down);
    const reach = Number(params.reach);
    const out = (FS * up) / down;
    const line = Math.max(1, Math.round((Number(params.tone) * Math.min(FS, out) * LINES) / (2 * out)));
    const tone = (line * out) / LINES;
    const x = (n: number): number => Math.sin((2 * Math.PI * tone * n) / FS);
    const h = design(up, down, reach, Number(params.stop));
    const y = resample(x, h, up, down, LINES, meter);
    yield null;
    const spectrum = lines(y);
    yield null;
    let worst = -1; // the zero line is one of them, so it cannot stand for none
    spectrum.forEach((v, k) => { if (k !== line && v > (worst < 0 ? 0 : spectrum[worst])) worst = k; });
    const measured = up > 1 ? dbOf((spectrum[worst] ?? 0) / spectrum[line]) : FLOOR;
    // the zeros copy the tone to either side of every multiple of the old rate; each copy passes as the filter lets it
    const at = (f: number): number => response(h, f / (FS * up));
    const copies: { from: number; gain: number }[] = [];
    for (let k = 1; k <= up / 2; k++) for (const f of [k * FS - tone, k * FS + tone]) if (f < (FS * up) / 2) copies.push({ from: f, gain: at(f) });
    const heights = copiesOnLines(h, up, down, line);
    const expected = dbOf(Math.max(0, ...[...heights].filter(([l]) => l !== line).map(([, v]) => v)) / (heights.get(line) ?? 1));
    yield null;
    const curve = Array.from({ length: 241 }, (_, i): [number, number] => [(i / 240) * (FS * up) / 2000, dbOf(at((i / 240) * (FS * up) / 2) / up)]);
    const delay = (h.length - 1) / 2; // of the filter, in places of the fast rate
    const first = Math.ceil((2 * delay) / down);
    const began = Math.floor((first * down - delay) / up);
    const span = (SHOWN * down) / up;
    const inputs = Array.from({ length: Math.ceil(span) + 2 }, (_, i) => ({ x: i, y: x(began + i), tone: -1, r: 3 }));
    const shift = (first * down - delay) / up - began;
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const m = first + upto - 1;
      const phase = (m * down) % up;
      const wave: number[] = [];
      for (let i = 0; i < upto; i++) wave.push(shift + (i * down) / up, y[first + i]);
      const used = Float64Array.from(h, (c, j) => (j % up === phase ? c : 0));
      yield {
        layout: [[0], [1, 2]],
        panels: [
          { kind: 'xy', title: 'the samples, and the outputs in their places between them', range: [-1, inputs.length, -1.2, 1.2], xLabel: 'time in samples of the old rate', yLabel: 'value',
            lines: [{ pts: wave, tone: 0.75, weight: 1.5 }], dots: [...inputs, ...Array.from({ length: upto }, (_, i) => ({ x: wave[2 * i], y: wave[2 * i + 1], tone: 0.75, r: 2 }))] },
          { kind: 'wave', title: `the filter, and phase ${phase} of ${up}, which this output takes`, series: [
            { name: 'filter', y: h, tone: -1, alpha: 110 }, { name: 'phase', y: used, tone: 0.85, stems: true }] },
          { kind: 'spectrum', title: 'what comes out: the tone, and what the filter let through', fmax: out / 2, floor: FLOOR, ceil: 5,
            series: [{ name: 'lines', y: spectrum.map(dbOf), tone: 0.4, stems: true }],
            marks: [{ at: tone, label: 'tone' }, ...(measured > FLOOR ? [{ at: (worst * out) / LINES, label: 'worst' }] : [])] },
        ],
        stats: [
          { label: 'Rates', value: `${fmtHz(FS)} to ${fmtHz(out)}` },
          { label: 'Tone', value: fmtHz(tone) },
          { label: 'Tone’s height in the output', value: spectrum[line].toFixed(4) },
          { label: 'Strongest false tone (measured)', value: dbText(measured) },
          { label: 'What the filter passes of it', value: dbText(expected) },
          { label: 'Multiplications an output', value: (meter.get(MUL) / LINES).toFixed(2) },
          { label: 'With the zeros written', value: fmtInt(h.length * down) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The filter’s response at the fast rate, and the copies of the tone', x: { label: 'frequency (kHz)' }, y: { label: 'gain (dB)' },
          series: [{ name: 'filter', points: curve }, { name: 'tone and copies', points: [[tone / 1000, dbOf(at(tone) / up)], ...copies.map((c): [number, number] => [c.from / 1000, dbOf(c.gain / up)])] }] },
      };
    }
  },
};
