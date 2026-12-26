// One tone through a flanger. While the delay moves, the tone and its copy meet now in step, now against each
// other, and its strength rises and falls; the strength is read off at every moment and held against what the
// delay of that moment gives. The pitch of the copy alone is measured while the delay grows.
import { MUL, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';

const VIEWS = 40;

/** How a flanger is set. */
export interface Setting { delay: number; sweep: number; period: number; mix: number; back: number }

/** The delay at sample n: a triangle from `delay` to `delay + sweep` and back. */
export function lateAt(n: number, { delay, sweep, period }: Pick<Setting, 'delay' | 'sweep' | 'period'>): number {
  const p = n % period;
  return delay + (2 * sweep * Math.min(p, period - p)) / period;
}

/** The copy and the values that go out. */
export function flange(x: ArrayLike<number>, s: Setting, meter?: Meter): { copy: Float64Array; y: Float64Array } {
  const line = new Float64Array(x.length);
  const copy = new Float64Array(x.length);
  const y = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    const late = lateAt(n, s);
    const whole = Math.floor(late);
    const part = late - whole;
    copy[n] = (1 - part) * (line[n - whole] ?? 0) + part * (line[n - whole - 1] ?? 0);
    line[n] = x[n] + s.back * copy[n];
    y[n] = x[n] + s.mix * copy[n];
  }
  meter?.add(MUL, 4 * x.length);
  return { copy, y };
}

/** How strong a tone at `f`, a share of the rate, comes out while the delay is `late`. */
export function strength(f: number, late: number, mix: number, back: number): number {
  const c = Math.cos(2 * Math.PI * f * late);
  const s = -Math.sin(2 * Math.PI * f * late);
  // 1 + mix · D / (1 - back · D), with D the turn the delay gives
  return Math.hypot(1 + (mix - back) * c, (mix - back) * s) / Math.hypot(1 - back * c, back * s);
}

/** The turns at which a tone is weakest, the first of them: a half, or a whole one; null when no tone is weaker. */
export function dip(mix: number, back: number): number | null {
  const way = mix * (1 + (mix - back) * back);
  return way === 0 ? null : way > 0 ? 0.5 : 1;
}

const tone = (f: number, count: number, turn: number): Float64Array => Float64Array.from({ length: count }, (_, n) => Math.cos(2 * Math.PI * f * n - turn));

/** The pitch of the copy over the pitch of the tone, from how far it turns while the delay grows. */
export function pitch(f: number, s: Setting): number {
  const from = Math.ceil(s.period * 0.05 + s.delay + s.sweep);
  const to = Math.max(from + 2, Math.floor(s.period * 0.45));
  const [a, b] = [0, Math.PI / 2].map((turn) => flange(tone(f, to + 1, turn), { ...s, back: 0 }).copy);
  let turned = 0;
  for (let n = from; n < to; n++) turned += Math.atan2(b[n + 1] * a[n] - a[n + 1] * b[n], a[n + 1] * a[n] + b[n + 1] * b[n]);
  return turned / (2 * Math.PI * f * (to - from));
}

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'delay', label: 'Shortest delay (samples)', min: 1, max: 60, step: 0.5, value: 2 },
    { kind: 'range', key: 'sweep', label: 'The delay grows by (samples)', min: 0, max: 60, step: 0.5, value: 14 },
    { kind: 'range', key: 'period', label: 'One way up and down (samples)', min: 1000, max: 12000, step: 200, value: 4000 },
    { kind: 'range', key: 'mix', label: 'Copy added', min: -1, max: 1, step: 0.05, value: 1 },
    { kind: 'range', key: 'feedback', label: 'Copy fed in again', min: -0.9, max: 0.9, step: 0.05, value: 0 },
    { kind: 'range', key: 'tone', label: 'Tone sent in (of the rate)', min: 0.005, max: 0.05, step: 0.001, value: 0.04 },
  ],
  *run(params, _seed, meter: Meter): Generator<View | null> {
    const s: Setting = { delay: Number(params.delay), sweep: Number(params.sweep), period: Number(params.period), mix: Number(params.mix), back: Number(params.feedback) };
    const f = Number(params.tone);
    // one way up and down after the echoes of the start have died
    const rounds = s.back === 0 ? 1 : Math.ceil(Math.log(1e-4) / Math.log(Math.abs(s.back)));
    const start = s.period * Math.ceil(((s.delay + s.sweep + 1) * (rounds + 1)) / s.period);
    const count = start + s.period + 1;
    const a = flange(tone(f, count, 0), s, meter).y;
    const b = flange(tone(f, count, Math.PI / 2), s, meter).y;
    yield null;
    const every = Math.max(1, Math.floor(s.period / 400));
    const at = Array.from({ length: Math.floor(s.period / every) + 1 }, (_, i) => i * every);
    const law = at.map((n) => strength(f, lateAt(n, s), s.mix, s.back));
    const seen = at.map((n) => Math.hypot(a[start + n], b[start + n]));
    const miss = seen.reduce((m, v, i) => Math.max(m, Math.abs(v - law[i])), 0);
    const top = Math.max(...law, ...seen) * 1.1;
    const longest = s.delay + s.sweep;
    // the delays at which the tone and its copy stand against each other
    const against: { pts: number[]; tone: number; alpha: number }[] = [];
    const first = dip(s.mix, s.back);
    for (let k = first ?? Infinity; k / f <= longest + 2; k++) against.push({ pts: [0, k / f, s.period, k / f], tone: 0.75, alpha: 0.6 });
    const heard = pitch(f, s);
    const least = seen.indexOf(Math.min(...seen));
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.ceil((at.length * v) / VIEWS);
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: 'the delay, and the delays at which this tone is weakest', range: [0, s.period, 0, longest + 2], xLabel: 'samples', yLabel: 'samples late', lines: [...against, { pts: at.slice(0, upto).flatMap((n) => [n, lateAt(n, s)]), tone: 0.4, weight: 2 }] },
          { kind: 'xy', title: 'how strong the tone comes out: by the delay, and as measured', range: [0, s.period, 0, top], xLabel: 'samples', yLabel: 'times', lines: [{ pts: at.flatMap((n, i) => [n, law[i]]), tone: 0.4, weight: 1.5 }], dots: at.slice(0, upto).flatMap((n, i) => (i % 5 ? [] : [{ x: n, y: seen[i], tone: 0.75, r: 3 }])) },
        ],
        stats: [
          { label: 'The tone is weakest at a delay of', value: first === null ? 'none' : `${lateAt(at[least], s).toFixed(2)} samples` },
          { label: 'Weakest and strongest', value: `${seen[least].toFixed(3)} and ${Math.max(...seen).toFixed(3)} times` },
          { label: 'Largest miss of a moment', value: miss.toFixed(4) },
          { label: 'Pitch of the copy while the delay grows (measured)', value: `${(100 * heard).toFixed(3)} %` },
          { label: 'By the slope of the delay', value: `${(100 * (1 - (2 * s.sweep) / s.period)).toFixed(3)} %` },
          { label: 'The lowest notch sweeps between', value: first === null ? 'no notch' : `${(first / longest).toFixed(4)} and ${(first / s.delay).toFixed(4)} of the rate` },
        ],
        counts: meter.snapshot(),
        chart: { title: 'How strong every tone comes out, by the delay', x: { label: 'share of the rate' }, y: { label: 'times' },
          series: [s.delay, s.delay + s.sweep / 2, longest].map((d) => ({ name: `${d.toFixed(1)} samples late`, points: Array.from({ length: 201 }, (_, i): [number, number] => [i / 400, strength(i / 400, d, s.mix, s.back)]) })) },
      };
    }
  },
};
