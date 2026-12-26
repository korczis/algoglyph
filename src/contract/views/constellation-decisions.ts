// The view of the `constellation-decisions` trace adapter (modulation-and-demodulation): the table's
// points as crosses, each symbol shown as a dot where the channel left it, and a line to the point it
// was read as; one read wrong is red. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'constellation-decisions';

interface Step { n: number; i: number; q: number; read_i: number; read_q: number }
const SIDE = 320;
const f = (v: number): string => v.toFixed(2);
const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const view: ContractView = {
  svg(input, frames, upto) {
    const req = input as { bits_per_axis?: number; push_i?: number; push_q?: number } | null;
    const levels = 2 ** Math.max(1, Math.min(5, num(req?.bits_per_axis)));
    const [di, dq] = [num(req?.push_i) / 100, num(req?.push_q) / 100];
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const most = levels + Math.max(Math.abs(di), Math.abs(dq));
    const x = (v: number): string => f((SIDE / 2) * (1 + v / most));
    const y = (v: number): string => f((SIDE / 2) * (1 - v / most));
    const at = Array.from({ length: levels }, (_, l) => 2 * l - levels + 1);
    const arm = Math.min(4, SIDE / most / 4);
    const cross = (i: number, q: number): string => `M${f(Number(x(i)) - arm)} ${y(q)}h${f(2 * arm)}M${x(i)} ${f(Number(y(q)) - arm)}v${f(2 * arm)}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The table's points as crosses, and each symbol where the channel left it, joined to the point it was read as" viewBox="0 0 ${SIDE} ${SIDE}" class="mx-auto w-full max-w-sm h-auto">`
      + `<path class="stroke-gray-500 dark:stroke-gray-400" fill="none" d="${at.flatMap((q) => at.map((i) => cross(i, q))).join('')}"/>`
      + shown.map((s) => {
        const wrong = s.i !== s.read_i || s.q !== s.read_q;
        const [line, dot] = wrong ? ['stroke-red-600 dark:stroke-red-500', 'fill-red-600 dark:fill-red-500'] : ['stroke-green-600 dark:stroke-green-500', 'fill-green-600 dark:fill-green-500'];
        return `<line class="${line}" x1="${x(s.i + di)}" y1="${y(s.q + dq)}" x2="${x(s.read_i)}" y2="${y(s.read_q)}"/>`
          + `<circle class="${dot}" data-symbol="${f(s.n)}" cx="${x(s.i + di)}" cy="${y(s.q + dq)}" r="3"/>`;
      }).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} symbols in the trace the script emitted.`;
    const s = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!s) return 'No symbol sent yet.';
    const right = s.i === s.read_i && s.q === s.read_q;
    return `Symbol ${Math.round(s.n) + 1} of ${frames.length}: sent (${Math.round(s.i)}, ${Math.round(s.q)}), read (${Math.round(s.read_i)}, ${Math.round(s.read_q)}), ${right ? 'right' : 'wrong'}.`;
  },
};
