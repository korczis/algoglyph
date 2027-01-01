// The view of the `kept-values` trace adapter (cic-decimator): above, the running sum when each value was
// kept, between the ends of its register; below, the value after the differences. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'kept-values';

interface Step { m: number; sum: number; value: number }
const W = 640;
const H = 80;
const GAP = 14;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const bits = Number((input as { bits?: unknown } | null)?.bits) || 8;
    const half = 2 ** (bits - 1);
    const top = Math.max(0, ...all.map((u) => Math.abs(u.value))) || 1;
    const x = (m: number): string => f(((m + 0.5) / Math.max(1, all.length)) * W);
    const row = (y: number, size: number, of: (u: Step) => number, look: string): string =>
      `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${y + H / 2}" y2="${y + H / 2}"/>`
      + shown.map((u) => `<line class="${look}" stroke-width="3" x1="${x(u.m)}" x2="${x(u.m)}" y1="${y + H / 2}" y2="${f(y + H / 2 - (of(u) / size) * (H / 2 - 3))}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The running sum in its register at every kept value, and the value after the differences below" viewBox="0 0 ${W} ${2 * H + GAP}" class="w-full h-auto">`
      + `<rect class="fill-none stroke-gray-300 dark:stroke-gray-600" x="0.5" y="2.5" width="${W - 1}" height="${H - 5}"/>`
      + row(0, half, (u) => u.sum, 'stroke-gray-500 dark:stroke-gray-400')
      + row(H + GAP, top, (u) => u.value, 'stroke-green-600 dark:stroke-green-500')
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" data-output="${f(u.m)}" cx="${x(u.m)}" cy="${f(H + GAP + H / 2 - (u.value / top) * (H / 2 - 3))}" r="3"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} outputs in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Output ${Math.round(u.m) + 1} of ${frames.length}: the running sum stands at ${Math.round(u.sum)}, the value is ${Math.round(u.value)}.` : 'No output made yet.';
  },
};
