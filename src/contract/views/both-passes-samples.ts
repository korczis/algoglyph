// The view of the `both-passes-samples` trace adapter (zero-phase-filtfilt): two lanes with a bar for every sample,
// the forward pass above and both passes below, each before a grey bar for the sample that came in.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'both-passes-samples';

interface Step { n: number; forward: number; value: number }
const W = 640;
const LANE = 90;
const f = (v: number): string => v.toFixed(2);
const LANES = [['forward', 'one pass', 'fill-blue-600 dark:fill-blue-500'], ['value', 'both', 'fill-green-600 dark:fill-green-500']] as const;

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number).filter(Number.isFinite).slice(0, all.length) : [];
    const top = Math.max(all.reduce((m, u) => Math.max(m, Math.abs(u.forward), Math.abs(u.value)), 0), samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0)) || 1;
    const slot = W / Math.max(1, all.length);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two lanes with a bar for every sample: one pass above, both passes below, before what came in, grey" viewBox="0 0 ${W} ${2 * LANE}" class="w-full h-auto">`
      + LANES.map(([key, word, tone], lane) => {
        const middle = LANE * (lane + 0.5);
        const bar = (n: number, v: number, wide: number, cls: string, mark: string): string => {
          const tall = (Math.abs(v) / top) * (LANE / 2 - 6);
          return `<rect class="${cls}"${mark} x="${f((n + (1 - wide) / 2) * slot)}" width="${f(slot * wide)}" y="${f(v < 0 ? middle : middle - tall)}" height="${f(tall)}"/>`;
        };
        return `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${middle}" y2="${middle}"/>`
          + samples.map((v, n) => bar(n, v, 0.9, 'fill-gray-300 dark:fill-gray-600', '')).join('')
          + shown.map((u) => bar(u.n, u[key], 0.45, tone, ` data-pass="${key}"`)).join('')
          + `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${f(LANE * lane + 14)}">${word}</text>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: ${u.forward.toFixed(4)} after one pass, ${u.value.toFixed(4)} after both.` : 'No sample read yet.';
  },
};
