// The view of the `fitted-values` trace adapter (savitzky-golay): the samples as grey dots, the window of the
// last one shown as a pale band and the fitted values as a line. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'fitted-values';

interface Step { n: number; start: number; value: number; moved: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const { samples: given, half } = (input ?? {}) as { samples?: unknown; half?: unknown };
    const samples = Array.isArray(given) ? given.map(Number) : [];
    const both = [...samples, ...all.map((u) => u.value)];
    const low = both.reduce((m, v) => Math.min(m, v), 0);
    const span = both.reduce((m, v) => Math.max(m, v), 0) - low || 1;
    const slot = W / Math.max(1, all.length);
    const x = (n: number): string => f((n + 0.5) * slot);
    const y = (v: number): string => f(H - 8 - ((v - low) / span) * (H - 16));
    const now = shown[shown.length - 1];
    const wide = Number.isInteger(half) ? 2 * Number(half) + 1 : 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples as dots, the window of the last value as a pale band and the fitted values as a line" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + (now && wide ? `<rect class="fill-green-100 dark:fill-green-900" x="${f(now.start * slot)}" width="${f(wide * slot)}" y="0" height="${H}"/>` : '')
      + samples.map((v, n) => `<circle class="fill-gray-500 dark:fill-gray-400" cx="${x(n)}" cy="${y(v)}" r="3"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${x(u.n)},${y(u.value)}`).join(' ')}"/>`
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" data-sample="${f(u.n)}" cx="${x(u.n)}" cy="${y(u.value)}" r="2"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: moved by ${u.moved.toFixed(4)} to ${u.value.toFixed(4)}, its window from sample ${Math.round(u.start) + 1}.` : 'No sample read yet.';
  },
};
