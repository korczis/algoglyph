// The view of the `moving-delay-samples` trace adapter (farrow-interpolator): the samples as bars, the cubic laid
// through four of them at the sample shown, the place it is read at, and what came out so far in the lane below.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'moving-delay-samples';

interface Step { n: number; from: number; part: number; c0: number; c1: number; c2: number; c3: number; value: number }
const W = 640;
const LANE = 110;
const f = (v: number): string => v.toFixed(2);
const cubic = (u: Step, x: number): number => ((u.c3 * x + u.c2) * x + u.c1) * x + u.c0;

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number).filter(Number.isFinite).slice(0, all.length) : [];
    const top = 1.15 * Math.max(all.reduce((m, u) => Math.max(m, Math.abs(u.value)), 0), samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0)) || 1;
    const slot = W / Math.max(1, all.length);
    const px = (n: number): string => f((n + 0.5) * slot);
    const py = (lane: number, v: number): string => f(LANE * (lane + 0.5) - (v / top) * (LANE / 2 - 6));
    const bar = (lane: number, n: number, v: number, cls: string, mark = ''): string =>
      `<line class="${cls}"${mark} stroke-width="${f(Math.min(14, slot * 0.5))}" x1="${px(n)}" x2="${px(n)}" y1="${py(lane, 0)}" y2="${py(lane, v)}"/>`;
    const now = shown.at(-1);
    const curve = now ? Array.from({ length: 31 }, (_, i) => i / 10 - 1).map((x) => `${px(now.from - x)},${py(0, cubic(now, x))}`).join(' ') : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Above the samples as bars with a cubic through four of them and a mark where it is read; below the values that came out" viewBox="0 0 ${W} ${2 * LANE}" class="w-full h-auto">`
      + [0, 1].map((lane) => `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${py(lane, 0)}" y2="${py(lane, 0)}"/>`).join('')
      + samples.map((v, n) => bar(0, n, v, 'stroke-gray-300 dark:stroke-gray-600')).join('')
      + shown.map((u) => bar(1, u.n, u.value, 'stroke-green-600 dark:stroke-green-500', ' data-out')).join('')
      + (now ? `<polyline fill="none" stroke-width="2" class="stroke-blue-600 dark:stroke-blue-500" points="${curve}"/>`
        + `<circle class="fill-green-600 dark:fill-green-500" r="5" cx="${px(now.from - now.part)}" cy="${py(0, now.value)}"/>` : '')
      + ['came in', 'came out'].map((word, lane) => `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${LANE * lane + 14}">${word}</text>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: a delay of ${(u.n - u.from + u.part).toFixed(4)} reads the cubic at ${u.part.toFixed(4)}, which gives ${u.value.toFixed(4)}.` : 'No sample read yet.';
  },
};
