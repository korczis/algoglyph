// The view of the `learning-samples` trace adapter (lms-adaptive-filter): the wanted value of every sample as
// a grey dot, the guess as a line, and below them the size of the error as bars. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'learning-samples';

interface Step { n: number; guess: number; error: number; power: number }
const W = 640;
const H = 170;
const TOP = 110;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const high = all.reduce((m, u) => Math.max(m, Math.abs(u.guess), Math.abs(u.guess + u.error)), 0) || 1;
    const worst = all.reduce((m, u) => Math.max(m, Math.abs(u.error)), 0) || 1;
    const slot = W / Math.max(1, all.length);
    const x = (n: number): string => f((n + 0.5) * slot);
    const y = (v: number): string => f(TOP / 2 - (v / high) * (TOP / 2 - 5));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The wanted values as dots, the guesses as a line, and the size of every error as a bar below" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + all.map((u) => `<circle class="fill-gray-500 dark:fill-gray-400" cx="${x(u.n)}" cy="${y(u.guess + u.error)}" r="3"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${x(u.n)},${y(u.guess)}`).join(' ')}"/>`
      + shown.map((u) => { const tall = (Math.abs(u.error) / worst) * (H - TOP - 6); return `<rect class="fill-red-500 dark:fill-red-400" data-sample="${f(u.n)}" x="${f((u.n + 0.1) * slot)}" width="${f(slot * 0.8)}" y="${f(H - tall)}" height="${f(tall)}"/>`; }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: guessed ${u.guess.toFixed(4)}, off by ${u.error.toFixed(4)}.` : 'No sample read yet.';
  },
};
