// The view of the `avl-insertion-rows` trace adapter (AVL tree sort): one row per insertion, the
// path the key walked down as a grey bar of its comparisons, the tree's height after it as a green
// bar beneath, and one amber mark per rotation that rebalanced it. Both bars share one scale, the
// largest height in the trace. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'avl-insertion-rows';

interface Row { step: number; key: number; comparisons: number; rotations: number; height: number }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Row[];
    const rows = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const top = Math.max(1, ...all.map((f) => f.height));
    const height = 8 + Math.max(1, all.length) * ROW;
    const x = (v: number) => (v / (top + 1)) * W;
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      const marks = Array.from({ length: f.rotations }, (_, k) => `<rect class="fill-amber-500 dark:fill-amber-400" x="${n(W - 10 - k * 12)}" y="${y}" width="8" height="12"/>`);
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="0" y="${y}" width="${n(Math.max(2, x(f.comparisons)))}" height="7" data-insertion="${n(f.step)}"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="0" y="${y + 8}" width="${n(Math.max(2, x(f.height)))}" height="4"/>`
        + marks.join('');
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="AVL tree sort insertions" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'insertion')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Insertion ${n(f.step)} of ${frames.length}: key ${n(f.key)} after ${plural(f.comparisons, 'comparison')}, ${plural(f.rotations, 'rotation')}, tree height ${n(f.height)}` : 'No insertion yet.';
  },
};
