// The view of the `recursion-samples` trace adapter (goertzel-algorithm): the samples as bars above,
// the recursion's s[n] as a line below, each strip on its own scale, drawn as far as the samples
// shown. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'recursion-samples';

interface Step { n: number; x: number; s: number }
const W = 640;
const H = 90;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const most = (key: 'x' | 's'): number => Math.max(...all.map((u) => Math.abs(u[key]))) || 1;
    const topX = most('x');
    const topS = most('s');
    const at = (n: number): number => ((n + 0.5) / Math.max(1, all.length)) * W;
    const up = (v: number, top: number, strip: number): string => f(strip * H + H / 2 - (v / top) * (H / 2 - 6));
    const axis = (strip: number): string => `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${up(0, 1, strip)}" y2="${up(0, 1, strip)}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples above and the recursion's value after each below" viewBox="0 0 ${W} ${2 * H}" class="w-full h-auto">`
      + axis(0) + axis(1)
      + shown.map((u) => `<line class="stroke-gray-500 dark:stroke-gray-400" stroke-width="2" data-sample="${f(u.n)}" x1="${f(at(u.n))}" x2="${f(at(u.n))}" y1="${up(0, 1, 0)}" y2="${up(u.x, topX, 0)}"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${f(at(u.n))},${up(u.s, topS, 1)}`).join(' ')}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${u.n + 1} of ${frames.length}: x = ${u.x.toPrecision(4)}, s = ${u.s.toPrecision(6)}.` : 'No sample read yet.';
  },
};
