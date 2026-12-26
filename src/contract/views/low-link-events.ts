// The view of the `low-link-events` trace adapter (tarjan-scc): the graph on a circle, each entered
// vertex with its discovery number and low link, and below it the stack of waiting vertices up to the
// step the reader is at. A vertex taken off shows its component instead. Found by
// src/contract/views.ts. Numbers and fixed words only: a script's values go through `n` and the
// request through the contract's precondition, so nothing typed or returned becomes markup.
import { VALIDATORS } from '../registry.mjs';
import type { LowLinkFrame } from '../tarjan-scc.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'low-link-events';

const W = 640;
const H = 400;
const n = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
const on = (b: boolean, yes: string, no: string): string => (b ? yes : no);

/** What the first `upto` frames establish: each entered vertex's numbers, the waiting stack and each finished vertex's component. */
export function linksAt(frames: readonly LowLinkFrame[], upto: number): {
  number: Map<number, number>; low: Map<number, number>; waiting: number[]; component: Map<number, number>;
} {
  const number = new Map<number, number>();
  const low = new Map<number, number>();
  const component = new Map<number, number>();
  for (const f of frames.slice(0, Math.max(0, upto))) {
    if (f.event === 'enter') number.set(f.vertex, f.value);
    if (f.event === 'take') component.set(f.vertex, f.value); else low.set(f.vertex, f.value);
  }
  return { number, low, waiting: [...number.keys()].filter((v) => !component.has(v)), component };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['digraph-in-range'].check(input)) return '<p class="text-xs">This request is out of range: correct it and run again.</p>';
    const frames = all as LowLinkFrame[];
    const { vertices, edges } = input as { vertices: number; edges: number[][] };
    const { number, low, waiting, component } = linksAt(frames, upto);
    const shown = Math.max(0, Math.min(upto, frames.length));
    const R = Math.max(2, Math.min(14, 600 / vertices));
    const at = (v: number) => {
      const a = (2 * Math.PI * v) / vertices - Math.PI / 2;
      return { x: W / 2 + (W / 2 - 50) * Math.cos(a), y: 170 + 125 * Math.sin(a) };
    };
    const lines = edges.map(([u, v], i) => {
      const [a, b] = [at(u), at(v)];
      const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const [dx, dy] = [((b.x - a.x) / len) * R, ((b.y - a.y) / len) * R];
      const joined = component.has(u) && component.get(u) === component.get(v);
      const cls = on(joined, 'stroke-green-700 dark:stroke-green-400', 'stroke-gray-300 dark:stroke-gray-600');
      const loop = `<circle class="${cls}" fill="none" data-edge="${i}" cx="${n(a.x)}" cy="${n(a.y - 1.6 * R)}" r="${n(R * 0.7)}"/>`;
      return on(u === v, loop, `<line class="${cls}" stroke-width="${on(joined, '3', '1.2')}" marker-end="url(#ag-scc-arrow)" data-edge="${i}" x1="${n(a.x + dx)}" y1="${n(a.y + dy)}" x2="${n(b.x - dx)}" y2="${n(b.y - dy)}"/>`);
    });
    const ids = Array.from({ length: vertices }, (_, v) => v);
    const state = (v: number) => on(component.has(v), 'taken off', on(number.has(v), 'waiting', 'not entered'));
    const fill: Record<string, string> = { 'taken off': 'fill-green-600 dark:fill-green-500', waiting: 'fill-primary-600 dark:fill-primary-500', 'not entered': 'fill-gray-300 dark:fill-gray-600' };
    const label = on(vertices <= 40, 'fill-gray-900 dark:fill-white', 'hidden');
    const said = (v: number) => on(component.has(v), `component ${n(component.get(v))}`, on(number.has(v), `number ${n(number.get(v))}, low ${n(low.get(v))}`, ''));
    const dots = ids.map((v) => {
      const p = at(v);
      return `<circle class="${fill[state(v)]}" data-vertex="${v}" data-state="${state(v)}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(R)}"><title>vertex ${v}: ${state(v)} ${said(v)}</title></circle>`
        + `<text class="${label}" font-size="11" text-anchor="middle" x="${n(p.x)}" y="${n(p.y + R + 12)}">${v}</text>`
        + `<text class="${label}" font-size="10" text-anchor="middle" x="${n(p.x)}" y="${n(p.y + R + 24)}">${said(v)}</text>`;
    });
    const slot = Math.min(40, (W - 8) / vertices);
    const stack = waiting.map((v, i) => `<rect class="${fill.waiting}" data-waiting="${v}" x="${n(4 + i * slot + slot * 0.05)}" y="362" width="${n(slot * 0.9)}" height="20"/>`
      + `<text class="${on(vertices <= 40, 'fill-white dark:fill-gray-900', 'hidden')}" font-size="11" text-anchor="middle" x="${n(4 + (i + 0.5) * slot)}" y="376">${v}</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tarjan's search on ${vertices} vertices and ${edges.length} edges: ${shown} of ${frames.length} events shown, ${waiting.length} vertices waiting, ${component.size} taken off into ${new Set(component.values()).size} components" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${frames.length}" data-contract-shown="${shown}">`
      + '<defs><marker id="ag-scc-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fill-gray-400 dark:fill-gray-500"/></marker></defs>'
      + `${lines.join('')}${dots.join('')}<text class="fill-gray-700 dark:fill-gray-300" font-size="11" x="4" y="354">Waiting stack, the latest on the right</text>${stack.join('')}</svg>`;
  },
  caption(all, at, mode) {
    if (mode !== 'step') return `${all.length} event${on(all.length === 1, '', 's')} in the trace the script emitted.`;
    const f = (all as LowLinkFrame[])[Math.min(at, all.length) - 1];
    if (!f) return 'Before the first event: no vertex is entered, the waiting stack is empty.';
    const what = {
      enter: `enter vertex ${n(f.vertex)}, number ${n(f.value)}: it waits on the stack`,
      lower: `vertex ${n(f.vertex)} sees a vertex still waiting further down: its low link drops to ${n(f.value)}`,
      take: `take vertex ${n(f.vertex)} off the stack into component ${n(f.value)}`,
    };
    return `Event ${f.step} of ${all.length}: ${what[f.event]}.`;
  },
};
