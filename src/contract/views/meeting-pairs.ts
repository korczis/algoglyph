// The view of the `meeting-pairs` trace adapter (ccw-intersection): the segments in their places,
// numbered as the script numbers them, the ones already in a listed pair in blue and the pair of
// the step in green, solid and dashed. Discovered by src/contract/views.ts. Numbers and fixed words
// only: nothing a script returns becomes markup.
import type { ContractView } from '../views';

export const ADAPTER = 'meeting-pairs';

interface Row { step: number; i: number; j: number }
interface Input { segments: [number, number, number, number][] }
const W = 640;
const H = 320;
const PAD = 24;
const f = (v: number): string => (Math.round(v * 10) / 10).toFixed(1);

export const view: ContractView = {
  svg(input, frames, upto) {
    const { segments } = input as Input;
    const xs = segments.flatMap((s) => [s[0], s[2]]);
    const ys = segments.flatMap((s) => [s[1], s[3]]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = Math.min((W - 2 * PAD) / Math.max(x1 - x0, 1), (H - 2 * PAD) / Math.max(y1 - y0, 1));
    const X = (x: number): number => (x - (x0 + x1) / 2) * s + W / 2;
    const Y = (y: number): number => ((y0 + y1) / 2 - y) * s + H / 2;
    const line = (n: number, cls: string, width: number, more = ''): string => {
      const [a, b, c, d] = segments[n] ?? [0, 0, 0, 0];
      return `<line ${more}class="${cls}" stroke-width="${width}" stroke-linecap="round" x1="${f(X(a))}" y1="${f(Y(b))}" x2="${f(X(c))}" y2="${f(Y(d))}"/>`;
    };
    const out = segments.map((_, n) => line(n, 'stroke-gray-300 dark:stroke-gray-600', 2));
    const shown = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const now = shown.at(-1);
    const paired = new Set(shown.flatMap((r) => [r.i, r.j]).filter((n) => n !== now?.i && n !== now?.j));
    for (const n of paired) out.push(line(n, 'stroke-blue-600 dark:stroke-blue-500', 2));
    if (now) {
      out.push(line(now.i, 'stroke-green-600 dark:stroke-green-500', 6, 'data-pair="first" '));
      out.push(line(now.j, 'stroke-green-800 dark:stroke-green-300', 3, 'data-pair="second" stroke-dasharray="8 6" '));
    }
    // more numbers than this lie over each other
    if (segments.length <= 24) {
      segments.forEach(([a, b, c, d], n) => {
        const third = [a + (c - a) / 3, b + (d - b) / 3];
        out.push(`<text class="fill-gray-900 dark:fill-white" font-size="22" text-anchor="middle" x="${f(X(third[0]))}" y="${f(Y(third[1]) - 6)}">${n}</text>`);
      });
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The segments and the pairs that share a point" viewBox="0 0 ${W} ${H}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} pair${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const r = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!r) return 'No pair yet.';
    return `Pair ${r.step} of ${frames.length}: segments ${r.i} and ${r.j} share a point`;
  },
};
