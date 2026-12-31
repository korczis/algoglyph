// The view of the `blocks-read` trace adapter (rds-block-sync): the stream as a line of blocks in rows of
// eight, filled where a block came through, hatched where it was repaired and empty where it was lost.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'blocks-read';

interface Step { at: number; block: string; syndrome: number; data: number; state: string }
const W = 640;
const ROW = 34;
const A_ROW = 8;
const LOOK: Record<string, string> = {
  good: 'fill-green-600 dark:fill-green-500',
  repaired: 'fill-green-200 stroke-green-600 dark:fill-green-900 dark:stroke-green-500',
  lost: 'fill-none stroke-gray-500 dark:stroke-gray-400',
};
const NAMES: Record<string, string> = { A: 'A', B: 'B', C: 'C', C2: 'C2', D: 'D' };

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const rows = Math.max(1, Math.ceil(all.length / A_ROW));
    const cell = W / A_ROW;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The blocks in the order they came: filled where they came through, lighter where they were repaired, empty where they were lost" viewBox="0 0 ${W} ${rows * ROW}" class="w-full h-auto">`
      + shown.map((u, k) => {
        const x = (k % A_ROW) * cell;
        const y = Math.floor(k / A_ROW) * ROW;
        const look = LOOK[u.state] ?? LOOK.lost;
        return `<rect class="${look}" data-block="${Math.round(u.at)}" x="${x + 2}" y="${y + 3}" width="${cell - 4}" height="${ROW - 6}" rx="4"/>`
          + `<text class="${u.state === 'good' ? 'fill-white dark:fill-gray-900' : 'fill-gray-900 dark:fill-white'}" x="${x + cell / 2}" y="${y + ROW / 2 + 5}" text-anchor="middle" font-size="14">${NAMES[u.block] ?? ''}</text>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} blocks in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const u = (frames as Step[])[k - 1];
    if (!u) return 'No block read yet.';
    const what = u.state === 'lost' ? 'lost' : `${u.state === 'good' ? 'good' : 'repaired'}, data ${Math.round(u.data).toString(16).toUpperCase().padStart(4, '0')}`;
    return `Block ${k} of ${frames.length}, type ${NAMES[u.block] ?? ''} at bit ${Math.round(u.at)}: syndrome ${Math.round(u.syndrome).toString(16).toUpperCase().padStart(3, '0')}, ${what}.`;
  },
};
