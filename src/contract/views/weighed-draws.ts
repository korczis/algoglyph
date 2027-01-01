// The view of the `weighed-draws` trace adapter (importance-sampling): above, every draw as a bar as tall as the
// weight it counts with; below, the estimate from draw to draw. Discovered by src/contract/views.ts.
// Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'weighed-draws';

interface Step { entry: number; value: number; weight: number; estimate: number }
const W = 640;
const H = 180;
const HALF = H / 2;
const PAD = 6;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const slot = W / Math.max(1, all.length);
    const heavy = all.reduce((m, s) => Math.max(m, s.weight), 0) || 1;
    const low = all.reduce((m, s) => Math.min(m, s.estimate), 0);
    const high = all.reduce((m, s) => Math.max(m, s.estimate), low) - low || 1;
    const y = (v: number): number => H - PAD - ((v - low) / high) * (HALF - 2 * PAD);
    const points = shown.map((s, n) => `${f((n + 0.5) * slot)},${f(y(s.estimate))}`);
    const last = points.at(-1)?.split(',');
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Above, a bar for every draw, as tall as its weight; below, the estimate from draw to draw" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + shown.map((s, n) => {
        const tall = (s.weight / heavy) * (HALF - 2 * PAD);
        return `<rect data-draw="${f(s.entry)}" class="${s.value === 0 ? 'fill-gray-400 dark:fill-gray-500' : 'fill-green-600 dark:fill-green-500'}" x="${f((n + 0.1) * slot)}" width="${f(slot * 0.8)}" y="${f(HALF - PAD - tall)}" height="${f(tall)}"/>`;
      }).join('')
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${HALF - PAD}" y2="${HALF - PAD}"/>`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${f(y(0))}" y2="${f(y(0))}"/>`
      + `<polyline fill="none" stroke-width="2" class="stroke-blue-600 dark:stroke-blue-400" points="${points.join(' ')}"/>`
      + (last ? `<circle class="fill-blue-600 dark:fill-blue-400" cx="${last[0]}" cy="${last[1]}" r="4"/>` : '')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} draws in the trace the script emitted.`;
    const n = Math.max(0, Math.min(at, frames.length) - 1);
    const s = (frames as Step[])[n];
    return s ? `Draw ${n + 1}: entry ${Math.round(s.entry) + 1} with the value ${s.value.toFixed(3)} counts ${s.weight.toFixed(3)} times; the estimate is ${s.estimate.toFixed(4)}.` : 'Nothing drawn yet.';
  },
};
