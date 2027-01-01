// Three pulses somewhere in noise, and a filter shaped like the pulse that is drawn along the signal. The filter can
// be made shorter or longer than the pulse. How far the pulse rises out of the noise behind it is measured on noise
// alone and held against the bound that no filter passes.
import { mulberry32, noise } from '../../../src/engines/signal/input';
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const COUNT = 640;
const PULSES = 3;
const FRAMES = 64;
const WINDOWS = 4000;
const PART = 500;

/** A pulse of `size` samples: a biphase bit, a carrier switched on, or a biphase bit with rounded halves. */
export function pulseOf(kind: string, size: number): Float64Array {
  return Float64Array.from({ length: size }, (_, i) => {
    const t = (i + 0.5) / size;
    if (kind === 'burst') return 1;
    return kind === 'rounded' ? Math.sin(2 * Math.PI * t) : t < 0.5 ? 1 : -1;
  });
}

/** The score of the shape at every place it fits in. */
export function along(samples: ArrayLike<number>, shape: ArrayLike<number>, meter?: Meter): Float64Array {
  const out = new Float64Array(Math.max(0, samples.length - shape.length + 1));
  for (let at = 0; at < out.length; at++) for (let i = 0; i < shape.length; i++) out[at] += shape[i] * samples[at + i];
  meter?.add(MUL, out.length * shape.length);
  return out;
}

const energy = (v: ArrayLike<number>): number => Array.from(v).reduce((s, x) => s + x * x, 0);
const farthest = (v: ArrayLike<number>): number => Array.from(v).reduce((b, x, i, all) => (Math.abs(x) > Math.abs(all[b]) ? i : b), 0);

/** The largest answer of the shape to the pulse alone, squared, over the energy of the shape. */
export function rises(pulse: Float64Array, shape: Float64Array): number {
  const room = new Float64Array(pulse.length + 2 * shape.length);
  room.set(pulse, shape.length);
  const s = along(room, shape);
  return s[farthest(s)] ** 2 / energy(shape);
}

const db = (v: number): number => 10 * Math.log10(v);

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'select', key: 'pulse', label: 'Pulse', options: [{ value: 'biphase', label: 'biphase bit (RDS)' }, { value: 'burst', label: 'on-off burst (433 MHz)' }, { value: 'rounded', label: 'biphase bit, rounded' }], value: 'biphase' },
    { kind: 'range', key: 'size', label: 'Samples in a pulse', min: 8, max: 64, step: 4, value: 32 },
    { kind: 'range', key: 'noise', label: 'Noise (times the pulse)', min: 0.2, max: 3, step: 0.1, value: 0.8 },
    { kind: 'range', key: 'width', label: 'Length of the filter (pulses)', min: 0.25, max: 2, step: 0.25, value: 1 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const kind = String(params.pulse);
    const size = Number(params.size);
    const sigma = Number(params.noise);
    const rnd = mulberry32(seed);
    const pulse = pulseOf(kind, size);
    const shape = pulseOf(kind, Math.round(size * Number(params.width)));
    const lead = (shape.length - size) / 2;
    const sent = new Float64Array(COUNT);
    const places: number[] = [];
    for (let k = 0; k < PULSES; k++) {
      const third = COUNT / PULSES;
      const at = Math.round(third * k + third / 4 + rnd() * (third / 2 - size / 2));
      const sign = kind === 'burst' || rnd() < 0.5 ? 1 : -1;
      places.push(at);
      pulse.forEach((p, i) => { sent[at + i] += sign * p; });
    }
    const heard = noise(COUNT, rnd, sigma).map((v, n) => v + sent[n]);
    const strength = along(heard, shape, meter).map((v) => v / energy(shape));
    // the noise alone, one window beside the other, so that no two share a sample
    let power = 0;
    for (let w = 0; w < WINDOWS; w++) {
      power += along(noise(shape.length, rnd, sigma), shape, meter)[0] ** 2 / WINDOWS;
      if ((w + 1) % PART === 0) yield null; // a part to a frame: all at once would hold the page
    }
    const measured = db((rises(pulse, shape) * energy(shape)) / power);
    const bound = db(energy(pulse) / sigma ** 2);
    // the places that stand out most, no two closer than a pulse
    const rest = strength.slice();
    const found: number[] = [];
    for (let k = 0; k < PULSES; k++) {
      const at = farthest(rest);
      found.push(at);
      rest.fill(0, Math.max(0, at - size), at + size);
    }
    const right = places.filter((p) => found.some((at) => Math.abs(at + lead - p) <= size / 4)).length;
    const high = Math.max(...heard.map(Math.abs)) * 1.05;
    const tall = Math.max(1.2, ...strength.map(Math.abs)) * 1.05;
    const pairs = (v: ArrayLike<number>, by = 0): number[] => Array.from(v).flatMap((y, n) => [n + by, y]);
    const curve = (name: string): [number, number][] => Array.from({ length: 29 }, (_, k): [number, number] => {
      const w = 0.25 + k / 16;
      return [w, db(rises(pulseOf(name, 64), pulseOf(name, Math.round(64 * w))) / 64)];
    });
    const chart = { title: 'What a filter of another length loses', x: { label: 'length of the filter, pulses' }, y: { label: 'dB against a steady pulse' },
      series: [['biphase', 'biphase bit'], ['burst', 'on-off burst']].map(([name, label]) => ({ name: label, points: curve(name) })) };
    for (let frame = 1; frame <= FRAMES; frame++) {
      const upto = Math.ceil((strength.length * frame) / FRAMES);
      const at = upto - 1;
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the signal (pale), the pulses in it, the filter', range: [0, COUNT, -high, high], xLabel: 'sample', yLabel: 'signal', lines: [{ pts: pairs(heard), tone: -1, weight: 1, alpha: 153 }, { pts: pairs(sent), tone: 0.4, weight: 1.5 }, { pts: pairs(shape, at), tone: 0.75, weight: 2 }] },
          { kind: 'xy', title: 'the strength read at every place', range: [0, COUNT, -tall, tall], xLabel: 'sample', yLabel: 'strength', lines: [{ pts: [0, 0, COUNT, 0], tone: -1, alpha: 102 }, { pts: pairs(strength.subarray(0, upto), lead), tone: 0.4, weight: 1.5 }], dots: found.filter((n) => n < upto).map((n) => ({ x: n + lead, y: strength[n], tone: 0.75, r: 5 })) },
        ],
        stats: [
          { label: 'Pulse over noise in one sample', value: `${db(energy(pulse) / size / sigma ** 2).toFixed(2)} dB` },
          { label: 'Pulse over noise behind the filter (measured)', value: `${measured.toFixed(2)} dB` },
          { label: 'No filter gets more than', value: `${bound.toFixed(2)} dB` },
          { label: 'Pulses found', value: `${right} of ${PULSES}` },
        ],
        counts: meter.snapshot(),
        chart,
      };
    }
  },
};
