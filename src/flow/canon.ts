// The canonical form of a workflow (docs/rfc/0002-flowlink-v2.md §4). A graph document mixes
// four things a link and an identity must tell apart: what is connected to what (topology), what
// each node is told to compute (configuration: parameters and node-owned state), the seed, and
// where the editor draws the cards (presentation). This module separates them and writes each as
// one text that does not depend on how the document happened to be listed: keys, nodes and edges
// in a fixed order, numbers on their control's grid, never a non-finite number or an undefined.
// Node ids are part of the identity: two graphs that differ only in their ids are two graphs
// (no isomorphism is claimed). Everything here is pure and runs without a DOM; reconstruction
// ends in parseGraph(), so a canonical workflow is validated by the one validator and no other.
import type { Params, ParamValue } from '../core/plate';
import { paramValue, parseGraph, SCHEMA, type GraphDoc } from './graph';
import { defOf, type Registry } from './node';
import { layout } from './presets';

/** What is connected to what: node ids with their types, edges between ports. */
export interface Topology {
  nodes: { id: string; type: string }[];
  edges: { from: [node: string, port: string]; to: [node: string, port: string] }[];
}

/** What one node is told to compute: its parameters and, where it keeps one, its own state. */
export interface NodeConfig { params: Params; state?: unknown }

/** The execution configuration of every node, by node id. */
export interface Configuration { nodes: Record<string, NodeConfig> }

/** Where the editor draws each card. Never part of what is computed. */
export interface Presentation { at: Record<string, [x: number, y: number]> }

export interface Workflow {
  topology: Topology;
  configuration: Configuration;
  seed: number;
  presentation: Presentation;
}

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/**
 * One text for one value: object keys sorted by code unit, -0 written as 0, no whitespace. A
 * non-finite number, an undefined, a string that is not well-formed Unicode (its UTF-8 bytes
 * would not be its own) or anything that is not plain data throws: canonical text never repairs.
 * Strings are compared and written code unit by code unit; no Unicode normalisation is applied,
 * because a column key must stay the header it names.
 */
export function canonicalJson(v: unknown): string {
  if (v === null) return 'null';
  switch (typeof v) {
    case 'boolean': return v ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(v)) throw new Error(`canonical: ${String(v)} is not a finite number`);
      return v === 0 ? '0' : JSON.stringify(v);
    case 'string':
      if (LONE_SURROGATE.test(v)) throw new Error('canonical: a string is not well-formed Unicode');
      return JSON.stringify(v);
    case 'object': {
      if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new Error('canonical: only plain data has a canonical text');
      const o = v as Record<string, unknown>;
      return `{${Object.keys(o).sort().map((k) => `${canonicalJson(k)}:${canonicalJson(o[k])}`).join(',')}}`;
    }
    default: throw new Error(`canonical: a ${typeof v} has no canonical text`);
  }
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Nodes by id, edges by source then target: the same graph in any listing is the same topology. */
export function canonicalTopology(doc: GraphDoc): Topology {
  return {
    nodes: doc.nodes.map((n) => ({ id: n.id, type: n.type })).sort((a, b) => cmp(a.id, b.id)),
    edges: doc.edges
      .map((e) => ({ from: [e.from.node, e.from.port] as [string, string], to: [e.to.node, e.to.port] as [string, string] }))
      .sort((a, b) => cmp(a.from[0], b.from[0]) || cmp(a.from[1], b.from[1]) || cmp(a.to[0], b.to[0]) || cmp(a.to[1], b.to[1])),
  };
}

/**
 * The effective configuration: every parameter each node's contract declares, at the value the
 * document gives it or else its default, on the control's grid (the same validation an import
 * passes: graph.ts paramValue). A value the contract refuses throws; it is never replaced.
 */
export function canonicalConfiguration(doc: GraphDoc, reg: Registry): Configuration {
  const nodes: Record<string, NodeConfig> = Object.create(null);
  for (const n of [...doc.nodes].sort((a, b) => cmp(a.id, b.id))) {
    const d = defOf(reg, n);
    if (!d) throw new Error(`canonical: ${n.id}: no node type ${n.type}`);
    const params: Params = {};
    for (const p of [...d.params].sort((a, b) => cmp(a.key, b.key))) {
      const v = paramValue(p, p.key in n.params ? n.params[p.key] : p.value);
      if ('error' in v) throw new Error(`canonical: ${n.id}: ${v.error}`);
      params[p.key] = (v.value === 0 ? 0 : v.value) as ParamValue;
    }
    for (const k of Object.keys(n.params)) {
      if (!d.params.some((p) => p.key === k)) throw new Error(`canonical: ${n.id}: ${d.title} has no parameter ${k}`);
    }
    const state = d.state ? (n.state === undefined ? d.state.initial(params) : n.state) : undefined;
    nodes[n.id] = { params, ...(d.state ? { state: JSON.parse(canonicalJson(state)) } : {}) };
  }
  return { nodes };
}

/** Card positions as whole pixels, by node id. */
export function canonicalPresentation(doc: GraphDoc): Presentation {
  const at: Record<string, [number, number]> = Object.create(null);
  for (const n of [...doc.nodes].sort((a, b) => cmp(a.id, b.id))) at[n.id] = [Math.round(n.at[0]) || 0, Math.round(n.at[1]) || 0];
  return { at };
}

/** True when some node of the graph reads the seed: only then does the seed change a result. */
export function seedMatters(doc: GraphDoc, reg: Registry): boolean {
  return doc.nodes.some((n) => Boolean(reg.get(n.type)?.seeded));
}

/**
 * What a run is determined by, and nothing else: topology, effective configuration and the seed
 * when a node reads it (null otherwise). Moving a card changes none of it.
 */
export function canonicalExecution(doc: GraphDoc, reg: Registry): { topology: Topology; configuration: Configuration; seed: number | null } {
  return { topology: canonicalTopology(doc), configuration: canonicalConfiguration(doc, reg), seed: seedMatters(doc, reg) ? doc.seed : null };
}

/** The four concerns of a valid document, each canonical. */
export function canonicalizeWorkflow(doc: GraphDoc, reg: Registry): Workflow {
  return {
    topology: canonicalTopology(doc),
    configuration: canonicalConfiguration(doc, reg),
    seed: doc.seed,
    presentation: canonicalPresentation(doc),
  };
}

/** One explicit override of a parameter, as text (a link's `set.<node>.<key>=<value>`) or a value. */
export interface Override { node: string; key: string; value: unknown }

export interface WorkflowParts {
  topology: Topology;
  configuration: Configuration;
  seed: number;
  /** Absent: the cards are laid out by presets.ts layout(), the same for any listing. */
  presentation?: Presentation;
  /** Applied over the configuration, each validated by the node's contract. */
  overrides?: Override[];
}

export type Reconstructed =
  | { ok: true; doc: GraphDoc; /** Parameters the configuration left to the contract's defaults. */ defaulted: string[] }
  | { ok: false; errors: string[] };

const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

/** An override written as text takes the kind its parameter declares; anything else stays as given. */
function overrideValue(kind: 'range' | 'select' | 'toggle', v: unknown): unknown {
  if (typeof v !== 'string') return v;
  if (kind === 'range') return DECIMAL.test(v) ? Number(v) : v;
  if (kind === 'toggle') return v === 'true' ? true : v === 'false' ? false : v;
  return v;
}

/**
 * A graph document from its separated parts. Precedence, lowest first: the contract's defaults,
 * the configuration, the explicit overrides. Everything is refused rather than repaired: a
 * configuration or an override that names a node or a parameter that does not exist, a
 * presentation that does not place exactly the graph's nodes, a stateful node without its state.
 * A parameter the configuration does not name takes its default and is reported in `defaulted`.
 * The result has passed parseGraph(), and so check(): no second validator decides anything.
 */
export function reconstructWorkflow(w: WorkflowParts, reg: Registry): Reconstructed {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const n of w.topology.nodes) {
    if (ids.has(n.id)) errors.push(`two nodes are called ${n.id}`);
    ids.add(n.id);
  }
  const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
  for (const k of Object.keys(w.configuration.nodes)) if (!ids.has(k)) errors.push(`the configuration names ${k}, which is not a node of the graph`);
  if (w.presentation) {
    for (const k of Object.keys(w.presentation.at)) if (!ids.has(k)) errors.push(`the presentation places ${k}, which is not a node of the graph`);
    for (const id of ids) if (!own(w.presentation.at, id)) errors.push(`the presentation does not place ${id}`);
  }
  const stateOf = (id: string) => (own(w.configuration.nodes, id) ? w.configuration.nodes[id].state : undefined);
  const over = new Map<string, Map<string, unknown>>();
  for (const o of w.overrides ?? []) {
    const n = w.topology.nodes.find((x) => x.id === o.node);
    const p = n && defOf(reg, { type: n.type, state: stateOf(n.id) })?.params.find((x) => x.key === o.key);
    if (!n) { errors.push(`an override names ${o.node}, which is not a node of the graph`); continue; }
    if (!p) { errors.push(`an override names ${o.node}.${o.key}, which is not a parameter of that node`); continue; }
    const m = over.get(o.node) ?? new Map<string, unknown>();
    if (m.has(o.key)) errors.push(`${o.node}.${o.key} is overridden twice`);
    const v = overrideValue(p.kind, o.value);
    // a value between two steps of its control is refused: the reader asked for it, and a
    // snapped one would run something they did not write (a range it is outside of is
    // refused by the validator below, with the range)
    const on = typeof v === 'number' ? paramValue(p, v) : undefined;
    if (on && 'value' in on && on.value !== v) errors.push(`set.${o.node}.${o.key}=${String(o.value)} is not a value of that control; the nearest is ${String(on.value)}`);
    m.set(o.key, v);
    over.set(o.node, m);
  }
  if (errors.length) return { ok: false, errors };
  const defaulted: string[] = [];
  const nodes = w.topology.nodes.map((n) => {
    const d = defOf(reg, { type: n.type, state: stateOf(n.id) });
    const c = own(w.configuration.nodes, n.id) ? w.configuration.nodes[n.id] : { params: {} };
    const params: Record<string, unknown> = { ...c.params };
    for (const [k, v] of over.get(n.id) ?? []) params[k] = v;
    if (d) {
      for (const p of d.params) if (!own(params, p.key)) defaulted.push(`${n.id}.${p.key}`);
      if (d.state && c.state === undefined) errors.push(`${n.id}: ${d.title} keeps state and the configuration carries none`);
    }
    const at = w.presentation ? w.presentation.at[n.id] : [0, 0];
    return { id: n.id, type: n.type, params, ...(c.state !== undefined ? { state: c.state } : {}), at };
  });
  if (errors.length) return { ok: false, errors };
  const edges = w.topology.edges.map((e) => ({ from: { node: e.from[0], port: e.from[1] }, to: { node: e.to[0], port: e.to[1] } }));
  let text: string;
  try {
    text = JSON.stringify({ schema: SCHEMA, seed: w.seed, nodes, edges });
  } catch {
    return { ok: false, errors: ['the workflow is not plain data'] };
  }
  const r = parseGraph(text, reg);
  if (!r.ok) return r;
  return { ok: true, doc: w.presentation ? r.doc : layout(r.doc, reg), defaulted };
}
