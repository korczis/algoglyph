// One click in a hall of Schroeder's design at 8000 samples a second. The tail is drawn as it grows; from it the
// time the hall takes to lose 60 dB is measured, by adding the energy up from the end, and held against the time
// asked for. The echoes of the first tenth of a second are counted before and after the allpass filters.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const RATE = 8000;
const VIEWS = 36;
/** Delays in milliseconds of the combs and the allpass filters in Schroeder's range of 30 to 45 ms, 5 and 1.7 ms. */
const COMBS = [29.7, 37.1, 41.1, 43.7];
const ALLPASSES = [5, 1.7];

/** The mean of the combs, and what the allpass filters make of it. */
export function reverb(x: ArrayLike<number>, combs: number[], allpasses: number[], decay: number, gain: number, meter?: Meter): { ring: Float64Array; value: Float64Array } {
  const ring = new Float64Array(x.length);
  for (const d of combs) {
    const line = new Float64Array(d);
    const g = decay ** d;
    for (let n = 0; n < x.length; n++) {
      const y = x[n] + g * line[n % d];
      line[n % d] = y;
      ring[n] += y / combs.length;
    }
  }
  const value = ring.slice();
  for (const d of allpasses) {
    const line = new Float64Array(d);
    for (let n = 0; n < x.length; n++) {
      const end = line[n % d];
      const fed = value[n] + gain * end;
      line[n % d] = fed;
      value[n] = end - gain * fed;
    }
  }
  meter?.add(MUL, (combs.length + 2 * allpasses.length) * x.length);
  return { ring, value };
}

/** The energy still to come after every sample, in dB of the whole. */
export function toCome(y: Float64Array): Float64Array {
  const sum = new Float64Array(y.length);
  for (let n = y.length - 1, s = 0; n >= 0; n--) {
    s += y[n] * y[n];
    sum[n] = s;
  }
  const all = sum[0] || 1;
  return sum.map((s) => 10 * Math.log10(Math.max(s / all, 1e-12)));
}

/** Samples for 60 dB, from the straight line through the decay between 5 and 35 dB down. */
export function sixty(db: Float64Array): number {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  db.forEach((v, i) => {
    if (v > -5 || v < -35) return;
    n += 1;
    sx += i;
    sy += v;
    sxx += i * i;
    sxy += i * v;
  });
  return (-60 * (n * sxx - sx * sx)) / (n * sxy - sx * sy);
}

/** The largest value of every step of `wide` samples, for drawing. */
const stems = (y: Float64Array, upto: number, wide: number): number[][] => {
  const out: number[][] = [];
  for (let at = 0; at < upto; at += wide) {
    let best = at;
    for (let n = at; n < Math.min(upto, at + wide); n++) if (Math.abs(y[n]) > Math.abs(y[best])) best = n;
    if (y[best] !== 0) out.push([best / RATE, 0, best / RATE, y[best]]);
  }
  return out;
};

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'time', label: 'Time to lose 60 dB (s)', min: 0.3, max: 3, step: 0.1, value: 1.2 },
    { kind: 'range', key: 'size', label: 'Size of the hall (times)', min: 0.3, max: 1.5, step: 0.05, value: 1 },
    { kind: 'range', key: 'gain', label: 'Gain of the allpass filters', min: 0, max: 0.8, step: 0.05, value: 0.7 },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const time = Number(params.time);
    const gain = Number(params.gain);
    const long = (ms: number[]): number[] => ms.map((v) => Math.max(1, Math.round((v * Number(params.size) * RATE) / 1000)));
    const combs = long(COMBS);
    const decay = 1e-3 ** (1 / (time * RATE));
    const count = Math.ceil(1.1 * time * RATE);
    const click = Float64Array.from({ length: count }, (_, n) => (n ? 0 : 1));
    const { ring, value } = reverb(click, combs, long(ALLPASSES), decay, gain, meter);
    yield null;
    const db = toCome(value);
    const found = sixty(db) / RATE;
    const heard = (y: Float64Array): number => y.subarray(0, RATE / 10).filter((v) => Math.abs(v) > 1e-3).length;
    const wide = Math.max(1, Math.round(count / 700));
    const top = value.reduce((m, v, n) => Math.max(m, n ? Math.abs(v) : 0), 0) * 1.15;
    const law = Array.from({ length: 9 }, (_, i): [number, number] => [(i * time) / 8, (-60 * i) / 8]);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.ceil((count * v) / VIEWS);
      const fall: number[] = [];
      for (let n = 0; n < upto; n += wide) fall.push(n / RATE, Math.max(-70, db[n]));
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'what one click leaves in the hall', range: [0, count / RATE, -top, top], xLabel: 's', yLabel: '', lines: [{ pts: [0, 0, count / RATE, 0], tone: -1, alpha: 0.4 }, ...stems(value, upto, wide).map((pts) => ({ pts: [pts[0], 0, pts[2], Math.max(-top, Math.min(top, pts[3]))], tone: 0.75, weight: 1 }))] },
          { kind: 'xy', title: 'the energy still to come, and the fall asked for', range: [0, count / RATE, -70, 3], xLabel: 's', yLabel: 'dB', lines: [{ pts: law.flat(), tone: -1, alpha: 0.7 }, { pts: fall, tone: 0.4, weight: 1.5 }] },
        ],
        stats: [
          { label: 'Time to lose 60 dB (measured)', value: `${found.toFixed(3)} s` },
          { label: 'Asked for', value: `${time.toFixed(3)} s` },
          { label: 'Echoes in the first tenth of a second', value: String(heard(value)) },
          { label: 'The same without the allpass filters', value: String(heard(ring)) },
          { label: 'Gains of the combs', value: combs.map((d) => (decay ** d).toFixed(3)).join(', ') },
        ],
        counts: meter.snapshot(),
        chart: { title: 'The energy still to come', x: { label: 'seconds' }, y: { label: 'dB' },
          series: [{ name: 'measured', points: Array.from({ length: 101 }, (_, i): [number, number] => [(i * (count - 1)) / 100 / RATE, db[Math.floor((i * (count - 1)) / 100)]]) }, { name: 'asked for', points: law }] },
      };
    }
  },
};
