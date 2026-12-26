// The view of the `inverted-numbers` trace adapter (inverse-transform-sampling): the running sum of the bars as a
// rising line, and for every number the way from its height on the left to the line and down to the value.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'inverted-numbers';

interface Step { u: number; bar: number; within: number; value: number }
const W = 640;
const H = 220;
const PAD = 10;
const f = (v: number): string => v.toFixed(2);
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : []);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input ?? {}) as { edges?: unknown; weights?: unknown };
    const edges = numbers(given.edges);
    const weights = numbers(given.weights);
    const from = edges[0] ?? 0;
    const wide = (edges[edges.length - 1] ?? 1) - from || 1;
    const whole = weights.reduce((s, w) => s + w, 0) || 1;
    const px = (x: number): string => f(PAD + ((x - from) / wide) * (W - 2 * PAD));
    const py = (u: number): string => f(H - PAD - u * (H - 2 * PAD));
    let sum = 0;
    const line = edges.map((e, i) => { sum += i ? (weights[i - 1] ?? 0) : 0; return `${px(e)},${py(sum / whole)}`; }).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The share of the mass to the left of every place, rising from 0 to 1, and for every number a way across to the line and down to its value" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="${PAD}" x2="${W - PAD}" y1="${H - PAD}" y2="${H - PAD}"/>`
      + shown.map((s, k) => `<polyline fill="none" stroke-width="${k === shown.length - 1 ? 2.5 : 1}" class="stroke-green-600 dark:stroke-green-500" data-number="${k}" points="${PAD},${py(s.u)} ${px(s.value)},${py(s.u)} ${px(s.value)},${H - PAD}"/>`).join('')
      + `<polyline fill="none" stroke-width="2" class="stroke-gray-900 dark:stroke-white" points="${line}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} numbers in the trace the script emitted.`;
    const k = Math.max(0, Math.min(at, frames.length) - 1);
    const s = (frames as Step[])[k];
    return s ? `Number ${k + 1} of ${frames.length}: ${s.u.toFixed(4)} is reached in bar ${Math.round(s.bar) + 1}, ${s.within.toFixed(3)} of the way through, at ${s.value.toFixed(4)}.` : 'No number read yet.';
  },
};
