// The view of the `resampled-outputs` trace adapter (polyphase-resampler): the samples as open dots, the
// outputs as a line laid over them in time, and under each output a bar as high as its phase. Discovered
// by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'resampled-outputs';

interface Step { m: number; newest: number; phase: number; value: number }
const W = 640;
const H = 110;
const BARS = 40;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const asked = (input ?? {}) as { samples?: unknown[]; up?: unknown; down?: unknown };
    const up = Number(asked.up) || 1;
    const down = Number(asked.down) || 1;
    const samples = Array.isArray(asked.samples) ? asked.samples.map(Number) : [];
    const top = Math.max(0, ...all.map((u) => Math.abs(u.value))) || 1;
    const loud = Math.max(0, ...samples.map(Math.abs)) || 1;
    const places = Math.max(1, samples.length * up, all.length * down);
    const at = (place: number): string => f(((place + 0.5) / places) * W);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The samples and the outputs over the same time, and the phase of the filter under each output" viewBox="0 0 ${W} ${H + BARS}" class="w-full h-auto">`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + samples.map((v, n) => `<circle class="fill-none stroke-gray-500 dark:stroke-gray-400" cx="${at(n * up)}" cy="${f(H / 2 - (v / loud) * (H / 2 - 6))}" r="3.5"/>`).join('')
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${at(u.m * down)},${f(H / 2 - (u.value / top) * (H / 2 - 6))}`).join(' ')}"/>`
      + shown.map((u) => `<rect class="fill-gray-500 dark:fill-gray-400" data-output="${f(u.m)}" x="${at(u.m * down)}" width="2" y="${f(H + BARS - ((u.phase + 1) / up) * (BARS - 6))}" height="${f(((u.phase + 1) / up) * (BARS - 6))}"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} outputs in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Output ${Math.round(u.m) + 1} of ${frames.length}: phase ${Math.round(u.phase)} from sample ${Math.round(u.newest) + 1} back, value ${u.value.toFixed(4)}.` : 'No output made yet.';
  },
};
