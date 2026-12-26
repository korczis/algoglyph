// The view of the `elliptic-sections` trace adapter (elliptic-filter): two lanes, the values after the first section
// above and those after the last below, each with the samples behind them as grey bars. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'elliptic-sections';

interface Step { n: number; first: number; value: number }
const W = 640;
const LANE = 90;
const f = (v: number): string => v.toFixed(2);
const LANES = [['first', 'after the first section', 'stroke-purple-600 dark:stroke-purple-500', 'fill-purple-600 dark:fill-purple-500'], ['value', 'after the last', 'stroke-green-600 dark:stroke-green-500', 'fill-green-600 dark:fill-green-500']] as const;

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number) : [];
    const top = [...samples, ...all.flatMap((u) => [u.first, u.value])].reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    const x = (n: number): string => f(((n + 0.5) / Math.max(1, all.length)) * W);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two lanes over the samples as bars: the values after the first section above, after the last below" viewBox="0 0 ${W} ${2 * LANE}" class="w-full h-auto">`
      + LANES.map(([key, name, line, fill], lane) => {
        const middle = LANE * (lane + 0.5);
        const y = (v: number): string => f(middle - (v / top) * (LANE / 2 - 5));
        return `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${middle}" y2="${middle}"/>`
          + samples.map((v, n) => `<line class="stroke-gray-400 dark:stroke-gray-500" stroke-width="3" x1="${x(n)}" x2="${x(n)}" y1="${middle}" y2="${y(v)}"/>`).join('')
          + `<polyline fill="none" class="${line}" stroke-width="2" points="${shown.map((u) => `${x(u.n)},${y(u[key])}`).join(' ')}"/>`
          + shown.map((u) => `<circle class="${fill}" data-part="${key}" cx="${x(u.n)}" cy="${y(u[key])}" r="3"/>`).join('')
          + `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${LANE * lane + 14}">${name}</text>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: ${u.first.toFixed(4)} after the first section, ${u.value.toFixed(4)} after the last.` : 'No sample read yet.';
  },
};
