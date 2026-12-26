// The view of the `dithered-samples` trace adapter (tpdf-dither): the levels as lines, each sample as an empty mark,
// a stroke to where its noise moves it, and a full mark on the level taken.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'dithered-samples';

interface Step { n: number; dither: number; level: number; value: number; error: number }
const W = 640;
const H = 220;
const PAD = 14;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = input as { samples?: unknown; step?: unknown } | null;
    const step = Number(given?.step) > 0 && Number.isFinite(Number(given?.step)) ? Number(given?.step) : 1;
    const samples = Array.isArray(given?.samples) ? given.samples.map(Number).filter(Number.isFinite).slice(0, all.length) : [];
    const heights = [...samples.map((v) => v / step), ...all.map((u) => u.level)];
    const low = Math.floor(heights.reduce((m, v) => Math.min(m, v), 0)) - 1;
    const high = Math.ceil(heights.reduce((m, v) => Math.max(m, v), 0)) + 1;
    const slot = W / Math.max(1, all.length);
    const px = (n: number): string => f((n + 0.5) * slot);
    const py = (v: number): string => f(H - PAD - ((v - low) / (high - low)) * (H - 2 * PAD));
    // of very many levels only some are drawn
    const every = Math.max(1, Math.ceil((high - low) / 24));
    const lines = Array.from({ length: Math.floor((high - low) / every) + 1 }, (_, i) => low + i * every);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Levels as lines; every sample as an empty mark, a stroke to where its noise moves it and a full mark on the level taken" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + lines.map((v) => `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${py(v)}" y2="${py(v)}"/>`).join('')
      + samples.map((v, n) => `<circle fill="none" stroke-width="1.5" class="stroke-gray-500 dark:stroke-gray-400" r="4" cx="${px(n)}" cy="${py(v / step)}"/>`).join('')
      + shown.map((u) => {
        const place = u.level - u.error / step;
        return `<line stroke-width="2" class="stroke-blue-600 dark:stroke-blue-500" x1="${px(u.n)}" x2="${px(u.n)}" y1="${py(place)}" y2="${py(place + u.dither)}"/>`
          + `<circle data-level="${Math.round(u.level)}" class="fill-green-600 dark:fill-green-500" r="4" cx="${px(u.n)}" cy="${py(u.level)}"/>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: with a noise of ${u.dither.toFixed(4)} steps it goes to level ${Math.round(u.level)}, an error of ${u.error.toFixed(4)}.` : 'No sample read yet.';
  },
};
