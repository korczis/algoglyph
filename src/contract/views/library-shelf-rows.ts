// The view of the `library-shelf-rows` trace adapter (library sort): one row per insertion, the
// shelf of 2n + 2 cells as a band, the cell the key landed in marked, the keys it shifted towards
// the gap beside it and a rebalance shown as a line before the row. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'library-shelf-rows';

interface Row { step: number; key: number; cell: number; comparisons: number; moved: number; rebalanced: boolean }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
    const span = Math.max(1, 2 * keys + 2);
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => (i / span) * W;
    const cell = Math.max(2, W / span);
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<rect class="fill-gray-200 dark:fill-gray-700" x="0" y="${y}" width="${W}" height="12" data-insertion="${n(f.step)}"/>`
        + (f.rebalanced ? `<rect class="fill-sky-600 dark:fill-sky-400" x="0" y="${y - 2}" width="${W}" height="2" data-rebalanced="${n(f.step)}"/>` : '')
        + (f.moved > 0 ? `<rect class="fill-amber-400 dark:fill-amber-500" x="${n(x(f.cell + 1))}" y="${y}" width="${n(Math.max(2, x(f.moved)))}" height="12"/>` : '')
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.cell))}" y="${y}" width="${n(cell)}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Library sort insertions on the shelf" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'insertion')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!f) return 'No insertion yet.';
    const spread = f.rebalanced ? 'after a rebalance, ' : '';
    return `Insertion ${n(f.step)} of ${frames.length}: ${spread}key ${n(f.key)} lands in cell ${n(f.cell)} after ${plural(f.comparisons, 'probe')}, ${plural(f.moved, 'key')} shifted`;
  },
};
