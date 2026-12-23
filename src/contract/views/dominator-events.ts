// The view of the `dominator-events` trace adapter (dominator-tree): the graph on a circle and, up to
// the step the reader is at, what Lengauer and Tarjan have found: the vertices numbered by the
// search, each semidominator as a dashed arrow, and each immediate dominator as a solid one; the
// solid arrows at the end are the dominator tree. Discovered by src/contract/views.ts. Numbers and
// fixed words only: a script's values go through `n` and the request through the contract's
// precondition (the panel redraws while a reader edits it), so nothing typed or returned becomes markup.
import { VALIDATORS } from '../registry.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'dominator-events';

/** One frame of the trace: a vertex numbered, a semidominator found or an immediate dominator fixed. */
export type DominatorFrame = { step: number; event: 'visit' | 'semi' | 'idom'; vertex: number; number?: number; parent?: number; semi?: number; idom?: number };

const W = 640;
const H = 380;
const n = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
const on = (b: boolean, yes: string, no: string): string => (b ? yes : no);

/** What the first `upto` frames establish: each vertex's number, semidominator and immediate dominator. */
export function dominatorsAt(frames: readonly DominatorFrame[], upto: number): { number: Map<number, number>; semi: Map<number, number>; idom: Map<number, number> } {
  const number = new Map<number, number>();
  const semi = new Map<number, number>();
  const idom = new Map<number, number>();
  for (const f of frames.slice(0, Math.max(0, upto))) {
    if (f.event === 'visit') number.set(f.vertex, Number(f.number));
    else if (f.event === 'semi') semi.set(f.vertex, Number(f.semi));
    else idom.set(f.vertex, Number(f.idom));
  }
  return { number, semi, idom };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['flowgraph-in-range'].check(input)) return '<p class="text-xs">This request is out of range: correct it and run again.</p>';
    const frames = all as DominatorFrame[];
    const { vertices, edges, root } = input as { vertices: number; edges: number[][]; root: number };
    const { number, semi, idom } = dominatorsAt(frames, upto);
    const shown = Math.max(0, Math.min(upto, frames.length));
    const R = Math.max(2, Math.min(14, 600 / vertices));
    const at = (v: number) => {
      const a = (2 * Math.PI * v) / vertices - Math.PI / 2;
      return { x: W / 2 + (W / 2 - 40) * Math.cos(a), y: 190 + 150 * Math.sin(a) };
    };
    const arrow = (u: number, v: number, cls: string, extra: string, mark: string) => {
      const [a, b] = [at(u), at(v)];
      const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const [dx, dy] = [((b.x - a.x) / len) * R, ((b.y - a.y) / len) * R];
      return `<line class="${cls}" ${extra} marker-end="url(#${mark})" x1="${n(a.x + dx)}" y1="${n(a.y + dy)}" x2="${n(b.x - dx)}" y2="${n(b.y - dy)}"/>`;
    };
    const lines = edges.map(([u, v], i) => on(u === v,
      `<circle class="stroke-gray-300 dark:stroke-gray-600" fill="none" data-edge="${i}" cx="${n(at(u).x)}" cy="${n(at(u).y - 1.6 * R)}" r="${n(R * 0.7)}"/>`,
      arrow(u, v, 'stroke-gray-300 dark:stroke-gray-600', `stroke-width="1" data-edge="${i}"`, 'ag-dom-arrow')));
    const semis = [...semi].filter(([v, s]) => !idom.has(v) && s >= 0).map(([v, s]) => arrow(s, v, 'stroke-amber-500 dark:stroke-amber-400', `stroke-width="2" stroke-dasharray="5 4" data-semi="${n(v)}"`, 'ag-dom-semi'));
    const tree = [...idom].filter(([, d]) => d >= 0).map(([v, d]) => arrow(d, v, 'stroke-green-700 dark:stroke-green-400', `stroke-width="3" data-idom="${n(v)}"`, 'ag-dom-tree'));
    const ids = Array.from({ length: vertices }, (_, v) => v);
    const state = (v: number) => on(v === root, 'the root', on(idom.has(v), 'dominator fixed', on(semi.has(v), 'semidominator found', on(number.has(v), 'numbered', 'not reached yet'))));
    const fill: Record<string, string> = {
      'the root': 'fill-primary-700 dark:fill-primary-400',
      'dominator fixed': 'fill-green-600 dark:fill-green-500',
      'semidominator found': 'fill-amber-500 dark:fill-amber-400',
      numbered: 'fill-primary-500 dark:fill-primary-600',
      'not reached yet': 'fill-gray-300 dark:fill-gray-600',
    };
    const label = on(vertices <= 40, 'fill-gray-900 dark:fill-white', 'hidden');
    const dots = ids.map((v) => {
      const p = at(v);
      const num = number.has(v) ? ` (number ${n(number.get(v))})` : '';
      return `<circle class="${fill[state(v)]}" data-vertex="${v}" data-state="${state(v)}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(R)}"><title>vertex ${v}${num}: ${state(v)}</title></circle>`
        + `<text class="${label}" font-size="11" text-anchor="middle" x="${n(p.x)}" y="${n(p.y + R + 12)}">${v}</text>`;
    });
    const marker = (id: string, cls: string) => `<marker id="${id}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="${cls}"/></marker>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dominators of ${vertices} vertices and ${edges.length} edges from root ${n(root)}: ${shown} of ${frames.length} steps shown, ${number.size} vertices numbered, ${semi.size} semidominators found, ${idom.size} immediate dominators fixed" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${frames.length}" data-contract-shown="${shown}">`
      + `<defs>${marker('ag-dom-arrow', 'fill-gray-400 dark:fill-gray-500')}${marker('ag-dom-semi', 'fill-amber-500 dark:fill-amber-400')}${marker('ag-dom-tree', 'fill-green-700 dark:fill-green-400')}</defs>`
      + `${lines.join('')}${semis.join('')}${tree.join('')}${dots.join('')}</svg>`;
  },
  caption(all, at, mode) {
    if (mode !== 'step') return `${all.length} step${on(all.length === 1, '', 's')} in the trace the script emitted.`;
    const f = (all as DominatorFrame[])[Math.min(at, all.length) - 1];
    if (!f) return 'Before the first step: no vertex is numbered and no dominator is known.';
    const what = f.event === 'visit'
      ? `the search enters vertex ${n(f.vertex)} and gives it number ${n(f.number)}${on(Number(f.parent) >= 0, `, from vertex ${n(f.parent)}`, ', the root')}`
      : f.event === 'semi'
        ? `vertex ${n(f.vertex)} gets semidominator ${n(f.semi)}: the highest vertex a path can come from around the search tree`
        : `vertex ${n(f.vertex)} gets immediate dominator ${n(f.idom)}: every path from the root to it passes ${n(f.idom)} last`;
    return `Step ${f.step} of ${all.length}: ${what}.`;
  },
};
