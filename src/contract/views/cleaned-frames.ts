// The view of the `cleaned-frames` trace adapter (spectral-subtraction): the samples as grey stems and, below, for
// every frame a pale bar as high as the root of its energy and a green one for what is left of it.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'cleaned-frames';

interface Step { frame: number; from: number; before: number; after: number }
const W = 640;
const H = 170;
const MIDDLE = 45;
const FOOT = 165;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map((v) => Number(v) || 0) : [];
    const high = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    const loud = Math.sqrt(all.reduce((m, u) => Math.max(m, u.before), 0)) || 1;
    const slot = W / Math.max(1, samples.length);
    const wide = W / Math.max(1, all.length);
    const bar = (n: number, energy: number, tone: string, mark: string): string => {
      const tall = (Math.sqrt(Math.max(0, energy)) / loud) * 65;
      return `<rect class="${tone}"${mark} x="${f((n + 0.1) * wide)}" width="${f(wide * 0.8)}" y="${f(FOOT - tall)}" height="${f(tall)}"/>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples, and below them two bars for every frame: pale for its strength as it came, green for what is left once the noise is taken" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${MIDDLE}" y2="${MIDDLE}"/>`
      + samples.map((v, n) => {
        const tall = (Math.abs(v) / high) * (MIDDLE - 5);
        return `<rect class="fill-gray-500 dark:fill-gray-400" x="${f((n + 0.2) * slot)}" width="${f(slot * 0.6)}" y="${f(v < 0 ? MIDDLE : MIDDLE - tall)}" height="${f(tall)}"/>`;
      }).join('')
      + shown.map((u, n) => bar(n, u.before, 'fill-gray-300 dark:fill-gray-600', ` data-frame="${f(u.frame)}"`) + bar(n, u.after, 'fill-green-600 dark:fill-green-500', '')).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} frames in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Frame ${Math.round(u.frame) + 1} of ${frames.length}, from place ${Math.round(u.from)}: energy ${u.before.toFixed(4)}, and ${u.after.toFixed(4)} once the noise is taken.` : 'No frame read yet.';
  },
};
