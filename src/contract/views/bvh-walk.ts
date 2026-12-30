// The view of the `bvh-walk` trace adapter (ray-casting-bvh): the scene from an oblique angle, the
// boxes the current ray has looked at so far, coloured by what became of them, and the nearest
// triangle. Discovered by src/contract/views.ts. Numbers and fixed words only: nothing a script
// returns becomes markup.
import type { ContractView } from '../views';
import type { Request, Step } from '../ray-casting-bvh.mjs';

export const ADAPTER = 'bvh-walk';

const W = 640;
const H = 360;
const PAD = 20;
const f = (v: number): string => (Math.round(v * 10) / 10).toFixed(1);
/** Depth goes up and to the right, so a box shows three of its sides. */
const flat = (x: number, y: number, z: number): [number, number] => [x + 0.45 * z, y + 0.3 * z];
/** The corners of a box [min x, y, z, max x, y, z], drawn flat. */
const eight = (b: number[]): [number, number][] => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => flat(b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]));
const TONE: Record<Step['outcome'], string> = {
  entered: 'stroke-blue-600 dark:stroke-blue-500',
  tested: 'stroke-green-600 dark:stroke-green-500',
  missed: 'stroke-gray-400 dark:stroke-gray-500',
  behind: 'stroke-gray-400 dark:stroke-gray-500',
  beyond: 'stroke-red-600 dark:stroke-red-500',
};
const WORDS: Record<Step['outcome'], string> = {
  entered: 'the ray enters this box',
  tested: 'a leaf, its triangles tested',
  missed: 'the ray passes beside this box: skipped',
  behind: 'the box lies behind the start: skipped',
  beyond: 'the box begins no nearer than the hit so far: skipped',
};
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

export const view: ContractView = {
  svg(input, frames, upto) {
    const { triangles, rays } = input as Request;
    const rows = (frames as Step[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const now = rows[rows.length - 1];
    // the picture holds the box around the whole scene, whose far corners reach past every triangle
    const side = (a: number, end: (...v: number[]) => number): number => end(...triangles.flatMap((t) => [t[a], t[a + 3], t[a + 6]]));
    const whole = [0, 1, 2].map((a) => side(a, Math.min)).concat([0, 1, 2].map((a) => side(a, Math.max)));
    const corners = eight(whole);
    const ray = rays[now?.ray ?? 0];
    if (ray) corners.push(flat(ray[0], ray[1], ray[2]));
    const [xs, ys] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = Math.min((W - 2 * PAD) / Math.max(x1 - x0, 1), (H - 2 * PAD) / Math.max(y1 - y0, 1));
    const at = ([x, y]: [number, number]): [string, string] => [f((x - (x0 + x1) / 2) * s + W / 2), f(((y0 + y1) / 2 - y) * s + H / 2)];
    const out: string[] = [];
    // the nearest triangle is drawn last, over the others
    const last = (i: number): number => (now && i === now.nearest ? 1 : 0);
    for (const [i, t] of [...triangles.entries()].sort((p, q) => last(p[0]) - last(q[0]))) {
      const tone = last(i) ? 'fill-green-200 stroke-green-700 dark:fill-green-800 dark:stroke-green-400' : 'fill-gray-100 stroke-gray-300 dark:fill-gray-700 dark:stroke-gray-600';
      out.push(`<polygon data-triangle="${i}" class="${tone}" points="${[0, 3, 6].map((k) => at(flat(t[k], t[k + 1], t[k + 2])).join(',')).join(' ')}"/>`);
    }
    for (const r of rows.filter((q) => q.ray === now.ray)) {
      const p = eight(r.box).map(at);
      const d = EDGES.map(([a, c]) => `M${p[a].join(' ')}L${p[c].join(' ')}`).join('');
      const skipped = r.outcome !== 'entered' && r.outcome !== 'tested';
      out.push(`<path data-node="${Math.round(r.node)}" class="fill-none ${TONE[r.outcome]}" stroke-width="${r === now ? 2.5 : 1}"${skipped ? ' stroke-dasharray="4 3"' : ''} d="${d}"/>`);
    }
    if (ray) {
      // far enough to leave the picture; the viewBox clips it
      const far = (4 * (x1 - x0 + y1 - y0) + 400) / Math.hypot(ray[3], ray[4], ray[5]);
      const [a, b] = [at(flat(ray[0], ray[1], ray[2])), at(flat(ray[0] + far * ray[3], ray[1] + far * ray[4], ray[2] + far * ray[5]))];
      out.push(`<line class="stroke-gray-900 dark:stroke-white" stroke-width="1.5" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><circle class="fill-gray-900 dark:fill-white" cx="${a[0]}" cy="${a[1]}" r="4"/>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The scene, one ray and the boxes it has looked at" viewBox="0 0 ${W} ${H}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} box${frames.length === 1 ? '' : 'es'} and leaves in the trace the script emitted.`;
    const r = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!r) return 'No box yet.';
    return `Step ${Math.max(1, Math.min(at, frames.length))} of ${frames.length}, ray ${r.ray}, node ${r.node}: ${WORDS[r.outcome]}${r.tests ? ` (${r.tests})` : ''}; nearest so far ${r.nearest < 0 ? 'none' : `triangle ${r.nearest}`}`;
  },
};
