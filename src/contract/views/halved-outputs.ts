// The view of the `halved-outputs` trace adapter (halfband-decimation): the sample in the middle of the
// filter as an open dot, the value as a filled one, and the line between them what the filter changed.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'halved-outputs';

interface Step { m: number; centre: number; pairs: number; value: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const top = Math.max(0, ...all.flatMap((u) => [Math.abs(u.value), Math.abs(u.centre)])) || 1;
    const x = (m: number): string => f(((m + 0.5) / Math.max(1, all.length)) * W);
    const y = (v: number): string => f(H / 2 - (v / top) * (H / 2 - 6));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The sample in the middle of the filter and the value that comes out, at every output" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + shown.map((u) => `<line class="stroke-gray-400 dark:stroke-gray-500" x1="${x(u.m)}" x2="${x(u.m)}" y1="${y(u.centre)}" y2="${y(u.value)}"/><circle class="fill-none stroke-gray-500 dark:stroke-gray-400" cx="${x(u.m)}" cy="${y(u.centre)}" r="4"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${x(u.m)},${y(u.value)}`).join(' ')}"/>`
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" data-output="${f(u.m)}" cx="${x(u.m)}" cy="${y(u.value)}" r="3"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} outputs in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Output ${Math.round(u.m) + 1} of ${frames.length}: half of ${u.centre.toFixed(4)} and ${u.pairs.toFixed(4)} from the pairs make ${u.value.toFixed(4)}.` : 'No output made yet.';
  },
};
