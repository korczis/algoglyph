// What the flow studio's panes show, derived (docs/design/flow/README.md): the library's groups,
// tiles and search from the node registry and the catalogue, the inspector's typed fields from a
// node's parameter schema and its I/O rows from its ports, the log from the runtime's execution.
// Nothing here is a list typed by hand, and nothing touches the DOM, so the unit tests read
// exactly what the page draws (test/flow-studio-model.test.ts).
import type { ParamDef, Params, ParamValue } from '../core/plate';
import type { Edge, GraphDoc } from './graph';
import { defOf, type AnyNodeDef, type Category, type Registry, type View } from './node';
import type { Execution, NodeTrace } from './runtime';
import { KINDS, show, type PortType } from './types';

/** A group of the library, in the order a graph reads: what makes values, what changes them, what shows them. */
export const GROUPS: readonly { category: Category; title: string }[] = [
  { category: 'provider', title: 'Sources' },
  { category: 'processor', title: 'Processors' },
  { category: 'sink', title: 'Views' },
];

/** The glyph a tile is drawn with: a view's own kind, else the kind of value its first output carries. */
export type Glyph = PortType['kind'] | View | 'node';

export function glyphOf(d: AnyNodeDef): Glyph {
  if (d.view) return d.view;
  return d.outputs[0]?.type.kind ?? 'node';
}

/** The catalogue title of an entry id, when there is one (src/core/catalogue.ts `entry`). */
export type TitleOf = (id: string) => string | undefined;

export interface LibraryItem {
  type: string;
  title: string;
  summary: string;
  category: Category;
  glyph: Glyph;
  /** The catalogue kernels a derived node offers (0 for a declared node). */
  kernels: number;
  /** The kernel whose title matched the search, when the node's own text did not. */
  match?: string;
  favorite: boolean;
}

export interface LibraryGroup { category: Category; title: string; items: LibraryItem[] }

export interface Library {
  favorites: LibraryItem[];
  groups: LibraryGroup[];
  /** Every item shown, favourites not counted twice. */
  shown: number;
  /** Every node type in the registry. */
  total: number;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/**
 * The library for a search term: every registry node whose title, summary or type contains every
 * word of the term, or, for a derived node, whose kernels' catalogue titles do. Groups keep the
 * registry's order; favourites (node types) are listed first as well, in the reader's order.
 */
export function library(reg: Registry, term = '', favorites: readonly string[] = [], titleOf: TitleOf = () => undefined): Library {
  const words = norm(term).split(/\s+/).filter(Boolean);
  const hit = (text: string) => words.every((w) => norm(text).includes(w));
  const items: LibraryItem[] = [];
  for (const d of reg.values()) {
    const own = `${d.title} ${d.summary} ${d.type}`;
    let match: string | undefined;
    if (words.length && !hit(own)) {
      match = d.origin?.entries.map((id) => titleOf(id) ?? id).find((t) => hit(t));
      if (!match) continue;
    }
    items.push({
      type: d.type, title: d.title, summary: d.summary, category: d.category, glyph: glyphOf(d),
      kernels: d.origin?.entries.length ?? 0, ...(match ? { match } : {}), favorite: favorites.includes(d.type),
    });
  }
  const byType = new Map(items.map((i) => [i.type, i]));
  return {
    favorites: favorites.map((t) => byType.get(t)).filter((i): i is LibraryItem => Boolean(i)),
    groups: GROUPS.map((g) => ({ ...g, items: items.filter((i) => i.category === g.category) })),
    shown: items.length,
    total: reg.size,
  };
}

/** A typed input of the inspector, read from one parameter's declaration. */
export interface Field {
  key: string;
  label: string;
  kind: 'number' | 'select' | 'toggle';
  value: ParamValue;
  /** The unit the value is in, when the declaration names one ('Hz'); '' for a pure number. */
  unit: string;
  /** A sentence about the parameter, when its hint is one rather than a unit. */
  hint: string;
  min?: number;
  max?: number;
  step?: number;
  log?: boolean;
  options?: { value: string; label: string }[];
  /** False while the parameter means nothing in the node's current mode (ParamDef.when). */
  shown: boolean;
}

/** A hint that is a single word or symbol is the unit of a range (`Hz`, `s`); anything longer is prose. */
export const isUnit = (hint: string | undefined) => Boolean(hint && /^[A-Za-z%°µ/]{1,6}$/.test(hint));

export function field(p: ParamDef, params: Params): Field {
  const value = params[p.key] ?? p.value;
  const shown = !p.when || p.when.values.includes(String(params[p.when.key]));
  const base = {
    key: p.key, label: p.label, value, shown,
    unit: p.kind === 'range' && isUnit(p.hint) ? (p.hint as string) : '',
    hint: p.hint && !(p.kind === 'range' && isUnit(p.hint)) ? p.hint : '',
  };
  if (p.kind === 'range') return { ...base, kind: 'number', min: p.min, max: p.max, step: p.step, ...(p.log ? { log: true } : {}) };
  if (p.kind === 'select') return { ...base, kind: 'select', options: p.options.map((o) => ({ ...o })) };
  return { ...base, kind: 'toggle' };
}

export const fields = (d: AnyNodeDef, params: Params): Field[] => d.params.map((p) => field(p, params));

/** One port of a node as the inspector's I/O tab lists it. */
export interface PortRow {
  id: string;
  label: string;
  dir: 'in' | 'out';
  /** The type as the graph resolved it on this node (units bound), written out. */
  type: string;
  kind: PortType['kind'];
  required: boolean;
  /** `node.port` on the other end of each edge. */
  peers: string[];
}

export function ports(doc: GraphDoc, d: AnyNodeDef, node: string, resolved: Record<string, PortType> = {}): PortRow[] {
  const peer = (e: Edge, dir: 'in' | 'out') => (dir === 'in' ? `${e.from.node}.${e.from.port}` : `${e.to.node}.${e.to.port}`);
  const row = (dir: 'in' | 'out') => (p: AnyNodeDef['inputs'][number]): PortRow => {
    const t = dir === 'out' ? resolved[p.id] ?? p.type : p.type;
    const edges = doc.edges.filter((e) => (dir === 'in' ? e.to.node === node && e.to.port === p.id : e.from.node === node && e.from.port === p.id));
    return { id: p.id, label: p.label, dir, type: show(t), kind: t.kind, required: Boolean(p.required), peers: edges.map((e) => peer(e, dir)) };
  };
  return [...d.inputs.map(row('in')), ...d.outputs.map(row('out'))];
}

/** The line under a card's title: the kernel a derived node runs, else the entry it runs, else its type. */
export function subtitle(d: AnyNodeDef, params: Params, titleOf: TitleOf = () => undefined): string {
  if (d.origin) {
    const id = String(params[d.origin.param] ?? '');
    return titleOf(id) ?? id;
  }
  if (d.entry) return titleOf(d.entry) ?? d.entry;
  const p = d.outputs[0] ?? d.inputs[0];
  return p ? show(p.type) : d.type;
}

/** The entry a node instance runs now: a derived node's chosen kernel, or a declared node's entry. */
export const entryOf = (d: AnyNodeDef, params: Params): string | undefined =>
  d.entry ?? (d.origin ? String(params[d.origin.param]) : undefined);

// ---- the log: the runtime's own events, one line each --------------------------------------------

export type Level = 'ok' | 'reused' | 'wait' | 'error' | 'info';

export interface LogLine { level: Level; text: string; node?: string }

export interface RunCounts { ran: number; reused: number; waiting: number; failed: number; total: number }

export function counts(x: Execution): RunCounts {
  const t = [...x.nodes.values()];
  return {
    ran: t.filter((n) => n.status === 'done' && !n.cached).length,
    reused: t.filter((n) => n.cached).length,
    waiting: t.filter((n) => n.status === 'waiting' || n.status === 'blocked').length,
    failed: t.filter((n) => n.status === 'error').length,
    total: t.length,
  };
}

const ms = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} ms`;

function nodeLine(t: NodeTrace): LogLine {
  if (t.status === 'done') {
    return t.cached
      ? { level: 'reused', node: t.id, text: `${t.id} reused: nothing it reads changed` }
      : { level: 'ok', node: t.id, text: `${t.id} ran in ${ms(t.ms)}${t.reason ? ` (${t.reason})` : ''}` };
  }
  if (t.status === 'error') return { level: 'error', node: t.id, text: `${t.id} failed: ${t.reason}` };
  return { level: 'wait', node: t.id, text: `${t.id} ${t.status}: ${t.reason}` };
}

/** The lines one finished run adds to the log: its revision, each node in execution order, a summary. */
export function runLines(x: Execution, revision: number, wall: number): LogLine[] {
  if (!x.ok) {
    return [
      { level: 'error', text: `Revision ${revision} refused by the validator` },
      ...x.errors.map((e) => ({ level: 'error' as const, text: e.message, ...(e.node ? { node: e.node } : {}) })),
    ];
  }
  const c = counts(x);
  return [
    { level: 'info', text: `Revision ${revision}: ${c.total} node(s) in order ${x.order.join(' → ')}` },
    ...x.order.map((id) => x.nodes.get(id)).filter((t): t is NodeTrace => Boolean(t)).map(nodeLine),
    {
      level: c.failed ? 'error' : c.waiting ? 'wait' : 'ok',
      text: `Run of revision ${revision}: ${c.ran} ran, ${c.reused} reused${c.waiting ? `, ${c.waiting} waiting` : ''}${c.failed ? `, ${c.failed} failed` : ''} in ${ms(wall)}`,
    },
  ];
}

/** The minimap's frame: the graph's bounds and the visible part of the canvas, in graph units. */
export function minimapBox(nodes: readonly { at: [number, number]; w: number; h: number }[], view: { x: number; y: number; w: number; h: number }) {
  const xs = [...nodes.flatMap((n) => [n.at[0], n.at[0] + n.w]), view.x, view.x + view.w];
  const ys = [...nodes.flatMap((n) => [n.at[1], n.at[1] + n.h]), view.y, view.y + view.h];
  const x0 = Math.min(...xs); const y0 = Math.min(...ys);
  return { x: x0, y: y0, w: Math.max(1, Math.max(...xs) - x0), h: Math.max(1, Math.max(...ys) - y0) };
}

// ---- Share & Restore: a pasted link, previewed before it is opened (docs/design/flow, ref-08) -----

/** The query of a FlowLink pasted whole (`…#/flow?g=…`) or as its query alone (`g=…`); null otherwise. */
export function linkQuery(text: string): string | null {
  const t = text.trim();
  const at = t.indexOf('#/flow?');
  if (at >= 0) return t.slice(at + 7);
  if (/^[?]?g=/.test(t)) return t.replace(/^\?/, '');
  return null;
}

export interface DocSummary { nodes: number; edges: number; ports: number; params: number; titles: string[] }

/** What a restored graph holds, counted from its document and the registry, before it is opened. */
export function docSummary(doc: GraphDoc, reg: Registry): DocSummary {
  const defs = doc.nodes.map((n) => defOf(reg, n));
  return {
    nodes: doc.nodes.length,
    edges: doc.edges.length,
    ports: defs.reduce((s, d) => s + (d ? d.inputs.length + d.outputs.length : 0), 0),
    params: defs.reduce((s, d) => s + (d?.params.length ?? 0), 0),
    titles: doc.nodes.map((n, i) => `${defs[i]?.title ?? n.type} (${n.id})`),
  };
}

// ---- the run timeline (docs/design/flow, ref-07): the runtime runs one node at a time, in order ----

export interface TimelineRow { id: string; status: NodeTrace['status']; cached: boolean; ms: number; start: number; reason: string }

/**
 * Each node of a run on one time axis. The runtime awaits one node after another in execution
 * order (runtime.ts), so a node starts when the nodes before it have taken their time; a reused
 * node takes none. Offsets are those sums, in ms from the run's first node.
 */
export function timeline(x: Execution): { rows: TimelineRow[]; total: number } {
  let at = 0;
  const rows: TimelineRow[] = [];
  for (const id of x.order) {
    const t = x.nodes.get(id);
    if (!t) continue;
    const ms = t.cached ? 0 : t.ms;
    rows.push({ id, status: t.status, cached: t.cached, ms, start: at, reason: t.reason });
    at += ms;
  }
  return { rows, total: at };
}

/**
 * The type system as the Types pane lists it (ref-06): each kind a port carries, what it holds,
 * the blocks whose outputs make it and the blocks whose inputs take it, in registry order.
 */
export interface KindRow { kind: PortType['kind']; title: string; holds: string; makes: string[]; takes: string[] }

export function typeSystem(reg: Registry, term = ''): KindRow[] {
  const q = term.trim().toLowerCase();
  // a block whose state decides its ports is listed with the ones it starts with
  const defs = [...reg.values()].filter((d) => !q || d.title.toLowerCase().includes(q) || d.type.includes(q)).map((d) => defOf(reg, d)!);
  return (Object.keys(KINDS) as PortType['kind'][]).map((kind) => ({
    kind, ...KINDS[kind],
    makes: defs.filter((d) => d.outputs.some((p) => p.type.kind === kind)).map((d) => d.type),
    takes: defs.filter((d) => d.inputs.some((p) => p.type.kind === kind)).map((d) => d.type),
  }));
}

/**
 * A block's type schema, one line each as the inspector prints it: its inputs and outputs with
 * their types, the resolved ones where the graph bound a variable, and its parameters.
 */
export function signature(d: AnyNodeDef, resolved: Record<string, PortType> = {}): string[] {
  const list = (ps: readonly { id: string; type: PortType }[], typed: (id: string, t: PortType) => PortType) =>
    `(${ps.map((p) => `${p.id}: ${show(typed(p.id, p.type))}`).join(', ')})`;
  return [
    d.type,
    `  inputs : ${list(d.inputs, (_, t) => t)}`,
    `  outputs: ${list(d.outputs, (id, t) => resolved[id] ?? t)}`,
    ...(d.params.length ? [`  params : ${d.params.map((p) => p.key).join(', ')}`] : []),
  ];
}
