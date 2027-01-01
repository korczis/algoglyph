// The view of the `moved-samples` trace adapter (nlms-adaptive-filter): the wanted value of every sample as a
// grey dot and the guess as a line; below them two bars a sample, the error before its move and the one after.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'moved-samples';

interface Step { n: number; guess: number; error: number; after: number; power: number }
const W = 640;
const H = 180;
const TOP = 110;
const f = (v: number): string => v.toFixed(2);
const short = (v: number): string => (v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e6) ? v.toExponential(2) : v.toFixed(4));
const BARS = [['error', 0.08, 'fill-red-500 dark:fill-red-400'], ['after', 0.5, 'fill-green-600 dark:fill-green-500']] as const;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const high = all.reduce((m, u) => Math.max(m, Math.abs(u.guess), Math.abs(u.guess + u.error)), 0) || 1;
    const worst = all.reduce((m, u) => Math.max(m, Math.abs(u.error), Math.abs(u.after)), 0) || 1;
    const slot = W / Math.max(1, all.length);
    const x = (n: number): string => f((n + 0.5) * slot);
    const y = (v: number): string => f(TOP / 2 - (v / high) * (TOP / 2 - 5));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The wanted values as dots and the guesses as a line; below them, for every sample, the size of the error before its move and after it" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + all.map((u) => `<circle class="fill-gray-500 dark:fill-gray-400" cx="${x(u.n)}" cy="${y(u.guess + u.error)}" r="3"/>`).join('')
      + `<polyline fill="none" class="stroke-blue-600 dark:stroke-blue-500" stroke-width="2" points="${shown.map((u) => `${x(u.n)},${y(u.guess)}`).join(' ')}"/>`
      + shown.map((u) => BARS.map(([key, at, colour]) => { const tall = (Math.abs(u[key]) / worst) * (H - TOP - 6); return `<rect class="${colour}" data-bar="${key}" x="${f((u.n + at) * slot)}" width="${f(slot * 0.4)}" y="${f(H - tall)}" height="${f(tall)}"/>`; }).join('')).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: off by ${short(u.error)}, and by ${short(u.after)} asked again after the move.` : 'No sample read yet.';
  },
};
