// The view of the `kmp-slides` trace adapter (Knuth–Morris–Pratt): one row per slide after a
// mismatch, the characters matched before it as a grey span ending at the text position, the part
// the prefix function keeps green, and the mismatch marked amber. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'kmp-slides';

interface Row { step: number; at: number; matched: number; kept: number }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const text = (input as { text?: unknown }).text;
    const span = Math.max(1, typeof text === 'string' ? [...text].length : 0);
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => (i / span) * W;
    const cell = Math.max(2, W / span);
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="${n(x(f.at - f.matched))}" y="${y}" width="${n(Math.max(2, x(f.matched)))}" height="12" data-slide="${n(f.step)}"/>`
        + (f.kept > 0 ? `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.at - f.kept))}" y="${y}" width="${n(Math.max(2, x(f.kept)))}" height="12"/>` : '')
        + `<rect class="fill-amber-400 dark:fill-amber-500" x="${n(x(f.at))}" y="${y}" width="${n(cell)}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Knuth–Morris–Pratt slides" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'slide')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Slide ${n(f.step)} of ${frames.length}: a mismatch at text position ${n(f.at)} after ${plural(f.matched, 'matched character')}, ${n(f.kept)} kept` : 'No slide yet.';
  },
};
