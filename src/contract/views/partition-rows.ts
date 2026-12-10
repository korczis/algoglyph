// The view of the `partition-rows` trace adapter (quicksort): one row per partition, the subarray as
// a bar placed on the key positions with the pivot's final place marked. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'partition-rows';

interface Row { step: number; lo: number; hi: number; pivot: number; at: number; comparisons: number; exchanges: number }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));

export const view: ContractView = {
  svg(input, frames, upto) {
    const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
    const span = Math.max(1, keys);
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => (i / span) * W;
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="${n(x(f.lo))}" y="${y}" width="${n(Math.max(2, x(f.hi - f.lo + 1)))}" height="12" data-partition="${f.step}"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.at))}" y="${y}" width="${n(Math.max(2, W / span))}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Quicksort partitions" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} partition${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Partition ${f.step} of ${frames.length}: ${n(f.lo)}..${n(f.hi)}, pivot ${n(f.pivot)} ends at ${n(f.at)}, ${n(f.comparisons)} comparisons, ${n(f.exchanges)} exchanges` : 'No partition yet.';
  },
};
