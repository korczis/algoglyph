// One sample height after another between two levels, each rounded many times with fresh noise: the mean of the error
// and its power against the place, for the dither chosen. Beside it a tone lower than half a step goes through the same rounding.
import { num, str } from '../../../src/core/plate';
import { fmt, pct } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

export type Kind = 'none' | 'even' | 'triangle';

/** The level a height goes to, both in steps, after noise made of the two numbers. */
export function toLevel(kind: Kind, x: number, u: number, v: number): number {
  return Math.floor(x + (kind === 'triangle' ? u + v - 1 : kind === 'even' ? u - 0.5 : 0) + 0.5);
}

/** The mean error and its power that belong to a place from 0 to 1 between two levels. */
export function theory(kind: Kind, f: number): [number, number] {
  if (kind === 'triangle') return [0, 0.25];
  if (kind === 'even') return [0, f * (1 - f)];
  const e = f < 0.5 ? -f : 1 - f;
  return [e, e * e];
}

const PLACES = 33;
const FRAMES = 50;
const PERIOD = 64;
const TONE = 16384;
const grid = Array.from({ length: 201 }, (_, i) => i / 200);
const lineOf = (kind: Kind, which: 0 | 1): [number, number][] => grid.map((f) => [f, theory(kind, f)[which]]);

export interface DitherResult { mean: number[]; power: number[]; left: number }

export const kernel: StochasticKernel<DitherResult> = {
  params: [
    { kind: 'select', key: 'dither', label: 'Dither', value: 'triangle', options: [{ value: 'none', label: 'none' }, { value: 'even', label: 'even, one step wide' }, { value: 'triangle', label: 'triangular, two steps wide' }], rebuild: true },
    { kind: 'range', key: 'tries', label: 'Roundings at every place', min: 500, max: 8000, step: 500, value: 4000, rebuild: true },
    { kind: 'range', key: 'quiet', label: 'Height of the quiet tone, in steps', min: 0.1, max: 2, step: 0.1, value: 0.4, rebuild: true },
  ],
  chart: { title: 'Largest mean error at any place', x: { label: 'roundings at a place', log: true }, y: { label: 'steps', log: true } },
  *run(ops, cfg) {
    const kind = str(cfg, 'dither') as Kind;
    const tries = num(cfg, 'tries');
    const quiet = num(cfg, 'quiet');
    const places = Array.from({ length: PLACES }, (_, i) => (i + 0.5) / PLACES);
    const sum = new Float64Array(PLACES);
    const squares = new Float64Array(PLACES);
    let mean: number[] = [];
    let power: number[] = [];
    let [done, heard, against] = [0, 0, 0];
    for (let k = 1; k <= FRAMES; k++) {
      const end = Math.max(k, Math.round(tries * (k / FRAMES) ** 2));
      for (; done < end; done++) {
        for (let i = 0; i < PLACES; i++) {
          const e = ops.evaluate(toLevel, kind, places[i], ops.rnd(), ops.rnd()) - places[i];
          sum[i] += e;
          squares[i] += e * e;
        }
      }
      for (const until = Math.round((TONE * k) / FRAMES); heard < until; heard++) {
        const wave = Math.sin((2 * Math.PI * heard) / PERIOD);
        against += wave * ops.evaluate(toLevel, kind, quiet * wave, ops.rnd(), ops.rnd());
      }
      mean = Array.from(sum, (s) => s / done);
      power = Array.from(squares, (s) => s / done);
      const worst = Math.max(...mean.map(Math.abs));
      const left = (2 * against) / heard / quiet;
      ops.point('measured', done, worst);
      const dots = (y: number[]): [number, number][] => places.map((f, i) => [f, y[i]]);
      const others = (['none', 'even', 'triangle'] as const).filter((other) => other !== kind);
      ops.frame([
        { kind: 'plot', title: 'mean of the error', x: [0, 1], y: [-0.6, 0.6], lines: [{ pts: lineOf(kind, 0), tone: 0.3, weight: 2 }], dots: [{ pts: dots(mean), tone: 0.75, size: 3 }] },
        { kind: 'plot', title: 'power of the error', x: [0, 1], y: [0, 0.3], lines: [...others.map((other) => ({ pts: lineOf(other, 1), tone: -1, weight: 1, alpha: 0.35, dash: true })), { pts: lineOf(kind, 1), tone: 0.3, weight: 2 }], dots: [{ pts: dots(power), tone: 0.75, size: 3 }] },
      ], [
        { label: 'Roundings at every place', value: fmt(done) },
        { label: 'Largest mean error, in steps', value: fmt(worst, 3) },
        { label: 'Least power, in steps squared', value: fmt(Math.min(...power), 3) },
        { label: 'Most power, in steps squared', value: fmt(Math.max(...power), 3) },
        { label: 'Of the quiet tone is left', value: pct(left) },
      ]);
      yield;
    }
    return { mean, power, left: (2 * against) / TONE / quiet };
  },
};
