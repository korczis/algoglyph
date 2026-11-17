// A reader's own graph on a graph plate (ADR 0010): an edge list of `from`, `to` and `weight`,
// read in this tab, turned into the engine's Graph and laid out for drawing. Pure: the same table,
// direction, size limit and aspect give the same graph, whatever the plate's seed.
import { optionId, type DataTable } from '../../core/data';
import { count } from '../../core/format';
import type { Params, Stat } from '../../core/plate';
import { build, type Edge, type Graph, type Shape } from './graph';

/** How a kernel reads a reader's edge list: the direction its algorithm assumes. */
export interface Reads {
  /** Edges run from `from` to `to`; otherwise either way. */
  directed: boolean;
}

/** The reader's table when the select `key` picks a data option and the page holds it; null otherwise. */
export function readerTable(params: Params, key: string, data?: (id: string) => DataTable | null): DataTable | null {
  const id = optionId(params[key]);
  return id && data ? data(id) : null;
}

/** Layout iterations: enough for a few hundred vertices to untangle, bounded so a rebuild stays cheap. */
const LAYOUT_STEPS = 120;
const M = 0.05;

/**
 * A force layout (Fruchterman–Reingold) started on a circle in id order: deterministic, with no
 * draw, so a link reopened elsewhere shows the same picture. O(steps · n²), at most 240 vertices.
 */
export function layout(n: number, edges: Edge[], aspect: number): { x: number[]; y: number[] } {
  const x = new Float64Array(n); const y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / Math.max(1, n);
    x[i] = aspect / 2 + 0.4 * Math.cos(a); y[i] = 0.5 + 0.4 * Math.sin(a);
  }
  if (n > 1) {
    const k = Math.sqrt((aspect * 1) / n);
    const dx = new Float64Array(n); const dy = new Float64Array(n);
    for (let step = 0; step < LAYOUT_STEPS; step++) {
      const temp = 0.1 * (1 - step / LAYOUT_STEPS) + 0.002;
      dx.fill(0); dy.fill(0);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let ex = x[i] - x[j]; let ey = y[i] - y[j];
          let d2 = ex * ex + ey * ey;
          // coincident vertices are pushed apart along a fixed direction from their ids
          if (d2 < 1e-12) { ex = 1e-3 * (1 + (i % 7)); ey = 1e-3 * (1 + (j % 5)); d2 = ex * ex + ey * ey; }
          const f = (k * k) / d2;
          dx[i] += ex * f; dy[i] += ey * f; dx[j] -= ex * f; dy[j] -= ey * f;
        }
      }
      for (const [u, v] of edges) {
        if (u === v) continue;
        const ex = x[u] - x[v]; const ey = y[u] - y[v];
        const d = Math.sqrt(ex * ex + ey * ey) || 1e-6;
        const f = d / k;
        dx[u] -= ex * f; dy[u] -= ey * f; dx[v] += ex * f; dy[v] += ey * f;
      }
      for (let i = 0; i < n; i++) {
        const d = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]);
        if (d > 0) { const s = Math.min(d, temp) / d; x[i] += dx[i] * s; y[i] += dy[i] * s; }
      }
    }
    // scaled into the drawing box, one scale for both axes so the picture keeps its proportions
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]); }
    const s = Math.min((aspect - 2 * M) / Math.max(1e-9, x1 - x0), (1 - 2 * M) / Math.max(1e-9, y1 - y0));
    const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2;
    for (let i = 0; i < n; i++) { x[i] = aspect / 2 + (x[i] - cx) * s; y[i] = 0.5 + (y[i] - cy) * s; }
  }
  return { x: Array.from(x), y: Array.from(y) };
}

export interface ReaderGraph {
  g: Graph;
  /** The `Input` readout: what was read, and what was left out. */
  input: Stat;
}

/**
 * The reader's edge list as a Graph. Vertices are the distinct ids of `from` and `to`, numbered
 * in ascending order of id; past `maxN` of them, only the edges among the first `maxN` are kept,
 * and the readout says so. The source is the smallest id and the target the largest. Weights are
 * the edge lengths and, for a flow kernel, the capacities; costs and vertex weights are 1.
 */
export function readerGraph(t: DataTable, reads: Reads, shape: Shape, maxN: number, aspect: number): ReaderGraph {
  const [from, to, weight] = t.values;
  const ids = Array.from(new Set([...from, ...to])).sort((a, b) => a - b);
  const kept = ids.slice(0, maxN);
  const index = new Map(kept.map((id, i) => [id, i]));
  const edges: Edge[] = [];
  for (let r = 0; r < t.rows; r++) {
    const u = index.get(from[r]); const v = index.get(to[r]);
    if (u === undefined || v === undefined) continue;
    edges.push([u, v, weight[r]]);
  }
  const n = kept.length;
  const { x, y } = layout(n, edges, aspect);
  const g = build(shape, x, y, edges, reads.directed, {
    s: 0, t: Math.max(0, n - 1), cap: edges.map((e) => e[2]), cost: edges.map(() => 1), vw: x.map(() => 1),
  });
  const left = ids.length - n;
  const dropped = t.rows - edges.length;
  const value = `your data, ${count(n)} vertices and ${count(edges.length)} ${reads.directed ? 'directed ' : ''}edges`
    + (left ? `; the first ${count(n)} ids of ${count(ids.length)} kept, ${count(dropped)} edges to the rest left out` : '');
  return { g, input: { label: 'Input', value } };
}
