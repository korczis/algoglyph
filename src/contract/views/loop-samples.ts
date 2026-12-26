// The view of the `loop-samples` trace adapter (digital-pll): the phase error as a dot a sample about
// its zero line, and the frequency the loop holds as a line below, drawn as far as the samples shown.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'loop-samples';

interface Step { n: number; phase: number; error: number; frequency: number }
const W = 640;
const H = 90;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const low = Math.min(0, ...all.map((u) => u.frequency));
    const span = Math.max(0, ...all.map((u) => u.frequency)) - low || 1;
    const at = (n: number): string => f(((n + 0.5) / Math.max(1, all.length)) * W);
    const line = (y: number): string => `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The phase error above and the frequency held below" viewBox="0 0 ${W} ${2 * H}" class="w-full h-auto">`
      + line(H / 2) + line(H)
      + shown.map((u) => `<circle class="fill-gray-500 dark:fill-gray-400" data-sample="${f(u.n)}" cx="${at(u.n)}" cy="${f(H / 2 - u.error * (H - 8))}" r="2.5"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${at(u.n)},${f(2 * H - 6 - ((u.frequency - low) / span) * (H - 12))}`).join(' ')}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: error ${u.error.toFixed(4)} turns, frequency ${u.frequency.toFixed(2)} Hz.` : 'No sample read yet.';
  },
};
