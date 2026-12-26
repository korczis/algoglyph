// Tones through a comb filter, one after another. Each is sent in until the echoes have settled and its
// strength is read off; the dots are held against the curve the two gains give. The strongest tooth and the
// deepest gap are measured the same way.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const TONES = 60;

/** The filter over a signal, one line of delay. */
export function comb(x: ArrayLike<number>, forward: number, back: number, delay: number, meter?: Meter): Float64Array {
  const line = new Float64Array(delay);
  const y = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    const end = line[n % delay];
    const fed = x[n] + back * end;
    line[n % delay] = fed;
    y[n] = fed + forward * end;
  }
  meter?.add(MUL, 2 * x.length);
  return y;
}

/** By how much a tone at `f`, a share of the rate, is made stronger. */
export function strength(f: number, forward: number, back: number, delay: number): number {
  const c = Math.cos(2 * Math.PI * f * delay);
  return Math.sqrt(Math.max(0, 1 + forward * forward + 2 * forward * c) / (1 + back * back - 2 * back * c));
}

/** The same, measured: the tone and its quarter turn go through, and the pair's size is read once settled. */
export function measured(f: number, forward: number, back: number, delay: number, meter?: Meter): number {
  const rounds = back === 0 ? 1 : Math.ceil(Math.log(1e-5) / Math.log(Math.abs(back)));
  const n = delay * (rounds + 1) + 1;
  const last = (turn: number): number => comb(Float64Array.from({ length: n }, (_, k) => Math.cos(2 * Math.PI * f * k - turn)), forward, back, delay, meter)[n - 1];
  return Math.hypot(last(0), last(Math.PI / 2));
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'forward', label: 'Gain of the echo that goes out', min: -1, max: 1, step: 0.05, value: 0 },
    { kind: 'range', key: 'back', label: 'Gain of the echo fed back', min: -0.95, max: 0.95, step: 0.05, value: 0.7 },
    { kind: 'range', key: 'delay', label: 'Length of the line', min: 1, max: 40, step: 1, value: 8 },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const forward = Number(params.forward);
    const back = Number(params.back);
    const delay = Number(params.delay);
    const whole = Math.abs(1 + forward) / (1 - back);
    const half = Math.abs(1 - forward) / (1 + back);
    // the teeth stand where the line holds whole turns, the gaps where it holds half a turn more, or the reverse
    const [tooth, gap] = whole >= half ? [0, 1 / (2 * delay)] : [1 / (2 * delay), 0];
    const high = measured(tooth, forward, back, delay, meter);
    const low = measured(gap, forward, back, delay, meter);
    yield null;
    const top = Math.max(whole, half);
    const long = 12 * delay;
    const click = comb(Float64Array.from({ length: long }, (_, n) => (n ? 0 : 1)), forward, back, delay);
    const curve = Array.from({ length: 1601 }, (_, i): [number, number] => [i / 3200, strength(i / 3200, forward, back, delay)]);
    const stems = Array.from(click, (u, n) => ({ pts: [n, 0, n, u], tone: 0.75, weight: 2 }));
    const dots: { x: number; y: number; tone: number; r: number }[] = [];
    let off = 0;
    for (let i = 0; i < TONES; i++) {
      const f = (i + 0.5) / (2 * TONES);
      const y = measured(f, forward, back, delay, meter);
      off = Math.max(off, Math.abs(y - strength(f, forward, back, delay)));
      dots.push({ x: f, y, tone: 0.75, r: 3 });
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'what one click becomes', range: [-1, long, -1.7, 1.7], xLabel: 'samples', yLabel: '', lines: [{ pts: [-1, 0, long, 0], tone: -1, alpha: 102 }, ...stems] },
          { kind: 'xy', title: 'how strong every tone comes out, and the tones as measured', range: [0, 0.5, 0, top * 1.1], xLabel: 'share of the rate', yLabel: 'times', lines: [{ pts: curve.flat(), tone: 0.4, weight: 1.5 }], dots: [...dots] },
        ],
        stats: [
          { label: 'Strongest tone (measured)', value: `${high.toFixed(3)} times` },
          { label: 'By the two gains', value: `${top.toFixed(3)} times` },
          { label: 'Weakest tone (measured)', value: `${low.toFixed(3)} times` },
          { label: 'Weakest by the two gains', value: `${Math.min(whole, half).toFixed(3)} times` },
          { label: 'From tooth to tooth', value: `${(1 / delay).toFixed(4)} of the rate` },
          { label: 'Largest miss of a tone', value: off.toFixed(5) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'How strong every tone comes out', x: { label: 'share of the rate' }, y: { label: 'times' },
          series: ([['one echo', 1, 0], ['fed back', 0, 0.7], ['fed back, turned round', 0, -0.7]] as const).map(([name, f, b]) => ({ name, points: Array.from({ length: 201 }, (_, k): [number, number] => [k / 400, strength(k / 400, f, b, delay)]) })) },
      };
    }
  },
};
