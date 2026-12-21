// The view of the `queens-rows` trace adapter (n queens): one bar per row of the board, as long as
// the queens the search placed in that row, the busiest row full width. The bars peak just past the
// middle and the last row's bar is the number of solutions. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'queens-rows';

interface Row { row: number; placed: number }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const rows = frames as Row[];
    const most = Math.max(1, ...rows.map((f) => f.placed));
    const shown = rows.slice(0, Math.max(0, Math.min(upto, rows.length)));
    const height = 8 + Math.max(1, rows.length) * ROW;
    const bars = shown.map((f, i) =>
      `<rect class="fill-green-600 dark:fill-green-500" x="0" y="${4 + i * ROW}" width="${n(Math.max(2, (f.placed / most) * W))}" height="12" data-queens-row="${n(f.row)}"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Queens placed per row" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${bars.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    const rows = frames as Row[];
    if (mode !== 'step') return `${plural(rows.length, 'row')} in the trace the script emitted; the last row's queens are the solutions.`;
    const f = rows[Math.max(0, Math.min(at, rows.length) - 1)];
    return f ? `Row ${n(f.row)} of ${rows.length}: the search placed ${plural(f.placed, 'queen')} in it` : 'No row yet.';
  },
};
