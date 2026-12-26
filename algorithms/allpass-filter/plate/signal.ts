// A click and a burst of one tone through an allpass filter. The click shows the row of echoes; the burst is
// weighed before and after, and the way its middle has moved is held against the delay the filter has at that
// frequency.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const COUNT = 16384;
const VIEWS = 30;
/** Half the width of the burst, in samples: long, so that it is close to a single tone. */
const WIDE = 1200;

/** The filter over a signal, one line of delay. */
export function allpass(x: ArrayLike<number>, gain: number, delay: number, meter?: Meter): Float64Array {
  const line = new Float64Array(delay);
  const y = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    const end = line[n % delay];
    const fed = x[n] + gain * end;
    line[n % delay] = fed;
    y[n] = end - gain * fed;
  }
  meter?.add(MUL, 2 * x.length);
  return y;
}

/** By how many samples a burst at `f`, a share of the rate, is late. */
export const late = (f: number, gain: number, delay: number): number => (delay * (1 - gain * gain)) / (1 + gain * gain - 2 * gain * Math.cos(2 * Math.PI * f * delay));

const energy = (v: Float64Array): number => v.reduce((s, u) => s + u * u, 0);
const middle = (v: Float64Array): number => v.reduce((s, u, n) => s + n * u * u, 0) / energy(v);

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'gain', label: 'Gain', min: -0.9, max: 0.9, step: 0.05, value: 0.6 },
    { kind: 'range', key: 'delay', label: 'Length of the line', min: 1, max: 40, step: 1, value: 8 },
    { kind: 'range', key: 'tone', label: 'Tone of the burst (share of the rate)', min: 0.01, max: 0.49, step: 0.005, value: 0.125 },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const gain = Number(params.gain);
    const delay = Number(params.delay);
    const tone = Number(params.tone);
    const at = COUNT / 2 - 1000;
    const burst = Float64Array.from({ length: COUNT }, (_, n) => Math.exp(-(((n - at) / WIDE) ** 2)) * Math.cos(2 * Math.PI * tone * (n - at)));
    const y = allpass(burst, gain, delay, meter);
    yield null;
    const long = Math.max(12 * delay, 24);
    const click = allpass(Float64Array.from({ length: long }, (_, n) => (n ? 0 : 1)), gain, delay);
    const moved = middle(y) - middle(burst);
    const law = late(tone, gain, delay);
    const span = delay * ((1 + Math.abs(gain)) / (1 - Math.abs(gain)));
    const curve = Array.from({ length: 401 }, (_, i): [number, number] => [i / 800, late(i / 800, gain, delay)]);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.ceil((long * v) / VIEWS);
      const stems = Array.from(click.subarray(0, upto), (u, n) => ({ pts: [n, 0, n, u], tone: 0.75, weight: 2 }));
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'what one click becomes', range: [-1, long, -1.05, 1.05], xLabel: 'samples', yLabel: '', lines: [{ pts: [-1, 0, long, 0], tone: -1, alpha: 0.4 }, ...stems] },
          { kind: 'xy', title: 'how late every frequency is, and the burst as measured', range: [0, 0.5, 0, span * 1.1], xLabel: 'share of the rate', yLabel: 'samples', lines: [{ pts: curve.slice(0, Math.ceil((401 * v) / VIEWS)).flat(), tone: 0.4, weight: 1.5 }], dots: v === VIEWS ? [{ x: tone, y: moved, tone: 0.75, r: 5 }] : [] },
        ],
        stats: [
          { label: 'The burst is late by (measured)', value: `${moved.toFixed(2)} samples` },
          { label: 'By the formula', value: `${law.toFixed(2)} samples` },
          { label: 'Energy out for energy in', value: `${((100 * energy(y)) / energy(burst)).toFixed(3)} %` },
          { label: 'Latest and earliest frequency', value: `${span.toFixed(1)} and ${((delay * delay) / span).toFixed(1)} samples` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'How late every frequency is', x: { label: 'share of the rate' }, y: { label: 'samples' },
          series: [0, 0.3, 0.6].map((g) => ({ name: `gain ${g}`, points: Array.from({ length: 101 }, (_, i): [number, number] => [i / 200, late(i / 200, g, delay)]) })) },
      };
    }
  },
};
