// The view of the `rabin-karp-hits` trace adapter (Rabin–Karp): one row per hash hit, the window
// it covers on the text drawn green when its characters matched and amber when the hit was
// spurious. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'rabin-karp-hits';

interface Row { step: number; at: number; hash: number; comparisons: number; matched: boolean }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;
const chars = (v: unknown): number => (typeof v === 'string' ? [...v].length : 0);

export const view: ContractView = {
  svg(input, frames, upto) {
    const req = input as { text?: unknown; pattern?: unknown };
    const span = Math.max(1, chars(req.text));
    const m = Math.max(1, chars(req.pattern));
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => (i / span) * W;
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      const fill = f.matched ? 'fill-green-600 dark:fill-green-500' : 'fill-amber-400 dark:fill-amber-500';
      return `<rect class="fill-gray-200 dark:fill-gray-700" x="0" y="${y + 5}" width="${W}" height="2"/>`
        + `<rect class="${fill}" x="${n(x(f.at))}" y="${y}" width="${n(Math.max(2, x(m)))}" height="12" data-hit="${n(f.step)}" data-matched="${f.matched ? 'true' : 'false'}"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rabin–Karp hash hits" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'hash hit')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Hit ${n(f.step)} of ${frames.length}: the window at ${n(f.at)} hashes to ${n(f.hash)}, ${plural(f.comparisons, 'comparison')}, ${f.matched ? 'a match' : 'spurious'}` : 'No hash hit yet.';
  },
};
