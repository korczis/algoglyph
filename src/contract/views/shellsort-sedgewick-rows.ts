// The view of the `shellsort-sedgewick-rows` trace adapter (Sedgewick Shellsort): one row per pass,
// the comparisons of its h-sort as a grey bar and the keys it shifted as an amber bar over it,
// both on the scale of the busiest pass, the increment h written beside them. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'shellsort-sedgewick-rows';

interface Row { step: number; gap: number; comparisons: number; shifts: number; writes: number }
const W = 640;
const LABEL = 56;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Row[];
    const rows = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const most = Math.max(1, ...all.map((f) => f.comparisons));
    const height = 8 + Math.max(1, all.length) * ROW;
    const x = (v: number) => (v / most) * (W - LABEL);
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<text class="fill-gray-700 dark:fill-gray-300" x="0" y="${y + 10}" font-size="11">h = ${n(f.gap)}</text>`
        + `<rect class="fill-gray-300 dark:fill-gray-600" x="${LABEL}" y="${y}" width="${n(Math.max(2, x(f.comparisons)))}" height="12" data-pass="${n(f.step)}"/>`
        + (f.shifts > 0 ? `<rect class="fill-amber-400 dark:fill-amber-500" x="${LABEL}" y="${y + 3}" width="${n(Math.max(2, x(f.shifts)))}" height="6"/>` : '');
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Shellsort passes, Sedgewick increments" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} ${frames.length === 1 ? 'pass' : 'passes'} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Pass ${n(f.step)} of ${frames.length}: increment ${n(f.gap)}, ${plural(f.comparisons, 'comparison')}, ${plural(f.shifts, 'shift')}, ${plural(f.writes, 'write')}` : 'No pass yet.';
  },
};
