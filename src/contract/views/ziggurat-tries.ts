// The view of the `ziggurat-tries` trace adapter (ziggurat): the layers as rows, the lowest at the foot, and
// every try as a mark at its place, a dot when it was taken and a cross when it was missed. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'ziggurat-tries';

interface Step { layer: number; x: number; how: string; used: number }
const W = 640;
const H = 180;
const PAD = 8;
const f = (v: number): string => v.toFixed(2);
const WORDS: Record<string, string> = { inside: 'taken at once', edge: 'under the curve, taken', missed: 'above the curve, missed', tail: 'drawn from the tail' };

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const asked = Number((input as { layers?: unknown } | null)?.layers);
    const rows = Math.max(1, Number.isFinite(asked) ? Math.min(256, asked) : 0, ...all.map((s) => s.layer + 1));
    const reach = Math.max(3, ...all.map((s) => Math.abs(s.x)));
    const two = all.some((s) => s.x < 0);
    const tall = (H - 2 * PAD) / rows;
    const at = (x: number): number => (two ? W / 2 + (x / reach) * (W / 2 - PAD) : PAD + (x / reach) * (W - 2 * PAD));
    const row = (layer: number): number => H - PAD - (layer + 0.5) * tall;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The layers as rows, the lowest at the foot, and every try at its place: a dot was taken, a cross was missed" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + (rows <= 32 ? Array.from({ length: rows + 1 }, (_, i) => `<line class="stroke-gray-200 dark:stroke-gray-700" x1="0" x2="${W}" y1="${f(PAD + i * tall)}" y2="${f(PAD + i * tall)}"/>`).join('') : '')
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="${f(at(0))}" x2="${f(at(0))}" y1="${PAD}" y2="${H - PAD}"/>`
      + shown.map((s) => {
        const x = at(s.x);
        const y = row(s.layer);
        return s.how === 'missed'
          ? `<path data-try="missed" class="stroke-red-600 dark:stroke-red-400" stroke-width="2" d="M${f(x - 4)} ${f(y - 4)}L${f(x + 4)} ${f(y + 4)}M${f(x - 4)} ${f(y + 4)}L${f(x + 4)} ${f(y - 4)}"/>`
          : `<circle data-try="taken" class="${s.how === 'inside' ? 'fill-green-600 dark:fill-green-500' : 'fill-blue-600 dark:fill-blue-400'}" cx="${f(x)}" cy="${f(y)}" r="4"/>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} tries in the trace the script emitted.`;
    const s = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return s ? `Layer ${Math.round(s.layer) + 1} from the foot, at ${s.x.toFixed(4)}: ${WORDS[s.how] ?? 'unknown'}, for ${Math.round(s.used)} numbers.` : 'No try yet.';
  },
};
