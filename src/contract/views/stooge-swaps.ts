// The view of the `stooge-swaps` trace adapter (stooge sort): one row per swap, the range of the
// call that made it as a grey bar over its key positions (its depth in data-depth), and its two
// ends, where the swapped keys land, marked green. Discovered by src/contract/views.ts. Numbers
// and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'stooge-swaps';

interface Row { step: number; call_no: number; lo: number; hi: number; depth: number; low: number; high: number }
const W = 640;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
    const span = Math.max(1, keys);
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const x = (i: number) => (i / span) * W;
    const cell = Math.max(2, W / span);
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      return `<rect class="fill-gray-300 dark:fill-gray-600" x="${n(x(f.lo))}" y="${y}" width="${n(Math.max(2, x(f.hi - f.lo + 1)))}" height="12" data-swap="${n(f.step)}" data-depth="${n(f.depth)}"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.lo))}" y="${y}" width="${n(cell)}" height="12"/>`
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.hi))}" y="${y}" width="${n(cell)}" height="12"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Stooge sort swaps" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'swap')} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Swap ${n(f.step)} of ${frames.length}: call ${n(f.call_no)} at depth ${n(f.depth)} on ${n(f.lo)}..${n(f.hi)} puts ${n(f.low)} before ${n(f.high)}` : 'No swap yet.';
  },
};
