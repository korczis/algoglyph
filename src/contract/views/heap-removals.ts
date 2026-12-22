// The view of the `heap-removals` trace adapter (heapsort): one row per removal, the heap that is
// left as a grey bar, the slot the maximum is exchanged into marked green, and the sink's
// exchanges as amber ticks. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'heap-removals';

interface Row { step: number; removed: number; heap_size: number; comparisons: number; exchanges: number }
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
      const ticks = Array.from({ length: Math.max(0, f.exchanges - 1) }, (_, k) =>
        `<rect class="fill-amber-400 dark:fill-amber-500" x="${n(4 + k * 6)}" y="${y + 3}" width="4" height="6"/>`).join('');
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="0" y="${y}" width="${n(Math.max(2, x(f.heap_size)))}" height="12" data-removal="${n(f.step)}"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.heap_size))}" y="${y}" width="${n(cell)}" height="12"/>`
        + ticks;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Heapsort removals" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'removal')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Removal ${n(f.step)} of ${frames.length}: maximum ${n(f.removed)} placed at slot ${n(f.heap_size)}, ${plural(f.heap_size, 'key')} left in the heap, ${plural(f.comparisons, 'comparison')}, ${plural(f.exchanges, 'exchange')}` : 'No removal yet.';
  },
};
