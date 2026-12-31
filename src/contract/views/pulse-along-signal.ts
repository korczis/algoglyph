// The view of the `pulse-along-signal` trace adapter (matched-filter): the signal as bars with the pulse laid over
// it where it lies now, and below it the score of every place so far, the best one marked. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'pulse-along-signal';

interface Step { at: number; score: number; best: number }
const W = 640;
const LANE = 100;
const f = (v: number): string => v.toFixed(2);
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : []);
const highest = (v: number[]): number => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;

export const view: ContractView = {
  svg(input, frames, upto) {
    const given = (input ?? {}) as { samples?: unknown; pulse?: unknown };
    const [samples, pulse] = [numbers(given.samples), numbers(given.pulse)];
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const now = shown.at(-1);
    const slot = W / Math.max(1, samples.length, all.length);
    const bar = (lane: number, n: number, share: number, wide: number, tone: string, name: string): string => {
      const middle = LANE * (lane + 0.5);
      const tall = Math.abs(share) * (LANE / 2 - 14);
      return `<rect class="${tone}" data-lane="${name}" x="${f((n + (1 - wide) / 2) * slot)}" width="${f(slot * wide)}" y="${f(share < 0 ? middle : middle - tall)}" height="${f(tall)}"/>`;
    };
    const [loud, strong, top] = [highest(samples), highest(pulse), highest(all.map((s) => s.score))];
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The signal as bars with the pulse laid over it, and below it the score of every place so far" viewBox="0 0 ${W} ${2 * LANE}" class="w-full h-auto">`
      + [0, 1].map((lane) => `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${LANE * (lane + 0.5)}" y2="${LANE * (lane + 0.5)}"/>`).join('')
      + (now ? pulse.map((p, i) => bar(0, now.at + i, p / strong, 0.9, 'fill-amber-300 dark:fill-amber-700', 'pulse')).join('') : '')
      + samples.map((x, n) => bar(0, n, x / loud, 0.4, 'fill-blue-600 dark:fill-blue-500', 'signal')).join('')
      + shown.map((s) => bar(1, s.at, s.score / top, 0.6, s.at === now?.best ? 'fill-green-600 dark:fill-green-500' : 'fill-gray-400 dark:fill-gray-500', 'score')).join('')
      + ['signal and pulse', 'score'].map((word, lane) => `<text class="fill-gray-900 dark:fill-white" font-size="12" x="4" y="${f(LANE * lane + 12)}">${word}</text>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} places in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const s = (frames as Step[])[k - 1];
    return s ? `Place ${k} of ${frames.length}: the pulse at sample ${Math.round(s.at)} has the score ${s.score.toFixed(4)}. Best so far at ${Math.round(s.best)}.` : 'No place yet.';
  },
};
