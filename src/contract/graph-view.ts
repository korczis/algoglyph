// The run of a shortest-path search, drawn from the trace the algorithm itself emitted (frames of
// the contract's graph-events adapter, src/contract/dijkstra.mjs): the vertices on a circle in the
// order the edges name them, every edge as an arrow, and, up to the step the reader is at, the
// settled vertices, the frontier, each vertex's tentative cost, the shortest-path tree so far and
// the edge being relaxed. Nothing is computed that the trace does not say. Pure: it returns SVG
// markup, and every vertex name is escaped, so nothing a script or a reader types becomes markup;
// test/contract-dijkstra.test.ts.
import type { Edge, GraphFrame } from './dijkstra.mjs';

const W = 640;
const H = 400;
const R = 14;

const num = (v: number): string => String(Math.round(v * 100) / 100);
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface GraphView {
  edges: readonly Edge[];
  start: string;
  target: string;
  frames: readonly GraphFrame[];
  /** How many of the frames are applied (the step the reader is at). */
  upto: number;
}

/** What the first `upto` frames establish: settled, frontier, tentative costs, tree, last frame. */
export function stateAt(frames: readonly GraphFrame[], upto: number) {
  const settled = new Set<string>();
  const cost = new Map<string, number>();
  const parent = new Map<string, string>();
  const queued = new Map<string, number>();
  let last: GraphFrame | null = null;
  for (const f of frames.slice(0, Math.max(0, Math.min(upto, frames.length)))) {
    last = f;
    if (f.kind === 'relaxation' && f.improved) { cost.set(f.to!, f.via!); parent.set(f.to!, f.from!); }
    else if (f.kind === 'frontier' && f.op === 'push') { cost.set(f.vertex!, f.cost); queued.set(f.vertex!, (queued.get(f.vertex!) ?? 0) + 1); }
    else if (f.kind !== 'relaxation') {
      queued.set(f.vertex!, (queued.get(f.vertex!) ?? 1) - 1);
      if (f.kind === 'visit') settled.add(f.vertex!);
    }
  }
  const frontier = new Set([...queued].filter(([v, n]) => n > 0 && !settled.has(v)).map(([v]) => v));
  return { settled, cost, parent, frontier, last };
}

/** The SVG of the search after `upto` frames. */
export function graphSvg(v: GraphView): string {
  const names: string[] = [];
  for (const e of v.edges) for (const n of [e.from, e.to]) if (!names.includes(n)) names.push(n);
  const at = new Map(names.map((n, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, names.length) - Math.PI / 2;
    return [n, { x: W / 2 + (W / 2 - 60) * Math.cos(a), y: H / 2 + (H / 2 - 40) * Math.sin(a) }];
  }));
  const s = stateAt(v.frames, v.upto);
  const relaxing = s.last?.kind === 'relaxation' ? s.last : null;
  const out: string[] = [
    '<defs><marker id="ag-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fill-gray-400 dark:fill-gray-500"/></marker></defs>',
  ];
  v.edges.forEach((e, i) => {
    const a = at.get(e.from)!;
    const b = at.get(e.to)!;
    const tree = s.parent.get(e.to) === e.from;
    const hot = relaxing && relaxing.from === e.from && relaxing.to === e.to && relaxing.cost === e.cost;
    const cls = hot ? (relaxing.improved ? 'stroke-green-600 dark:stroke-green-400' : 'stroke-red-600 dark:stroke-red-400')
      : tree ? 'stroke-primary-700 dark:stroke-primary-400' : 'stroke-gray-300 dark:stroke-gray-600';
    const width = hot || tree ? 3 : 1.5;
    if (e.from === e.to) {
      out.push(`<circle class="${cls}" fill="none" stroke-width="${width}" data-edge="${i}" cx="${num(a.x)}" cy="${num(a.y - R - 8)}" r="8"/>`);
      return;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const [x1, y1, x2, y2] = [a.x + (dx / len) * R, a.y + (dy / len) * R, b.x - (dx / len) * R, b.y - (dy / len) * R];
    out.push(`<line class="${cls}" stroke-width="${width}" marker-end="url(#ag-arrow)" data-edge="${i}"${hot ? ` data-relaxing="${relaxing.improved ? 'improved' : 'kept'}"` : ''}${tree ? ' data-tree=""' : ''} x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}"><title>${esc(e.from)} → ${esc(e.to)}: ${num(e.cost)}</title></line>`);
    out.push(`<text class="fill-gray-500 dark:fill-gray-400" font-size="10" text-anchor="middle" x="${num((x1 + x2) / 2)}" y="${num((y1 + y2) / 2 - 3)}">${num(e.cost)}</text>`);
  });
  for (const n of names) {
    const p = at.get(n)!;
    const state = s.settled.has(n) ? 'settled' : s.frontier.has(n) ? 'frontier' : 'unreached';
    const cls = state === 'settled' ? 'fill-green-600 dark:fill-green-500' : state === 'frontier' ? 'fill-primary-600 dark:fill-primary-500' : 'fill-gray-300 dark:fill-gray-600';
    const ring = n === v.start || n === v.target ? ' stroke-gray-900 dark:stroke-white' : '';
    const c = s.cost.get(n);
    out.push(`<circle class="${cls}${ring}" stroke-width="2" data-vertex="${esc(n)}" data-state="${state}" cx="${num(p.x)}" cy="${num(p.y)}" r="${R}"><title>${esc(n)}: ${state}${c === undefined ? '' : `, cost ${num(c)}`}</title></circle>`);
    out.push(`<text class="fill-gray-900 dark:fill-white" font-size="11" text-anchor="middle" x="${num(p.x)}" y="${num(p.y + R + 13)}">${esc(n)}${c === undefined ? '' : ` · ${num(c)}`}</text>`);
  }
  const shown = Math.max(0, Math.min(v.upto, v.frames.length));
  const label = `Shortest-path search from ${esc(v.start)} to ${esc(v.target)}: ${names.length} vertices, ${v.edges.length} edges; ${shown} of ${v.frames.length} operations shown, ${s.settled.size} settled`;
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${v.frames.length}" data-contract-shown="${shown}" data-settled="${s.settled.size}">${out.join('')}</svg>`;
}

/** One line about the operation the reader is at (0 is before the first). */
export function graphCaption(frames: readonly GraphFrame[], at: number): string {
  if (at <= 0) return frames.length ? 'Before the first operation: the frontier is empty and nothing is settled.' : 'The run emitted no operations.';
  const f = frames[Math.min(at, frames.length) - 1];
  const head = `Operation ${f.step} of ${frames.length}: `;
  if (f.kind === 'visit') return `${head}settle ${f.vertex} at cost ${num(f.cost)}; it is final, no cheaper way can appear (no cost is negative).`;
  if (f.kind === 'relaxation') {
    return `${head}relax ${f.from} → ${f.to} (${num(f.cost)}): ${num(f.via!)} ${f.improved ? (f.before == null ? `reaches ${f.to} for the first time` : `improves on ${num(f.before)}`) : `does not improve on ${num(f.before!)}`}.`;
  }
  return f.op === 'push'
    ? `${head}push ${f.vertex} at ${num(f.cost)} onto the frontier (${f.size} entr${f.size === 1 ? 'y' : 'ies'}).`
    : `${head}drop a stale entry of ${f.vertex} at ${num(f.cost)}: it is settled or has a cheaper entry.`;
}
