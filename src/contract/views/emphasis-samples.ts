// The view of the `emphasis-samples` trace adapter (de-emphasis): the samples as grey bars and the values
// as a line over them, on one scale. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'emphasis-samples';

interface Step { n: number; change: number; value: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number) : [];
    const top = Math.max(0, ...samples.map(Math.abs), ...all.map((u) => Math.abs(u.value))) || 1;
    const x = (n: number): string => f(((n + 0.5) / Math.max(1, all.length)) * W);
    const y = (v: number): string => f(H / 2 - (v / top) * (H / 2 - 6));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples as bars and the filtered values as a line over them" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + samples.map((v, n) => `<line class="stroke-gray-400 dark:stroke-gray-500" stroke-width="3" x1="${x(n)}" x2="${x(n)}" y1="${H / 2}" y2="${y(v)}"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${x(u.n)},${y(u.value)}`).join(' ')}"/>`
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" data-sample="${f(u.n)}" cx="${x(u.n)}" cy="${y(u.value)}" r="3"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: changed by ${u.change.toFixed(4)} to ${u.value.toFixed(4)}.` : 'No sample read yet.';
  },
};
