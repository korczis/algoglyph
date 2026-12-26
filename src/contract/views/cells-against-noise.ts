// The view of the `cells-against-noise` trace adapter (ca-cfar): every power as a grey stem, the threshold over
// each cell as a line, and the hits in green. The height is the square root of the power, so that the noise
// stays visible beside a target. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'cells-against-noise';

interface Step { n: number; noise: number; cells: number; threshold: number; hit: boolean }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { powers?: unknown } | null)?.powers;
    const powers = (Array.isArray(given) ? given : []).map((v) => Number(v) || 0);
    const high = Math.sqrt(Math.max(powers.reduce((m, v) => Math.max(m, v), 0), all.reduce((m, u) => Math.max(m, u.threshold), 0))) || 1;
    const slot = W / Math.max(1, all.length);
    const tall = (v: number): number => (Math.sqrt(Math.max(0, v)) / high) * (H - 10);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="For every cell a bar with its power, grey, or green when it is a hit, and a short line at its threshold" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + powers.slice(0, all.length).map((v, n) => `<rect class="${shown[n]?.hit ? 'fill-green-600 dark:fill-green-500' : 'fill-gray-400 dark:fill-gray-500'}" x="${f((n + 0.2) * slot)}" width="${f(slot * 0.6)}" y="${f(H - tall(v))}" height="${f(tall(v))}"/>`).join('')
      + shown.map((u) => `<line class="stroke-red-600 dark:stroke-red-400" stroke-width="2" data-cell="${f(u.n)}" x1="${f(u.n * slot)}" x2="${f((u.n + 1) * slot)}" y1="${f(H - tall(u.threshold))}" y2="${f(H - tall(u.threshold))}"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} cells in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Cell ${Math.round(u.n) + 1} of ${frames.length}: noise ${u.noise.toPrecision(4)} from ${Math.round(u.cells)} neighbours, threshold ${u.threshold.toPrecision(4)}, ${u.hit ? 'a hit' : 'no hit'}.` : 'No cell read yet.';
  },
};
