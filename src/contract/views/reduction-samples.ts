// The view of the `reduction-samples` trace adapter (dynamic-range-compressor): from the top down, the
// reduction asked for as a pale bar and the one in force as a line. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'reduction-samples';

interface Step { n: number; level: number; asked: number; held: number; value: number }
const W = 640;
const H = 140;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const most = all.reduce((m, u) => Math.max(m, u.asked, u.held), 0) || 1;
    const slot = W / Math.max(1, all.length);
    const y = (v: number): string => f(6 + (v / most) * (H - 12));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="From the top down: the reduction asked for as bars and the reduction in force as a line" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + shown.map((u) => `<rect class="fill-gray-300 dark:fill-gray-600" data-sample="${f(u.n)}" x="${f(u.n * slot)}" width="${f(slot * 0.9)}" y="6" height="${f((u.asked / most) * (H - 12))}"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2.5" points="${shown.map((u) => `${f((u.n + 0.45) * slot)},${y(u.held)}`).join(' ')}"/>`
      + shown.map((u) => `<circle class="fill-green-600 dark:fill-green-500" cx="${f((u.n + 0.45) * slot)}" cy="${y(u.held)}" r="2.5"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: a level of ${u.level.toFixed(2)} dB asks for ${u.asked.toFixed(2)} dB less, ${u.held.toFixed(2)} dB are in force.` : 'No sample read yet.';
  },
};
