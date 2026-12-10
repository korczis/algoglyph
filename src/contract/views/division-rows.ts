// The view of the `division-rows` trace adapter (euclid-gcd): one row per division the script
// emitted, a = q*b + r, with the remainder as a bar against the divisor. Discovered by
// src/contract/views.ts. Numbers and fixed words only: nothing a script returns becomes markup.
import type { ContractView } from '../views';

export const ADAPTER = 'division-rows';

interface Row { step: number; a: number; b: number; q: number; r: number }
const W = 640;
const ROW = 20;
const n = (v: unknown): string => String(Math.round(Number(v)));

export const view: ContractView = {
  svg(_input, frames, upto) {
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const height = 8 + Math.max(1, frames.length) * ROW;
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      const w = f.b > 0 ? Math.max(1, (f.r / f.b) * 160) : 1;
      return `<text x="4" y="${y + 13}" class="fill-gray-700 dark:fill-gray-300" font-size="12" data-division="${f.step}">${n(f.a)} = ${n(f.q)} x ${n(f.b)} + ${n(f.r)}</text>`
        + `<rect class="${f.r === 0 ? 'fill-green-600 dark:fill-green-500' : 'fill-gray-300 dark:fill-gray-600'}" x="460" y="${y + 3}" width="${n(w)}" height="10"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Euclid division rows" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} division${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Division ${f.step} of ${frames.length}: ${n(f.a)} = ${n(f.q)} x ${n(f.b)} + ${n(f.r)}` : 'No division yet.';
  },
};
