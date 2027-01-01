// The view of the `line-pairs` trace adapter (plucker-coordinates): on the left the lines in space
// from a fixed place, numbered as the script numbers them, on the right what an eye sees that the
// first line of the pair points at. The first line is a dot there and the second passes it on the
// side its sign says. Discovered by src/contract/views.ts. Numbers and fixed words only: nothing a
// script returns becomes markup.
import { alongOnGrid, project } from '../../core/space3';
import { VALIDATORS } from '../registry.mjs';
import { OUT_OF_RANGE } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'line-pairs';

interface Row { step: number; i: number; j: number; side: number; relation: string }
interface Input { lines: number[][] }
const W = 640;
const H = 320;
const R = 120;
const EYE = { x: 490, y: 160 };
const f = (v: number): string => (Math.round(v * 10) / 10).toFixed(1);
const WORDS: Record<string, string> = {
  counterclockwise: 'pass, the second counterclockwise around the first', clockwise: 'pass, the second clockwise around the first',
  meet: 'meet in one point', parallel: 'are parallel', same: 'are the same line',
};
const FIRST = 'stroke-green-600 dark:stroke-green-500';
const SECOND = 'stroke-blue-600 dark:stroke-blue-500';

export const view: ContractView = {
  svg(input, frames, upto) {
    if (VALIDATORS['lines-on-the-grid'].check(input)) return OUT_OF_RANGE;
    const { lines } = input as Input;
    const ends = lines.map((l) => [project([l[0], l[1], l[2]]), project([l[3], l[4], l[5]])]);
    const xs = ends.flatMap((e) => e.map((p) => p[0]));
    const ys = ends.flatMap((e) => e.map((p) => p[1]));
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = Math.min(280 / Math.max(x1 - x0, 1), 260 / Math.max(y1 - y0, 1));
    const X = (x: number): number => (x - (x0 + x1) / 2) * s + 170;
    const Y = (y: number): number => ((y0 + y1) / 2 - y) * s + H / 2;
    const segment = (n: number, cls: string, width: number, more = ''): string => {
      const e = ends[n];
      return e ? `<line ${more}class="${cls}" stroke-width="${width}" stroke-linecap="round" x1="${f(X(e[0][0]))}" y1="${f(Y(e[0][1]))}" x2="${f(X(e[1][0]))}" y2="${f(Y(e[1][1]))}"/>` : '';
    };
    const out = lines.map((_, n) => segment(n, 'stroke-gray-300 dark:stroke-gray-600', 2));
    out.push(`<circle class="stroke-gray-300 dark:stroke-gray-600" fill="none" cx="${EYE.x}" cy="${EYE.y}" r="${R}"/>`);
    const now = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length))).at(-1);
    if (now && lines[now.i] && lines[now.j]) {
      out.push(segment(now.i, FIRST, 6, 'data-pair="first" '), segment(now.j, SECOND, 3, 'data-pair="second" stroke-dasharray="8 6" '));
      const { foot, dir } = alongOnGrid(lines[now.i], lines[now.j]);
      // the circle is as wide as the scene, so the nearest point always lies inside it
      const reach = 2 * Math.max(...lines.flatMap((l) => [Math.hypot(l[0], l[1], l[2]), Math.hypot(l[3], l[4], l[5])]));
      const [x, y] = [EYE.x + (R * foot[0]) / reach, EYE.y - (R * foot[1]) / reach];
      if (dir) {
        const h = Math.sqrt(Math.max(0, R * R - (x - EYE.x) ** 2 - (y - EYE.y) ** 2));
        const at = (t: number, across = 0): string => `${f(x + t * dir[0] - across * dir[1])},${f(y - t * dir[1] - across * dir[0])}`;
        out.push(`<polyline data-eye="second" class="${SECOND}" fill="none" stroke-width="3" points="${at(-h)} ${at(h)}"/>`);
        out.push(`<polygon data-eye="arrow" class="fill-blue-600 dark:fill-blue-500" points="${at(0.7 * h + 10)} ${at(0.7 * h - 8, 8)} ${at(0.7 * h - 8, -8)}"/>`);
      } else out.push(`<circle data-eye="second" class="${SECOND}" fill="none" stroke-width="3" cx="${f(x)}" cy="${f(y)}" r="10"/>`);
      out.push(`<circle data-eye="first" class="fill-green-600 dark:fill-green-500" cx="${EYE.x}" cy="${EYE.y}" r="5"/>`);
    }
    // more numbers than this lie over each other
    if (lines.length <= 12) {
      ends.forEach(([a, b], n) => {
        const third = [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3];
        out.push(`<text class="fill-gray-900 dark:fill-white" font-size="20" text-anchor="middle" x="${f(X(third[0]))}" y="${f(Y(third[1]) - 6)}">${n}</text>`);
      });
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The lines in space, and the second line of the pair as seen along the first" viewBox="0 0 ${W} ${H}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} pair${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const r = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!r) return 'No pair yet.';
    return `Pair ${r.step} of ${frames.length}: lines ${r.i} and ${r.j} ${WORDS[r.relation]}, side product ${r.side}`;
  },
};
