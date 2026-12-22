// The view of the `counting-sort-placements` trace adapter (key-indexed counting): one row per key
// of the input, a grey mark at its input position and a green mark at the slot of the auxiliary
// row it is sent to, joined by a line. Discovered by src/contract/views.ts. Numbers and fixed
// words only.
import type { ContractView } from '../views';

export const ADAPTER = 'counting-sort-placements';

interface Row { step: number; from: number; key: number; to: number }
const W = 640;
const ROW = 14;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
    const span = Math.max(1, keys);
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => ((i + 0.5) / span) * W;
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<line class="stroke-gray-400 dark:stroke-gray-500" x1="${n(x(f.from))}" y1="${y + 5}" x2="${n(x(f.to))}" y2="${y + 5}"/>`
        + `<rect class="fill-gray-300 dark:fill-gray-600" x="${n(x(f.from) - 4)}" y="${y}" width="8" height="10" data-placement="${n(f.step)}"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.to) - 4)}" y="${y}" width="8" height="10"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Key-indexed counting placements" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'placement')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Placement ${n(f.step)} of ${frames.length}: key ${n(f.key)} from position ${n(f.from)} written to slot ${n(f.to)} of the auxiliary row` : 'No placement yet.';
  },
};
