// The view of the `transformed-coefficients` trace adapter (bilinear-transform): two lanes of bars, the polynomial
// above the line and the one below, as they stand after the power taken last. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'transformed-coefficients';

interface Step { power: number; place: number; top: number; low: number }
const W = 640;
const LANE = 90;
const f = (v: number): string => v.toFixed(2);
const LANES = [['top', 'above', 'fill-blue-600 dark:fill-blue-500'], ['low', 'below', 'fill-green-600 dark:fill-green-500']] as const;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const power = shown.at(-1)?.power;
    const now = shown.filter((u) => u.power === power);
    const slot = W / Math.max(1, ...all.map((u) => u.place + 1));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two lanes with a bar for every coefficient: the polynomial above the line and the one below it" viewBox="0 0 ${W} ${2 * LANE}" class="w-full h-auto">`
      + LANES.map(([key, word, tone], lane) => {
        const middle = LANE * (lane + 0.5);
        const high = all.filter((u) => u.power === power).reduce((m, u) => Math.max(m, Math.abs(u[key])), 0) || 1;
        return `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${middle}" y2="${middle}"/>`
          + now.map((u) => {
            const tall = (Math.abs(u[key]) / high) * (LANE / 2 - 6);
            return `<rect class="${tone}" data-lane="${key}" x="${f((u.place + 0.25) * slot)}" width="${f(slot * 0.5)}" y="${f(u[key] < 0 ? middle : middle - tall)}" height="${f(tall)}"/>`;
          }).join('')
          + `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${f(LANE * lane + 14)}">${word}</text>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} coefficients in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const u = (frames as Step[])[k - 1];
    return u ? `Coefficient ${k} of ${frames.length}, down to power ${Math.round(u.power)} of s, delay ${Math.round(u.place)}: ${u.top.toFixed(4)} above the line, ${u.low.toFixed(4)} below.` : 'No coefficient yet.';
  },
};
