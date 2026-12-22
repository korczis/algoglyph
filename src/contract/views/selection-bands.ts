// Each row describes a partition at the moment it was made. A sample or a group of medians
// can be repartitioned later, so a band crossing k is not by itself a final answer.
import { genericView, type ContractView } from '../views';

export const ADAPTER = 'selection-bands';

interface Band { lo: number; hi: number; lt: number; gt: number; pivot: number }

export const view: ContractView = {
  svg(input, frames, upto) {
    const { keys, k } = input as { keys: number[]; k: number };
    const bands = frames.slice(0, Math.max(0, upto)) as Band[];
    const cell = 640 / Math.max(1, keys.length);
    const target = (Number(k) + 0.5) * cell;
    const height = 8 + Math.max(1, frames.length) * 20;
    const rows = bands.map(({ lo, hi, lt, gt }, i) => {
      const y = 8 + i * 20;
      return `<g data-partition="${i + 1}">`
        + `<rect class="fill-gray-300 dark:fill-gray-600" x="${lo * cell}" y="${y}"`
        + ` width="${(hi - lo + 1) * cell}" height="12"/>`
        + `<rect class="fill-teal-700 dark:fill-teal-400" x="${lt * cell}" y="${y - 3}"`
        + ` width="${(gt - lt + 1) * cell}" height="18"/></g>`;
    });
    const label = `Dashed line at index ${Number(k)}. Each bar spans the active interval. `
      + 'The taller block marks keys equal to the pivot.';
    return `<svg role="img" aria-label="${label}" viewBox="0 0 640 ${height}" class="w-full">`
      + rows.join('')
      + `<path class="stroke-gray-900 dark:stroke-white" d="M${target} 0V${height}"`
      + ' stroke-width="3" stroke-dasharray="6 4"/></svg>'
      + `<p class="text-xs text-gray-700 dark:text-gray-300">${label}</p>`
      + '<div class="mt-2 overflow-x-auto tabular-nums [&_table]:w-full [&_th]:text-start '
      + '[&_td]:px-1 [&_th]:px-1 [&_td]:py-0.5 [&_th]:py-1 '
      + '[&_thead]:bg-gray-100 dark:[&_thead]:bg-gray-700">'
      + genericView.svg(input, frames, upto) + '</div>';
  },
  caption(frames, at, mode) {
    const shown = mode === 'step' ? Math.min(at, frames.length) : frames.length;
    const band = frames[shown - 1] as Band | undefined;
    if (!band) return 'No partition shown yet.';
    return `Partition ${shown} of ${frames.length} spans ${band.lo}–${band.hi}. `
      + `Keys at ${band.lt}–${band.gt} equal the pivot ${band.pivot}.`;
  },
};
