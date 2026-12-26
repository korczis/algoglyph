// The view of the `three-way-samples` trace adapter (state-variable-filter): three lanes, one below the other, with
// a bar for every sample in each: high, band and low. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'three-way-samples';

interface Step { n: number; share: number; low: number; band: number; high: number; energy: number }
const W = 640;
const LANE = 64;
const f = (v: number): string => v.toFixed(2);
const LANES = [['high', 'fill-blue-600 dark:fill-blue-500'], ['band', 'fill-green-600 dark:fill-green-500'], ['low', 'fill-purple-600 dark:fill-purple-500']] as const;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const top = all.reduce((m, u) => Math.max(m, Math.abs(u.high), Math.abs(u.band), Math.abs(u.low)), 0) || 1;
    const slot = W / Math.max(1, all.length);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three lanes with a bar for every sample: high above, band in the middle, low below" viewBox="0 0 ${W} ${3 * LANE}" class="w-full h-auto">`
      + LANES.map(([key, tone], lane) => {
        const middle = LANE * (lane + 0.5);
        return `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${middle}" y2="${middle}"/>`
          + shown.map((u) => {
            const tall = (Math.abs(u[key]) / top) * (LANE / 2 - 3);
            return `<rect class="${tone}" data-part="${key}" x="${f((u.n + 0.15) * slot)}" width="${f(slot * 0.7)}" y="${f(u[key] < 0 ? middle : middle - tall)}" height="${f(tall)}"/>`;
          }).join('')
          + `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${f(LANE * lane + 14)}">${key}</text>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: high ${u.high.toFixed(4)}, band ${u.band.toFixed(4)}, low ${u.low.toFixed(4)}; the integrators hold an energy of ${u.energy.toFixed(4)}.` : 'No sample read yet.';
  },
};
