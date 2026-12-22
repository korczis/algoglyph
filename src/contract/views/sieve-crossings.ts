// The view of the `sieve-crossings` trace adapter (sieve of Eratosthenes): one row per prime whose
// square is at most n, a bar as long as the multiples it crossed, against the longest. Discovered
// by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'sieve-crossings';

interface Row { step: number; prime: number; crossed: number }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Row[];
    const most = Math.max(1, ...all.map((f) => f.crossed));
    const rows = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const height = 8 + Math.max(1, all.length) * ROW;
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<rect class="fill-amber-400 dark:fill-amber-500" x="0" y="${y}" width="${n(Math.max(2, (f.crossed / most) * W))}" height="12" data-prime="${n(f.prime)}"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sieve of Eratosthenes crossings per prime" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'crossing prime')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Prime ${n(f.step)} of ${frames.length}: ${n(f.prime)} crosses ${plural(f.crossed, 'multiple')} from ${n(f.prime * f.prime)} on` : 'No prime has crossed yet.';
  },
};
