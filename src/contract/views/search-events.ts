// The view of the `search-events` trace adapter (topological-sort): the graph on a circle with the
// search path up to the step the reader is at, and below it the places of the order, filled from the
// last one as vertices finish. Discovered by src/contract/views.ts. Numbers and fixed words only:
// a script's values go through `n` and the request through the contract's precondition (the panel
// redraws while a reader edits it), so nothing typed or returned becomes markup.
import { VALIDATORS } from '../registry.mjs';
import type { SearchFrame } from '../topological-sort.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'search-events';

const W = 640;
const H = 400;
const n = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
const on = (b: boolean, yes: string, no: string): string => (b ? yes : no);

/** What the first `upto` frames establish: the search path, and the place of each finished vertex. */
export function searchAt(frames: readonly SearchFrame[], upto: number): { path: number[]; place: Map<number, number> } {
  const path: number[] = [];
  const place = new Map<number, number>();
  for (const f of frames.slice(0, Math.max(0, upto))) {
    path.length = Math.min(path.length, f.depth);
    if (f.event === 'finish') place.set(f.vertex, f.place); else path.push(f.vertex);
  }
  return { path, place };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['digraph-in-range'].check(input)) return '<p class="text-xs">This request is out of range: correct it and run again.</p>';
    const frames = all as SearchFrame[];
    const { vertices, edges } = input as { vertices: number; edges: number[][] };
    const { path, place } = searchAt(frames, upto);
    const shown = Math.max(0, Math.min(upto, frames.length));
    const R = Math.max(2, Math.min(14, 600 / vertices));
    const at = (v: number) => {
      const a = (2 * Math.PI * v) / vertices - Math.PI / 2;
      return { x: W / 2 + (W / 2 - 40) * Math.cos(a), y: 170 + 130 * Math.sin(a) };
    };
    const lines = edges.map(([u, v], i) => {
      const [a, b] = [at(u), at(v)];
      const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const [dx, dy] = [((b.x - a.x) / len) * R, ((b.y - a.y) / len) * R];
      const tree = path.some((x, k) => x === u && path[k + 1] === v);
      const cls = on(tree, 'stroke-primary-700 dark:stroke-primary-400', 'stroke-gray-300 dark:stroke-gray-600');
      const loop = `<circle class="${cls}" fill="none" data-edge="${i}" cx="${n(a.x)}" cy="${n(a.y - 1.6 * R)}" r="${n(R * 0.7)}"/>`;
      return on(u === v, loop, `<line class="${cls}" stroke-width="${on(tree, '3', '1.2')}" marker-end="url(#ag-topo-arrow)" data-edge="${i}" x1="${n(a.x + dx)}" y1="${n(a.y + dy)}" x2="${n(b.x - dx)}" y2="${n(b.y - dy)}"/>`);
    });
    const ids = Array.from({ length: vertices }, (_, v) => v);
    const state = (v: number) => on(place.has(v), 'placed', on(path.includes(v), 'on the path', 'not entered'));
    const fill: Record<string, string> = { placed: 'fill-green-600 dark:fill-green-500', 'on the path': 'fill-primary-600 dark:fill-primary-500', 'not entered': 'fill-gray-300 dark:fill-gray-600' };
    const label = on(vertices <= 40, 'fill-gray-900 dark:fill-white', 'hidden');
    const dots = ids.map((v) => {
      const p = at(v);
      return `<circle class="${fill[state(v)]}" data-vertex="${v}" data-state="${state(v)}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(R)}"><title>vertex ${v}: ${state(v)}</title></circle>`
        + `<text class="${label}" font-size="11" text-anchor="middle" x="${n(p.x)}" y="${n(p.y + R + 12)}">${v}</text>`;
    });
    const slot = (W - 8) / vertices;
    const slots = ids.map((i) => `<rect class="fill-none stroke-gray-300 dark:stroke-gray-600" data-place="${i}" x="${n(4 + i * slot)}" y="350" width="${n(slot)}" height="24"/>`);
    const placed = [...place].map(([v, i]) => `<rect class="${fill.placed}" x="${n(4 + i * slot + slot * 0.1)}" y="352" width="${n(slot * 0.8)}" height="20" data-placed="${n(v)}"/>`
      + `<text class="${label}" font-size="11" text-anchor="middle" x="${n(4 + (i + 0.5) * slot)}" y="390">${n(v)}</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Depth-first search on ${vertices} vertices and ${edges.length} edges: ${shown} of ${frames.length} events shown, ${place.size} vertices placed, ${path.length} on the search path" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${frames.length}" data-contract-shown="${shown}">`
      + '<defs><marker id="ag-topo-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fill-gray-400 dark:fill-gray-500"/></marker></defs>'
      + `${lines.join('')}${dots.join('')}${slots.join('')}${placed.join('')}</svg>`;
  },
  caption(all, at, mode) {
    if (mode !== 'step') return `${all.length} event${on(all.length === 1, '', 's')} in the trace the script emitted.`;
    const f = (all as SearchFrame[])[Math.min(at, all.length) - 1];
    if (!f) return 'Before the first event: no vertex is entered, no place is filled.';
    return `Event ${f.step} of ${all.length}: ${on(f.event === 'enter', `enter vertex ${n(f.vertex)} at depth ${n(f.depth)}`, `finish vertex ${n(f.vertex)}: everything it points to is finished, so it takes place ${n(f.place)}`)}.`;
  },
};
