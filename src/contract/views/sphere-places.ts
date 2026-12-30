// The view of the `sphere-places` trace adapter (fibonacci-sphere): the sphere from a fixed place, the
// points taken so far and the edges whose two ends have a point, the newest vertex with the one it was
// met from. Discovered by src/contract/views.ts. Numbers and fixed words only.
import { dot, project, type V3 } from '../../core/space3';
import type { SphereInput } from '../fibonacci-sphere.mjs';
import { VALIDATORS } from '../registry.mjs';
import { applied, num, OUT_OF_RANGE } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'sphere-places';

interface Row { step: number; vertex: number; from: number; x: number; y: number; z: number }
const W = 640;
const H = 360;
const R = 160;
const EYE: V3 = [4, -7, 3.5];
const FAR = Math.sqrt(dot(EYE, EYE));

/** On the page, and from −1 at the back to 1 in front. The script's axis is y; here it points up. */
function seen(r: Row): { x: number; y: number; depth: number } {
  const p: V3 = [r.x, -r.z, r.y], [x, y] = project(p);
  return { x: W / 2 + R * x, y: H / 2 - R * y, depth: dot(p, EYE) / FAR };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['graph-for-the-sphere'].check(input)) return OUT_OF_RANGE;
    const { vertices, edges } = input as SphereInput;
    const frames = applied<Row>(all, upto), last = frames.at(-1);
    const at = new Map(frames.map((r) => [r.vertex, { ...seen(r), r }]));
    const fade = (depth: number): string => (0.55 + 0.45 * ((depth + 1) / 2)).toFixed(2);
    const line = (u: number, v: number, cls: string, width: number, more: string): string => {
      const a = at.get(u), b = at.get(v);
      return a && b ? `<line ${more}class="${cls}" stroke-width="${width}" stroke-opacity="${fade((a.depth + b.depth) / 2)}" x1="${num(a.x)}" y1="${num(a.y)}" x2="${num(b.x)}" y2="${num(b.y)}"/>` : '';
    };
    const out = [`<circle class="stroke-gray-300 dark:stroke-gray-600" fill="none" cx="${W / 2}" cy="${H / 2}" r="${R}"/>`];
    for (const [u, v] of edges) out.push(line(u, v, 'stroke-gray-400 dark:stroke-gray-500', 1.5, 'data-edge '));
    if (last) out.push(line(last.vertex, last.from, 'stroke-green-600 dark:stroke-green-500', 4, 'data-met '));
    const names: string[] = [];
    const size = Math.max(3, Math.min(11, 60 / Math.sqrt(vertices)));
    for (const [v, p] of [...at].sort((a, b) => a[1].depth - b[1].depth)) {
      const now = v === last?.vertex;
      const tone = now ? 'fill-green-600 dark:fill-green-500' : 'fill-primary-600 dark:fill-primary-500';
      out.push(`<circle data-vertex="${num(v)}" class="${tone}" fill-opacity="${now ? 1 : fade(p.depth)}" cx="${num(p.x)}" cy="${num(p.y)}" r="${num(now ? size + 2 : size)}"><title>vertex ${num(v)}, place ${num(p.r.step - 1)}</title></circle>`);
      // more numbers than this lie over each other
      if (vertices <= 30) names.push(`<text class="fill-gray-900 dark:fill-white" font-size="18" x="${num(p.x + size + 3)}" y="${num(p.y - 5)}">${num(v)}</text>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A graph of ${vertices} vertices on the sphere: ${frames.length} have taken their point" viewBox="0 0 ${W} ${H}" class="w-full h-auto">${[...out, ...names].join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} vertices placed in the trace the script emitted.`;
    const r = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!r) return 'No vertex has a point yet.';
    const how = r.from < 0 ? 'starts a search' : `was met from vertex ${num(r.from)}`;
    return `Vertex ${num(r.vertex)} ${how} and takes place ${r.step - 1} of ${frames.length}, at height ${r.y.toFixed(3)}`;
  },
};
