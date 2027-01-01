// The view of the `tries-in-the-box` trace adapter (rejection-sampling): the box, the curve in it, and every try
// as a mark, a full green one when it was kept and an empty grey one when it was not.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'tries-in-the-box';

interface Step { x: number; y: number; top: number; kept: boolean }
const W = 640;
const H = 220;
const PAD = 8;
const f = (v: number): string => v.toFixed(2);
const number = (v: unknown, or: number): number => (Number.isFinite(Number(v)) ? Number(v) : or);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const box = (input ?? {}) as { heights?: unknown; bound?: unknown; low?: unknown; high?: unknown };
    const heights = Array.isArray(box.heights) ? box.heights.map((h) => number(h, 0)) : [];
    const low = number(box.low, 0);
    const wide = number(box.high, 1) - low || 1;
    const bound = number(box.bound, 1) || 1;
    const px = (s: number): string => f(PAD + s * (W - 2 * PAD));
    const py = (y: number): string => f(H - PAD - (y / bound) * (H - 2 * PAD));
    const curve = heights.map((h, i) => `${px(i / Math.max(1, heights.length - 1))},${py(h)}`).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A box with a curve in it; the tries kept are full marks under the curve, those thrown away empty marks above it" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<rect fill="none" class="stroke-gray-400 dark:stroke-gray-500" x="${PAD}" y="${PAD}" width="${W - 2 * PAD}" height="${H - 2 * PAD}"/>`
      + `<polyline fill="none" stroke-width="2" class="stroke-gray-900 dark:stroke-white" points="${curve}"/>`
      + shown.map((s, k) => `<circle data-try="${k}" cx="${px((s.x - low) / wide)}" cy="${py(s.y)}" r="${k === shown.length - 1 ? 6 : 4}" ${s.kept ? 'class="fill-green-600 dark:fill-green-500"' : 'fill="none" stroke-width="1.5" class="stroke-gray-500 dark:stroke-gray-400"'}/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} tries in the trace the script emitted.`;
    const k = Math.max(0, Math.min(at, frames.length) - 1);
    const s = (frames as Step[])[k];
    return s ? `Try ${k + 1} of ${frames.length}: at ${s.x.toFixed(4)} the curve is ${s.top.toFixed(4)} high and the try ${s.y.toFixed(4)}, so it is ${s.kept ? 'kept' : 'thrown away'}.` : 'No try made yet.';
  },
};
