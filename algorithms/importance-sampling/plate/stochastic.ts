// The chance that a normal number lies beyond a far threshold, sought twice with the same number of draws: by
// plain draws, of which hardly any gets there, and by draws moved to the threshold and weighed. The spread of
// the weighed draws is measured and held against its formula, as the number of plain draws that one is worth.
import { num } from '../../../src/core/plate';
import { fmt } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

/** The chance of a normal number beyond x > 0, by its continued fraction. */
export function beyond(x: number): number {
  let below = x;
  for (let k = 300; k > 0; k--) below = x + k / below;
  return Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI) / below;
}

/** How much a draw at z counts when the normal is drawn around `shift` instead of 0. */
export const weightAt = (z: number, shift: number): number => Math.exp((shift * shift) / 2 - shift * z);

/** By how much the spread of one plain draw exceeds that of one moved by `shift`, as variances. */
export function worth(threshold: number, shift: number): number {
  const p = beyond(threshold);
  return (p * (1 - p)) / (Math.exp(shift * shift) * beyond(threshold + shift) - p * p);
}

const FRAMES = 60;
const MILLION = 1e6;

export interface ImportanceResult { estimate: number; exact: number; error: number; plain: number; worth: number }

export const kernel: StochasticKernel<ImportanceResult> = {
  params: [
    { kind: 'range', key: 'threshold', label: 'Threshold, in standard deviations', min: 1, max: 6, step: 0.25, value: 4, rebuild: true },
    { kind: 'range', key: 'shift', label: 'Middle of the draws', min: 0, max: 8, step: 0.25, value: 4, rebuild: true },
    { kind: 'range', key: 'draws', label: 'Draws of each kind', min: 2000, max: 50000, step: 1000, value: 20000, rebuild: true },
  ],
  chart: { title: 'Standard error over the chance sought', x: { label: 'draws', log: true }, y: { label: 'share', log: true } },
  *run(ops, cfg) {
    const threshold = num(cfg, 'threshold');
    const shift = num(cfg, 'shift');
    const draws = num(cfg, 'draws');
    const exact = beyond(threshold);
    const formula = worth(threshold, shift);
    const digits = exact * MILLION < 1 ? 7 : 4;
    // one normal number for two even ones
    const normal = (): number => Math.sqrt(-2 * Math.log(1 - ops.rnd())) * Math.cos(2 * Math.PI * ops.rnd());
    const reach: [number, number] = [-4, Math.max(threshold, shift) + 4];
    const bell = (middle: number): [number, number][] => Array.from({ length: 121 }, (_, k) => {
      const x = reach[0] + ((reach[1] - reach[0]) * k) / 120;
      return [x, Math.exp(-((x - middle) ** 2) / 2)];
    });
    const asked = bell(0);
    const drawn = bell(shift);
    const seen: [number, number][] = [];
    const moved: [number, number][] = [];
    const plainly: [number, number][] = [];
    let done = 0;
    let hits = 0;
    let sum = 0;
    let squares = 0;
    let error = 0;
    let gain = 0;
    for (let f = 1; f <= FRAMES; f++) {
      const end = Math.max(1, Math.round(draws * (f / FRAMES) ** 2));
      for (; done < end; done++) {
        if (normal() > threshold) hits++;
        const z = shift + normal();
        if (z <= threshold) { if (done % 50 === 0) seen.push([z, 0.03]); continue; }
        const w = weightAt(z, shift);
        if (done % 50 === 0) seen.push([z, 0.03]);
        sum += w;
        squares += w * w;
      }
      const estimate = sum / done;
      const variance = squares / done - estimate * estimate;
      error = Math.sqrt(variance / done);
      gain = variance > 0 ? (exact * (1 - exact)) / variance : 0;
      moved.push([done, estimate / exact]);
      plainly.push([done, Math.min(3, hits / done / exact)]);
      if (error > 0) ops.point('moved and weighed', done, error / exact);
      ops.point('plain, by the formula', done, Math.sqrt((1 - exact) / exact / done));
      ops.frame([
        { kind: 'plot', title: 'both curves, and draws', x: reach, y: [0, 1.05], lines: [{ pts: asked, tone: -1, weight: 1.5 }, { pts: drawn, tone: 0.75, weight: 2 }], dots: [{ pts: seen.slice(-300), tone: 0.75, size: 3, alpha: 0.6 }], marks: [{ x: threshold, label: 'threshold', dash: true }] },
        { kind: 'plot', title: 'estimate over exact', x: [0, draws], y: [0, 3], lines: [{ pts: [...plainly], tone: -1, weight: 1.5 }, { pts: [...moved], tone: 0.75, weight: 2 }], marks: [{ y: 1, dash: true }] },
      ], [
        { label: 'Draws of each kind', value: fmt(done) },
        { label: 'Estimate, in a million', value: fmt(estimate * MILLION, digits) },
        { label: 'Exact, in a million', value: fmt(exact * MILLION, digits) },
        { label: 'Estimate over exact', value: fmt(estimate / exact, 4) },
        { label: 'Its standard error, of the exact', value: fmt(error / exact, 4) },
        { label: 'Plain draws beyond the threshold', value: fmt(hits) },
        { label: 'Plain draws that one is worth', value: fmt(gain, 1) },
        { label: 'By the formula', value: fmt(formula, 1) },
      ]);
      yield;
    }
    return { estimate: sum / done, exact, error, plain: hits / done, worth: gain };
  },
};
