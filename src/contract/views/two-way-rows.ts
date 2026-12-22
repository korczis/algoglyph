// The view of the `two-way-rows` trace adapter (two-way insertion sort): one row per insertion, the
// block of keys already placed as a bar, the side that opened (left or right of the slot) and the
// slot the key dropped into marked. Discovered by src/contract/views.ts. Numbers and fixed words
// only.
import type { ContractView } from '../views';

export const ADAPTER = 'two-way-rows';

interface Row { step: number; key: number; slot: number; comparisons: number; side: 'left' | 'right'; shifted: number }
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
      // the block holds f.step keys before the insertion; the shifted side lies left or right of the slot
      const from = f.side === 'left' ? f.slot - f.shifted : f.slot;
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="0" y="${y}" width="${n(Math.max(2, x(f.step + 1)))}" height="12" data-insertion="${n(f.step)}" data-side="${f.side === 'left' ? 'left' : 'right'}"/>`
        + (f.shifted > 0 ? `<rect class="fill-amber-400 dark:fill-amber-500" x="${n(x(from + (f.side === 'left' ? 0 : 1)))}" y="${y}" width="${n(Math.max(2, x(f.shifted)))}" height="12"/>` : '')
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.slot))}" y="${y}" width="${n(cell)}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two-way insertion sort insertions" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'insertion')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Insertion ${n(f.step)} of ${frames.length}: key ${n(f.key)} goes into slot ${n(f.slot)} after ${plural(f.comparisons, 'probe')}; the ${f.side === 'left' ? 'left' : 'right'} side shifts ${plural(f.shifted, 'key')}` : 'No insertion yet.';
  },
};
