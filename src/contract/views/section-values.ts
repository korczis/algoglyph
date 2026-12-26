// The view of the `section-values` trace adapter (butterworth-filter): the samples as grey bars, the values
// after the first section as a thin line and those after the last as a strong one, on one scale. Discovered
// by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'section-values';

interface Step { n: number; first: number; value: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number) : [];
    const top = [...samples, ...all.flatMap((u) => [u.first, u.value])].reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    const x = (n: number): string => f(((n + 0.5) / Math.max(1, all.length)) * W);
    const y = (v: number): string => f(H / 2 - (v / top) * (H / 2 - 6));
    const line = (of: (u: Step) => number): string => shown.map((u) => `${x(u.n)},${y(of(u))}`).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples as bars, the values after the first section as a dashed line and after the last as a full one" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + samples.map((v, n) => `<line class="stroke-gray-400 dark:stroke-gray-500" stroke-width="3" x1="${x(n)}" x2="${x(n)}" y1="${H / 2}" y2="${y(v)}"/>`).join('')
      + `<polyline fill="none" class="stroke-gray-600 dark:stroke-gray-300" stroke-width="1.5" stroke-dasharray="4 3" points="${line((u) => u.first)}"/>`
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${line((u) => u.value)}"/>`
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" data-sample="${f(u.n)}" cx="${x(u.n)}" cy="${y(u.value)}" r="3"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: ${u.first.toFixed(4)} after the first section, ${u.value.toFixed(4)} after the last.` : 'No sample read yet.';
  },
};
