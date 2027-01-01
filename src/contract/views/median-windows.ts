// The view of the `median-windows` trace adapter (running-median-filter): the samples as bars, a pale bar for
// how far each window reaches and the medians as a line. Discovered by src/contract/views.ts. Numbers and
// fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'median-windows';

interface Step { n: number; left: number; came: number; low: number; high: number; value: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number) : [];
    const top = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    const slot = W / Math.max(1, all.length);
    const x = (n: number): string => f((n + 0.5) * slot);
    const y = (v: number): number => H / 2 - (v / top) * (H / 2 - 6);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples as bars, the reach of each window as a pale band and the medians as a line" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + shown.map((u) => `<rect class="fill-green-100 dark:fill-green-900" x="${f(u.n * slot)}" width="${f(slot)}" y="${f(y(u.high))}" height="${f(Math.max(1, y(u.low) - y(u.high)))}"/>`).join('')
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + samples.map((v, n) => `<line class="stroke-gray-500 dark:stroke-gray-400" stroke-width="3" x1="${x(n)}" x2="${x(n)}" y1="${H / 2}" y2="${f(y(v))}"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${x(u.n)},${f(y(u.value))}`).join(' ')}"/>`
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" data-sample="${f(u.n)}" cx="${x(u.n)}" cy="${f(y(u.value))}" r="3"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    const s = (v: number): string => String(Number(v.toFixed(4)));
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: ${s(u.left)} out, ${s(u.came)} in; from ${s(u.low)} to ${s(u.high)}, median ${s(u.value)}.` : 'No sample read yet.';
  },
};
