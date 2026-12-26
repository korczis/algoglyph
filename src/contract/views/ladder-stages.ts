// The view of the `ladder-stages` trace adapter (moog-ladder-filter): five lanes, one below the other, with a bar for
// every sample in each: what entered the ladder, and what left each of its four stages. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'ladder-stages';

interface Step { n: number; pull: number; fed: number; first: number; second: number; third: number; value: number }
const W = 640;
const LANE = 44;
const f = (v: number): string => v.toFixed(2);
const LANES = [['fed', 'enters', 'fill-gray-500 dark:fill-gray-400'], ['first', 'stage 1', 'fill-blue-600 dark:fill-blue-500'], ['second', 'stage 2', 'fill-purple-600 dark:fill-purple-500'],
  ['third', 'stage 3', 'fill-yellow-500 dark:fill-yellow-400'], ['value', 'stage 4, the output', 'fill-green-600 dark:fill-green-500']] as const;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const top = all.reduce((m, u) => Math.max(m, ...LANES.map(([k]) => Math.abs(u[k]))), 0) || 1;
    const slot = W / Math.max(1, all.length);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five lanes with a bar for every sample: what enters the ladder above, then what leaves each of its four stages" viewBox="0 0 ${W} ${LANES.length * LANE}" class="w-full h-auto">`
      + LANES.map(([key, name, tone], lane) => {
        const middle = LANE * (lane + 0.5);
        return `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${middle}" y2="${middle}"/>`
          + shown.map((u) => {
            const tall = (Math.abs(u[key]) / top) * (LANE / 2 - 3);
            return `<rect class="${tone}" data-part="${key}" x="${f((u.n + 0.15) * slot)}" width="${f(slot * 0.7)}" y="${f(u[key] < 0 ? middle : middle - tall)}" height="${f(tall)}"/>`;
          }).join('')
          + `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${LANE * lane + 13}">${name}</text>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: ${u.fed.toFixed(4)} enters; the stages leave ${u.first.toFixed(4)}, ${u.second.toFixed(4)}, ${u.third.toFixed(4)} and ${u.value.toFixed(4)}.` : 'No sample read yet.';
  },
};
