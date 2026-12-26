// The view of the `convolved-blocks` trace adapter (overlap-add-convolution): the samples as grey stems and, below,
// one bar for every block, the samples it takes in green and the tail that lies over the next block in amber.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'convolved-blocks';

interface Step { block: number; from: number; taken: number; tail: number; added: number }
const W = 640;
const H = 160;
const MIDDLE = 45;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = input as { samples?: unknown; taps?: unknown } | null;
    const samples = Array.isArray(given?.samples) ? given.samples.map((v) => Number(v) || 0) : [];
    const over = Array.isArray(given?.taps) ? Math.max(0, given.taps.length - 1) : 0;
    const slot = W / Math.max(1, samples.length + over);
    const high = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    // the bars lie in two rows, so that a tail and the block it falls on are both seen
    const bar = (u: Step): string => {
      const y = 100 + (Math.abs(Math.round(u.block)) % 2) * 28;
      return `<g data-block="${f(u.block)}"><rect class="fill-green-600 dark:fill-green-500" x="${f(u.from * slot)}" y="${y}" width="${f(u.taken * slot)}" height="20"/>`
        + `<rect class="fill-amber-400 dark:fill-amber-300" x="${f((u.from + u.taken) * slot)}" y="${y}" width="${f(over * slot)}" height="20"/></g>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples, and below them a bar for every block: green over the samples it takes, amber for the tail that lies over the next one" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${MIDDLE}" y2="${MIDDLE}"/>`
      + samples.map((v, n) => {
        const tall = (Math.abs(v) / high) * (MIDDLE - 5);
        return `<rect class="fill-gray-500 dark:fill-gray-400" x="${f((n + 0.2) * slot)}" width="${f(slot * 0.6)}" y="${f(v < 0 ? MIDDLE : MIDDLE - tall)}" height="${f(tall)}"/>`;
      }).join('')
      + shown.map(bar).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} blocks in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Block ${Math.round(u.block) + 1} of ${frames.length}: ${Math.round(u.taken)} of the samples, from place ${Math.round(u.from)}. The tail left ${u.tail.toFixed(4)} there, the block adds ${u.added.toFixed(4)}.` : 'No block convolved yet.';
  },
};
