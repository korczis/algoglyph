// The view of the `accumulator-samples` trace adapter (direct-digital-synthesis): the register's phase
// as a dot a sample above, climbing and wrapping, and the value read from the table as a line below,
// drawn as far as the samples shown. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'accumulator-samples';

interface Step { n: number; phase: number; address: number; value: number }
const W = 640;
const H = 90;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const range = 2 ** (Number((input as { accumulator_bits?: number } | null)?.accumulator_bits) || 1);
    const top = Math.max(1, ...all.map((u) => Math.abs(u.value)));
    const at = (n: number): string => f(((n + 0.5) / Math.max(1, all.length)) * W);
    const line = (y: number): string => `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The register's phase above and the value read from the table below" viewBox="0 0 ${W} ${2 * H}" class="w-full h-auto">`
      + line(H) + line(H * 1.5)
      + shown.map((u) => `<circle class="fill-gray-500 dark:fill-gray-400" data-sample="${f(u.n)}" cx="${at(u.n)}" cy="${f(H - 4 - (u.phase / range) * (H - 8))}" r="2.5"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${at(u.n)},${f(H * 1.5 - (u.value / top) * (H / 2 - 6))}`).join(' ')}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: phase ${Math.round(u.phase)}, table entry ${Math.round(u.address)}, value ${Math.round(u.value)}.` : 'No sample made yet.';
  },
};
