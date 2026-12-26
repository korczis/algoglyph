// The view of the `hall-samples` trace adapter (schroeder-reverb): what the combs give as a grey stem and,
// beside it, the value that went out as a green one. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'hall-samples';

interface Step { n: number; ring: number; value: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const high = all.reduce((m, u) => Math.max(m, Math.abs(u.ring), Math.abs(u.value)), 0) || 1;
    const slot = W / Math.max(1, all.length);
    const stem = (at: number, v: number, tone: string, mark: string): string => {
      const tall = (Math.abs(v) / high) * (H / 2 - 6);
      return `<rect class="${tone}"${mark} x="${f(at * slot)}" width="${f(slot * 0.36)}" y="${f(v < 0 ? H / 2 : H / 2 - tall)}" height="${f(tall)}"/>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="For every sample two bars from the middle: the mean of the combs, grey, and what comes out of the hall, green" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + shown.map((u) => stem(u.n + 0.12, u.ring, 'fill-gray-400 dark:fill-gray-500', '')).join('')
      + shown.map((u) => stem(u.n + 0.52, u.value, 'fill-green-600 dark:fill-green-500', ` data-sample="${f(u.n)}"`)).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: the combs give ${u.ring.toFixed(4)}, ${u.value.toFixed(4)} comes out of the hall.` : 'No sample read yet.';
  },
};
