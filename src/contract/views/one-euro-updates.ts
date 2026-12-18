// The view of the `one-euro-updates` trace adapter (one-euro-filter): one strip per channel, the
// samples as dots and the output as a line, drawn as far as the updates shown. A sample that was
// held (missing, or at a time that does not advance) is a hollow dot. Discovered by
// src/contract/views.ts. Numbers and fixed words only: nothing a script returns becomes markup.
import type { ContractView } from '../views';

export const ADAPTER = 'one-euro-updates';

interface Update { step: number; sample: number; channel: number; action: string; x: number; alpha: number; cutoff: number; y: number }
const W = 640;
const H = 96;
const f = (v: number): string => (Math.round(v * 100) / 100).toFixed(2);
const held = (u: Update): boolean => u.action.startsWith('hold') || u.action === 'start-missing';
/** What an action is called in the caption: the adapter admits no other word. */
const WORDS: Record<string, string> = { start: 'first sample', 'start-missing': 'first sample, missing', filter: 'filtered', 'hold-missing': 'missing, output repeated', 'hold-clock': 'time did not advance, output repeated' };

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Update[];
    const channels = 1 + Math.max(0, ...all.map((u) => u.channel));
    const last = Math.max(1, ...all.map((u) => u.sample));
    const strips = Array.from({ length: channels }, (_, c) => {
      const mine = all.filter((u) => u.channel === c);
      const scale = mine.filter((u) => !held(u)).map((u) => u.x).concat(mine.map((u) => u.y));
      const lo = Math.min(...scale), span = Math.max(...scale) - lo || 1;
      const at = (k: number): string => f(6 + (k / last) * (W - 12));
      const up = (v: number): string => f(c * H + H - 8 - ((Math.min(lo + span, Math.max(lo, v)) - lo) / span) * (H - 16));
      const shown = mine.filter((u) => u.step <= upto);
      return `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${(c + 1) * H}" y2="${(c + 1) * H}"/>`
        + shown.map((u) => `<circle class="${held(u) ? 'fill-none stroke-gray-500 dark:stroke-gray-400' : 'fill-gray-500 dark:fill-gray-400'}" cx="${at(u.sample)}" cy="${up(u.x)}" r="2.5"/>`).join('')
        + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${at(u.sample)},${up(u.y)}`).join(' ')}"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Samples as dots and the filtered output as a line, one strip per channel" viewBox="0 0 ${W} ${channels * H}" class="w-full h-auto">${strips.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} update${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const u = (frames as Update[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Update ${u.step} of ${frames.length}, channel ${u.channel}, sample ${u.sample}: ${WORDS[u.action] ?? 'update'}, cutoff ${u.cutoff.toPrecision(3)} Hz, weight ${f(u.alpha)}, output ${u.y.toPrecision(4)}` : 'No update yet.';
  },
};
