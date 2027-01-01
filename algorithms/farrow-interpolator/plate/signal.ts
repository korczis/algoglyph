// A tone read at a delay that swings back and forth, as a vibrato does it, by the cubic with fixed filters and by a
// straight line between two samples. The tone is known between its samples too, so every miss is measured.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const SIZE = 480;
const LONG = 9600;
const LEAD = 48;
const FRAMES = 40;

/** Four fixed filters, then Horner's rule in the part of the delay: nine multiplications, whatever the delay. */
export function readCubic(x: ArrayLike<number>, at: number, part: number, meter?: Meter): number {
  const [after, near, far, before] = [x[at + 1], x[at], x[at - 1], x[at - 2]];
  const c1 = far - after / 3 - near / 2 - before / 6;
  const c2 = (after + far) / 2 - near;
  const c3 = (before - after) / 6 + (near - far) / 2;
  meter?.add(MUL, 9);
  return ((c3 * part + c2) * part + c1) * part + near;
}

/** The straight line between the two samples the place lies between. */
export const readLine = (x: ArrayLike<number>, at: number, part: number): number => x[at] + part * (x[at - 1] - x[at]);

/** The largest miss of a tone of `f` turns a sample, read half-way between two samples: what is lost of its height. */
export const lostHalfWay = (f: number, cubic: boolean): number =>
  (cubic ? 1 - (9 * Math.cos(Math.PI * f) - Math.cos(3 * Math.PI * f)) / 8 : 1 - Math.cos(Math.PI * f));

/** `count` samples of the tone at a delay that swings `swings` times in SIZE samples. */
export function vibrato(count: number, f: number, depth: number, swings: number, meter?: Meter) {
  const wave = (t: number): number => Math.sin(2 * Math.PI * f * t);
  const x = Float64Array.from({ length: LEAD + count }, (_, i) => wave(i - LEAD));
  const delay = Float64Array.from({ length: count }, (_, n) => 1 + (depth / 2) * (1 - Math.cos((2 * Math.PI * swings * n) / SIZE)));
  const [exact, cubic, line] = [new Float64Array(count), new Float64Array(count), new Float64Array(count)];
  for (let n = 0; n < count; n++) {
    const whole = Math.floor(delay[n]);
    exact[n] = wave(n - delay[n]);
    cubic[n] = readCubic(x, LEAD + n - whole, delay[n] - whole, meter);
    line[n] = readLine(x, LEAD + n - whole, delay[n] - whole);
  }
  return { x: x.subarray(LEAD), delay, exact, cubic, line };
}

const largest = (a: Float64Array, b: Float64Array): number => a.reduce((m, v, n) => Math.max(m, Math.abs(v - b[n])), 0);
const db = (v: number): number => 20 * Math.log10(Math.max(v, 1e-9));

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'pitch', label: 'Pitch of the tone (share of the rate)', min: 0.01, max: 0.4, step: 0.01, value: 0.1 },
    { kind: 'range', key: 'depth', label: 'How far the delay swings (samples)', min: 1, max: 40, step: 1, value: 8 },
    { kind: 'range', key: 'swings', label: 'Swings in the picture', min: 1, max: 6, step: 1, value: 2 },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const pitch = Number(params.pitch);
    const depth = Number(params.depth);
    const swings = Number(params.swings);
    const { x, delay, exact, cubic, line } = vibrato(LONG, pitch, depth, swings, meter);
    yield null;
    const [missed, straight] = [largest(cubic, exact), largest(line, exact)];
    let steepest = 0;
    for (let n = 1; n < SIZE; n++) steepest = Math.max(steepest, Math.abs(delay[n] - delay[n - 1]));
    const tall = 1.1 * lostHalfWay(pitch, false);
    const pts = (y: (n: number) => number, to: number): number[] => Array.from({ length: to }, (_, n) => [n, y(n)]).flat();
    for (let i = 1; i <= FRAMES; i++) {
      const done = Math.round((SIZE * i) / FRAMES);
      yield {
        layout: [[0], [1], [2]],
        panels: [
          { kind: 'xy', title: 'the delay', range: [0, SIZE, 0, depth + 2], xLabel: 'sample', yLabel: 'samples', lines: [{ pts: pts((n) => delay[n], done), tone: 0.4, weight: 2 }] },
          { kind: 'xy', title: 'the tone (pale) and what comes out', range: [0, SIZE, -1.2, 1.2], xLabel: 'sample', yLabel: 'value', lines: [{ pts: pts((n) => x[n], SIZE), tone: -1, alpha: 89 }, { pts: pts((n) => cubic[n], done), tone: 0.75, weight: 2 }] },
          { kind: 'xy', title: 'the miss: straight line, cubic (bright)', range: [0, SIZE, -tall, tall], xLabel: 'sample', yLabel: 'miss', lines: [{ pts: pts((n) => line[n] - exact[n], done), tone: 0.4, weight: 1 }, { pts: pts((n) => cubic[n] - exact[n], done), tone: 0.75, weight: 2 }] },
        ],
        stats: [
          { label: 'Largest miss of the cubic', value: `${(100 * missed).toFixed(3)} %` },
          { label: 'Largest it can be, half-way', value: `${(100 * lostHalfWay(pitch, true)).toFixed(3)} %` },
          { label: 'Largest miss of a straight line', value: `${(100 * straight).toFixed(3)} %` },
          { label: 'Pitch bent by up to', value: `${(100 * steepest).toFixed(2)} %` },
          { label: 'Multiplications a sample', value: String(meter.get(MUL) / LONG) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Largest miss, by the pitch of the tone', x: { label: 'pitch, share of the rate' }, y: { label: 'dB' },
          series: [['straight line', false] as const, ['cubic', true] as const].map(([name, cubicly]) => ({ name, points: Array.from({ length: 40 }, (_, k): [number, number] => [(k + 1) / 100, db(lostHalfWay((k + 1) / 100, cubicly))]) })) },
      };
    }
  },
};
