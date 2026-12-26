// The view of the `draws-over-the-table` trace adapter (gibbs-sampling): the table as a grid, in every cell a
// square as large as its weight and in it a green one as large as its visits, and the walk as a line that only
// ever turns at right angles. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'draws-over-the-table';

interface Step { turn: string; row: number; col: number; share: number }
const W = 640;
const H = 260;
const TRAIL = 12;
const f = (v: number): string => v.toFixed(2);
const whole = (v: unknown): number => (Number.isInteger(v) ? Number(v) : 0);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input ?? {}) as { table?: unknown; row?: unknown; col?: unknown };
    const table = (Array.isArray(given.table) ? given.table : []).map((r) => (Array.isArray(r) ? r : []).map((w) => (Number(w) > 0 && Number.isFinite(Number(w)) ? Number(w) : 0)));
    const wide = Math.max(1, ...table.map((r) => r.length));
    const side = Math.min(W / wide, H / Math.max(1, table.length));
    const left = (W - side * wide) / 2;
    const total = table.flat().reduce((s, w) => s + w, 0) || 1;
    const visits = table.map((r) => r.map(() => 0));
    for (const s of shown) if (visits[s.row]?.[s.col] !== undefined) visits[s.row][s.col]++;
    const most = Math.max(1e-9, ...table.flat().map((w) => w / total), ...visits.flat().map((v) => v / Math.max(1, shown.length)));
    const square = (r: number, c: number, share: number, look: string): string => {
      const a = Math.sqrt(share / most) * side * 0.9;
      return `<rect ${look} x="${f(left + (c + 0.5) * side - a / 2)}" y="${f((r + 0.5) * side - a / 2)}" width="${f(a)}" height="${f(a)}"/>`;
    };
    const path = [{ row: whole(given.row), col: whole(given.col) }, ...shown].slice(-TRAIL).map((s) => `${f(left + (s.col + 0.5) * side)},${f((s.row + 0.5) * side)}`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The table as a grid: in every cell an outline as large as its share of the weight, a filled square as large as its share of the draws, and over them the last draws as a line" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + visits.map((r, y) => r.map((v, x) => (v ? square(y, x, v / shown.length, 'class="fill-green-600 dark:fill-green-500"') : '')).join('')).join('')
      + table.map((r, y) => r.map((w, x) => square(y, x, w / total, `data-cell="${y}-${x}" fill="none" stroke-width="1.5" class="stroke-gray-500 dark:stroke-gray-400"`)).join('')).join('')
      + `<polyline fill="none" stroke-width="2" class="stroke-gray-900 dark:stroke-white" points="${path.join(' ')}"/>`
      + `<circle class="fill-gray-900 dark:fill-white" cx="${path[path.length - 1].replace(',', '" cy="')}" r="6"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} draws in the trace the script emitted.`;
    const k = Math.max(0, Math.min(at, frames.length) - 1);
    const s = (frames as Step[])[k];
    return s ? `Draw ${k + 1} of ${frames.length}: a new ${s.turn === 'row' ? 'row' : 'column'}, to row ${s.row}, column ${s.col}, which has ${(100 * s.share).toFixed(2)} % of its line.` : 'No draw made yet.';
  },
};
