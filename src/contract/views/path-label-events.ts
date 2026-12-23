// The view of the `path-label-events` trace adapter (dag-path-labels): the graph on a circle and,
// up to the step the reader is at, what the run has done: the vertices placed in topological order,
// each with its place, and the edges that have carried their tail's paths, the last of them
// marked; an edge with a label shows it. Discovered by src/contract/views.ts. Numbers and fixed
// words only: a script's values go through `n` and the request through the contract's precondition
// (the panel redraws while a reader edits it), so nothing typed or returned becomes markup.
import { VALIDATORS } from '../registry.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'path-label-events';

/** One frame of the trace: a vertex placed in the order, or an edge carrying its tail's list. */
export type PathLabelFrame = { step: number; event: 'place' | 'carry'; vertex?: number; place?: number; from?: number; to?: number; label?: number; masks?: number };

const W = 640;
const H = 380;
const n = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
const on = (b: boolean, yes: string, no: string): string => (b ? yes : no);

/** What the first `upto` frames establish: each vertex's place, and the edges carried so far as "from>to>label". */
export function carriedAt(frames: readonly PathLabelFrame[], upto: number): { place: Map<number, number>; carried: string[]; last: string | null } {
  const place = new Map<number, number>();
  const carried: string[] = [];
  let last: string | null = null;
  for (const f of frames.slice(0, Math.max(0, upto))) {
    if (f.event === 'place') { place.set(Number(f.vertex), Number(f.place)); last = null; } else {
      last = `${n(f.from)}>${n(f.to)}>${n(f.label)}`;
      carried.push(last);
    }
  }
  return { place, carried, last };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['labelled-graph-in-range'].check(input)) return '<p class="text-xs">This request is out of range: correct it and run again.</p>';
    const frames = all as PathLabelFrame[];
    const { vertices, edges, source } = input as { vertices: number; edges: number[][]; source: number };
    const { place, carried, last } = carriedAt(frames, upto);
    const shown = Math.max(0, Math.min(upto, frames.length));
    const R = Math.max(2, Math.min(14, 600 / vertices));
    const at = (v: number) => {
      const a = (2 * Math.PI * v) / vertices - Math.PI / 2;
      return { x: W / 2 + (W / 2 - 40) * Math.cos(a), y: 190 + 150 * Math.sin(a) };
    };
    const left = new Map<string, number>();
    for (const k of carried) left.set(k, (left.get(k) ?? 0) + 1);
    const lines = edges.map(([u, v, l], i) => {
      const key = `${n(u)}>${n(v)}>${n(l)}`;
      const done = (left.get(key) ?? 0) > 0;
      if (done) left.set(key, left.get(key)! - 1);
      const cls = on(done, on(key === last, 'stroke-green-700 dark:stroke-green-400', 'stroke-primary-600 dark:stroke-primary-400'), 'stroke-gray-300 dark:stroke-gray-600');
      const width = on(key === last && done, '3', on(done, '2', '1'));
      const [a, b] = [at(u), at(v)];
      if (u === v) return `<circle class="${cls}" fill="none" data-edge="${i}" data-carried="${on(done, 'yes', 'no')}" cx="${n(a.x)}" cy="${n(a.y - 1.6 * R)}" r="${n(R * 0.7)}"/>`;
      const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const [dx, dy] = [((b.x - a.x) / len) * R, ((b.y - a.y) / len) * R];
      const tag = Number(l) > 0 && vertices <= 40
        ? `<text class="fill-amber-600 dark:fill-amber-400" font-size="10" text-anchor="middle" x="${n((a.x + b.x) / 2)}" y="${n((a.y + b.y) / 2 - 4)}">${n(l)}</text>` : '';
      return `<line class="${cls}" stroke-width="${width}" data-edge="${i}" data-carried="${on(done, 'yes', 'no')}" marker-end="url(#ag-pl-arrow)" x1="${n(a.x + dx)}" y1="${n(a.y + dy)}" x2="${n(b.x - dx)}" y2="${n(b.y - dy)}"/>${tag}`;
    });
    const state = (v: number) => on(v === source, 'the source', on(place.has(v), 'placed', 'not placed yet'));
    const fill: Record<string, string> = {
      'the source': 'fill-primary-700 dark:fill-primary-400',
      placed: 'fill-green-600 dark:fill-green-500',
      'not placed yet': 'fill-gray-300 dark:fill-gray-600',
    };
    const label = on(vertices <= 40, 'fill-gray-900 dark:fill-white', 'hidden');
    const dots = Array.from({ length: vertices }, (_, v) => {
      const p = at(v);
      const where = place.has(v) ? ` (place ${n(place.get(v))})` : '';
      return `<circle class="${fill[state(v)]}" data-vertex="${v}" data-state="${state(v)}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(R)}"><title>vertex ${v}${where}: ${state(v)}</title></circle>`
        + `<text class="${label}" font-size="11" text-anchor="middle" x="${n(p.x)}" y="${n(p.y + R + 12)}">${v}</text>`;
    });
    const marker = `<marker id="ag-pl-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fill-gray-400 dark:fill-gray-500"/></marker>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Paths by labels over ${vertices} vertices and ${edges.length} edges from source ${n(source)}: ${shown} of ${frames.length} steps shown, ${place.size} vertices placed, ${carried.length} edges carried" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${frames.length}" data-contract-shown="${shown}">`
      + `<defs>${marker}</defs>${lines.join('')}${dots.join('')}</svg>`;
  },
  caption(all, at, mode) {
    if (mode !== 'step') return `${all.length} step${on(all.length === 1, '', 's')} in the trace the script emitted.`;
    const f = (all as PathLabelFrame[])[Math.min(at, all.length) - 1];
    if (!f) return 'Before the first step: no vertex is placed and no path is counted.';
    const what = f.event === 'place'
      ? `vertex ${n(f.vertex)} takes place ${n(f.place)} in the topological order${on(Number(f.place) === 0, ', the source', '')}`
      : `the edge from ${n(f.from)} to ${n(f.to)}${on(Number(f.label) > 0, ` with label ${n(f.label)}`, '')} carries ${n(f.masks)} entr${on(Number(f.masks) === 1, 'y', 'ies')} of paths by labels`;
    return `Step ${f.step} of ${all.length}: ${what}.`;
  },
};
