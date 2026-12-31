// The view of the `filled-columns` trace adapter (alias-method): one column for every entry, its own part below
// and the alias above, each entry in its own shade and numbered. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'filled-columns';

interface Step { column: number; keep: number; alias: number; left: number }
const W = 640;
const H = 150;
const TOP = 8;
const TALL = H - 2 * TOP;
const SHADES = ['fill-green-300 dark:fill-green-700', 'fill-blue-300 dark:fill-blue-700', 'fill-yellow-300 dark:fill-yellow-700', 'fill-purple-300 dark:fill-purple-700', 'fill-gray-300 dark:fill-gray-600'];
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const slot = W / Math.max(1, all.length);
    const part = (column: number, entry: number, from: number, to: number): string => {
      if (to - from < 1e-9) return '';
      const label = slot >= 18 && to - from > 0.12 ? `<text class="fill-gray-900 dark:fill-white" text-anchor="middle" font-size="12" x="${f((column + 0.5) * slot)}" y="${f(TOP + (1 - (from + to) / 2) * TALL + 4)}">${Math.round(entry) + 1}</text>` : '';
      return `<rect class="${SHADES[Math.abs(Math.round(entry)) % SHADES.length]}" x="${f((column + 0.05) * slot)}" width="${f(slot * 0.9)}" y="${f(TOP + (1 - to) * TALL)}" height="${f((to - from) * TALL)}"/>${label}`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The columns of the table: below what the column's own entry keeps, above it the entry that has the rest" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + shown.map((u) => `<g data-column="${f(u.column)}">${part(u.column, u.column, 0, u.keep)}${part(u.column, u.alias, u.keep, 1)}</g>`).join('')
      + `<rect fill="none" class="stroke-gray-400 dark:stroke-gray-500" x="0.5" y="${TOP}" width="${W - 1}" height="${TALL}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} columns in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const u = (frames as Step[])[k - 1];
    if (!u) return 'No column filled yet.';
    const own = Math.round(u.column) + 1;
    const which = `Column ${k} of ${frames.length} to be filled, number ${own}`;
    return Math.round(u.alias) === Math.round(u.column) ? `${which}: entry ${own} fills it alone.` : `${which}: entry ${own} fills ${u.keep.toFixed(3)} of it, entry ${Math.round(u.alias) + 1} the rest and has ${u.left.toFixed(3)} left.`;
  },
};
