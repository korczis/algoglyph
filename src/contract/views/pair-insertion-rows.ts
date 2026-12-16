// The view of the `pair-insertion-rows` trace adapter (pair insertion sort): one row per insertion,
// the sorted prefix the pair (or the odd last key) goes into as a bar on the key positions, the two
// new positions marked, and the writes it made as a band. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'pair-insertion-rows';

interface Row { step: number; at: number; big: number; small: number; comparisons: number; writes: number; single: boolean }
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
      const width = f.single ? 1 : 2;
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="0" y="${y}" width="${n(Math.max(2, x(f.at)))}" height="12" data-insertion="${n(f.step)}" data-single="${f.single ? 'true' : 'false'}"/>`
        + `<rect class="fill-amber-400 dark:fill-amber-500" x="0" y="${y + 9}" width="${n(Math.max(2, x(f.writes)))}" height="3"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.at))}" y="${y}" width="${n(cell * width)}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pair insertion sort insertions" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'insertion')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!f) return 'No insertion yet.';
    const what = f.single ? `the last key ${n(f.big)} alone` : `the pair ${n(f.big)} and ${n(f.small)}`;
    return `Insertion ${n(f.step)} of ${frames.length}: ${what} from position ${n(f.at)}, ${plural(f.comparisons, 'comparison')}, ${plural(f.writes, 'write')}`;
  },
};
