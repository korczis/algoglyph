// Symbols sent as raised-cosine pulses, one after the other, and the eye: the line cut into pieces of two symbols and
// laid over itself. Where all the lines meet, the symbols can be read. Reading a little late shows what the slope of
// the spectrum is good for.
import { mulberry32 } from '../../../src/engines/signal/input';
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const PER = 20;
const SHOWN = 16;
const SENT = 100;

/** The raised-cosine pulse, `per` samples a symbol and `reach` symbols to either side. */
export function raisedCosine(per: number, reach: number, rolloff: number): Float64Array {
  const swing = (x: number): number => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  return Float64Array.from({ length: 2 * per * reach + 1 }, (_, i) => {
    const t = Math.abs(i - per * reach) / per;
    const u = 2 * rolloff * t;
    return (swing(t) * (Math.PI / 2) * swing((1 - u) / 2)) / (1 + u);
  });
}

/** Every symbol sends the pulse in its place, and the line is the sum. */
export function send(symbols: ArrayLike<number>, pulse: ArrayLike<number>, per: number, meter?: Meter): Float64Array {
  const line = new Float64Array(pulse.length + Math.max(0, symbols.length - 1) * per);
  for (let k = 0; k < symbols.length; k++) for (let i = 0; i < pulse.length; i++) line[k * per + i] += symbols[k] * pulse[i];
  meter?.add(MUL, symbols.length * pulse.length);
  return line;
}

/** The share of the energy of the pulse at frequencies above `edge`, a share of the symbol rate. */
export function beyond(pulse: ArrayLike<number>, per: number, edge: number): number {
  const middle = (pulse.length - 1) / 2;
  const steps = 16 * pulse.length;
  let [all, over] = [0, 0];
  for (let k = 0; k < steps; k++) {
    const share = ((k + 0.5) * per) / (2 * steps);
    let v = pulse[middle];
    for (let i = 1; i <= middle; i++) v += 2 * pulse[middle + i] * Math.cos((2 * Math.PI * share * i) / per);
    all += v * v;
    if (share > edge) over += v * v;
  }
  return over / all;
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'rolloff', label: 'Roll-off', min: 0, max: 1, step: 0.05, value: 0.35 },
    { kind: 'range', key: 'reach', label: 'Symbols to either side', min: 1, max: 8, step: 1, value: 5 },
    { kind: 'range', key: 'late', label: 'Read late by (share of a symbol)', min: 0, max: 0.4, step: 0.05, value: 0 },
    { kind: 'select', key: 'levels', label: 'Levels', options: [{ value: '2', label: 'two' }, { value: '4', label: 'four' }], value: '2' },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const rolloff = Number(params.rolloff);
    const reach = Number(params.reach);
    const levels = Number(params.levels);
    const late = Math.round(Number(params.late) * PER);
    const rnd = mulberry32(seed);
    const symbols = Float64Array.from({ length: SENT }, () => (2 * Math.floor(rnd() * levels) - levels + 1) / (levels - 1));
    const pulse = raisedCosine(PER, reach, rolloff);
    const line = send(symbols, pulse, PER, meter);
    const half = PER * reach;
    // how far off the readings are, and how much room is left between two levels
    const off = symbols.reduce((m, s, k) => Math.max(m, Math.abs(line[half + k * PER + late] - s)), 0);
    const open = Math.max(0, 1 - off * (levels - 1));
    const band = (1 + rolloff) / 2;
    const outside = beyond(pulse, PER, band);
    yield null;
    const high = 1.05 * line.reduce((m, v) => Math.max(m, Math.abs(v)), 1);
    const eye: { pts: number[]; tone: number; weight: number; alpha: number }[] = [];
    // only pieces that have a whole pulse of neighbours to either side
    for (let k = reach; k < SENT - reach - 1; k++) eye.push({ pts: Array.from({ length: 2 * PER + 1 }, (_, i) => [i / PER - 1, line[half + k * PER + i - PER]]).flat(), tone: 0.4, weight: 1, alpha: 89 });
    const chart = { title: 'The pulse for three roll-offs', x: { label: 'symbols from the middle' }, y: { label: 'pulse' },
      series: [0, 0.35, 1].map((b) => ({ name: `roll-off ${b}`, points: Array.from(raisedCosine(16, 5, b)).map((v, i): [number, number] => [i / 16 - 5, v]) })) };
    for (let k = 1; k <= SHOWN; k++) {
      const sofar = send(symbols.subarray(0, k), pulse, PER);
      const own = Array.from(pulse).flatMap((h, i) => [k - 1 + i / PER - reach, symbols[k - 1] * h]).filter((_, i, a) => a[i - (i % 2)] >= -1 && a[i - (i % 2)] <= SHOWN);
      const drawn = Array.from({ length: (SHOWN + 1) * PER + 1 }, (_, i) => [i / PER - 1, sofar[half - PER + i] ?? 0]).flat();
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the line, the last pulse (pale), the readings', range: [-1, SHOWN, -high, high], xLabel: 'symbol', yLabel: 'line', lines: [{ pts: own, tone: -1, weight: 2, alpha: 179 }, { pts: drawn, tone: 0.4, weight: 1.5 }], dots: Array.from({ length: k }, (_, i) => ({ x: i + late / PER, y: sofar[half + i * PER + late], tone: 0.75, r: 4 })) },
          { kind: 'xy', title: 'the eye: two symbols of the line at a time', range: [-1, 1, -high, high], xLabel: 'symbols from the instant', yLabel: 'line', lines: [...eye.slice(0, Math.ceil((eye.length * k) / SHOWN)), { pts: [late / PER, -high, late / PER, high], tone: 0.75, weight: 1.5 }] },
        ],
        stats: [
          { label: 'Furthest a reading is off', value: `${off.toFixed(4)} times the highest level` },
          { label: 'The eye is open', value: `${(100 * open).toFixed(1)} %` },
          { label: 'Band taken', value: `${band.toFixed(3)} of the symbol rate` },
          { label: 'Energy beyond the band', value: `${(100 * outside).toFixed(4)} %` },
        ],
        counts: meter.snapshot(),
        chart,
      };
    }
  },
};
