// The view of the `selection-rows` trace adapter (selection sort): one row per pass, the filled
// prefix as a bar on the key positions, the scanned rest beside it, and the position filled and the
// minimum selected marked. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'selection-rows';

interface Row { step: number; position: number; min: number; key: number; comparisons: number; exchanged: boolean }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
    const span = Math.max(1, keys);
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => (i / span) * W;
    const cell = Math.max(2, W / span);
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return (f.position > 0 ? `<rect class="fill-gray-300 dark:fill-gray-600" x="0" y="${y}" width="${n(Math.max(2, x(f.position)))}" height="12" data-pass="${n(f.step)}"/>` : '')
        + `<rect class="fill-amber-200 dark:fill-amber-800" x="${n(x(f.position))}" y="${y}" width="${n(Math.max(2, x(span - f.position)))}" height="12"/>`
        + (f.exchanged ? `<rect class="fill-amber-500 dark:fill-amber-400" x="${n(x(f.min))}" y="${y}" width="${n(cell)}" height="12"/>` : '')
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.position))}" y="${y}" width="${n(cell)}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Selection sort passes" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${n(frames.length)} ${frames.length === 1 ? 'pass' : 'passes'} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!f) return 'No pass yet.';
    const move = f.exchanged ? `exchanged from position ${n(f.min)}` : 'already in place';
    return `Pass ${n(f.step)} of ${frames.length}: key ${n(f.key)} fills position ${n(f.position)}, ${move}, ${plural(f.comparisons, 'comparison')}`;
  },
};
