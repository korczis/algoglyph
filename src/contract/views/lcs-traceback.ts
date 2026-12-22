// The view of the `lcs-traceback` trace adapter (longest common subsequence): the table as a grid
// of (m + 1) × (n + 1) cells, the cells the traceback has reached so far marked, a diagonal step
// (a character taken) green and any other step amber. Discovered by src/contract/views.ts.
// Numbers and fixed words only: no character of either string becomes markup.
import type { ContractView } from '../views';

export const ADAPTER = 'lcs-traceback';

interface Cell { step: number; row: number; column: number }
const W = 640;
const n = (v: unknown): string => String(Math.round(Number(v)));
const len = (v: unknown): number => (typeof v === 'string' ? [...v].length : 0);
const diagonal = (frames: readonly Cell[], i: number): boolean =>
  i > 0 && frames[i].row === frames[i - 1].row - 1 && frames[i].column === frames[i - 1].column - 1;

export const view: ContractView = {
  svg(input, frames, upto) {
    const { a, b } = (input ?? {}) as { a?: unknown; b?: unknown };
    const rows = len(a) + 1;
    const cols = len(b) + 1;
    const size = Math.max(4, Math.min(24, Math.floor(W / cols)));
    const cells = frames as Cell[];
    const shown = cells.slice(0, Math.max(0, Math.min(upto, cells.length)));
    const grid = `<rect class="fill-gray-200 dark:fill-gray-700" x="0" y="0" width="${n(cols * size)}" height="${n(rows * size)}"/>`;
    const marks = shown.map((f, i) => {
      const tone = diagonal(cells, i) ? 'fill-green-600 dark:fill-green-500' : 'fill-amber-400 dark:fill-amber-500';
      return `<rect class="${tone}" x="${n(f.column * size + 1)}" y="${n(f.row * size + 1)}" width="${n(size - 2)}" height="${n(size - 2)}" data-traceback="${n(f.step)}"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Longest common subsequence traceback" viewBox="0 0 ${n(cols * size)} ${n(rows * size)}" class="w-full h-auto">${grid}${marks.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    const cells = frames as Cell[];
    const taken = cells.filter((_, i) => diagonal(cells, i)).length;
    if (mode !== 'step') return `${cells.length} traceback cell${cells.length === 1 ? '' : 's'}, ${taken} diagonal step${taken === 1 ? '' : 's'} taking a character.`;
    const i = Math.max(0, Math.min(at, cells.length) - 1);
    const f = cells[i];
    if (!f) return 'No traceback step yet.';
    const how = i === 0 ? 'the corner, where the traceback starts' : diagonal(cells, i) ? 'a diagonal step that takes a character' : 'a step towards the larger neighbour';
    return `Traceback step ${n(f.step)} of ${cells.length}: cell row ${n(f.row)}, column ${n(f.column)}, ${how}`;
  },
};
