// The view of the `growing-filter` trace adapter (wiener-filter): above, the weights of the step as bars, with a
// grey outline where the last step will put them; below, the squared error left after every step so far.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'growing-filter';

interface Step { n: number; own: number; cross: number; weights: number[]; left: number }
const W = 640;
const H = 190;
const TOP = 110;
const f = (v: number): string => v.toFixed(2);
const short = (v: number): string => (v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e6) ? v.toExponential(2) : v.toFixed(4));

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const high = all.reduce((m, u) => u.weights.reduce((k, w) => Math.max(k, Math.abs(w)), m), 0) || 1;
    const most = all.reduce((m, u) => Math.max(m, u.left), 0) || 1;
    const slot = W / Math.max(1, all.length);
    const bar = (w: number, i: number, look: string): string => {
      const tall = (Math.abs(w) / high) * (TOP / 2 - 5);
      return `<rect ${look} x="${f((i + 0.15) * slot)}" width="${f(slot * 0.7)}" y="${f(w < 0 ? TOP / 2 : TOP / 2 - tall)}" height="${f(tall)}"/>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The weights of this step as bars, up or down, with the outline of the last ones; below, the squared error left after every step" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-500 dark:stroke-gray-400" x1="0" x2="${W}" y1="${TOP / 2}" y2="${TOP / 2}"/>`
      + (all.at(-1)?.weights ?? []).map((w, i) => bar(w, i, 'fill="none" class="stroke-gray-500 dark:stroke-gray-400"')).join('')
      + (shown.at(-1)?.weights ?? []).map((w, i) => bar(w, i, 'data-weight="now" class="fill-blue-600 dark:fill-blue-500"')).join('')
      + shown.map((u) => { const tall = Math.max(0, u.left / most) * (H - TOP - 8); return `<rect data-left="${f(u.n)}" class="fill-red-500 dark:fill-red-400" x="${f((u.n + 0.15) * slot)}" width="${f(slot * 0.7)}" y="${f(H - tall)}" height="${f(tall)}"/>`; }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} steps in the trace the script emitted, one weight more in each.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const u = (frames as Step[])[k - 1];
    return u ? `Weight ${k} of ${frames.length}: the best ${u.weights.length === 1 ? 'single weight leaves' : `${u.weights.length} weights leave`} a squared error of ${short(u.left)}.` : 'No weight computed yet.';
  },
};
