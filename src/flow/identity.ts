// Content identity of a workflow (docs/rfc/0002-flowlink-v2.md §11): SHA-256 over the canonical
// texts of src/flow/canon.ts, so equal workflows have equal hashes whatever their listing, and a
// moved card changes the presentation hash and nothing else. A hash identifies; it is not a
// signature and says nothing about who wrote a link. The runtime's incremental cache keeps its
// own in-memory fingerprints (runtime.ts): these hashes are for people, links and tools.
import { sha256Hex } from '../core/data';
import { canonicalConfiguration, canonicalExecution, canonicalJson, canonicalPresentation, canonicalTopology } from './canon';
import type { GraphDoc, NodeInstance } from './graph';
import { defOf, type AnyNodeDef, type Registry } from './node';
import type { Execution } from './runtime';
import type { Value } from './types';

const hash = (v: unknown) => sha256Hex(canonicalJson(v));

/** Sixteen hex digits: what a link carries and a person compares. The full hash stays available. */
export const short = (h: string) => h.slice(0, 16);

export interface Identity {
  /** Node ids, types and edges. */
  topology: string;
  /** Every node's effective parameters and state. */
  configuration: string;
  /** Topology, configuration and the seed when a node reads it: what a run is determined by. */
  workflow: string;
  /** Card positions; never part of the other three. */
  presentation: string;
}

export function identity(doc: GraphDoc, reg: Registry): Identity {
  return {
    topology: hash(canonicalTopology(doc)),
    configuration: hash(canonicalConfiguration(doc, reg)),
    workflow: hash(canonicalExecution(doc, reg)),
    presentation: hash(canonicalPresentation(doc)),
  };
}

/** How a node's result depends on things outside its inputs. */
export type Determinism = 'pure' | 'seeded' | 'external-input';

/** What one node of a graph runs, read from its definition and the catalogue. Never typed in. */
export interface Capability {
  node: string;
  type: string;
  /** `derived`: an engine adapter runs a catalogue entry; `declared`: a node written for it. */
  level: 'declared' | 'derived';
  /** The catalogue entries this node runs as configured (the chosen kernel of a family node). */
  entries: string[];
  determinism: Determinism;
  /** Hash of the node's typed surface as configured: ports, parameter contracts, what it runs. */
  contract: string;
}

/**
 * A node's typed surface. A family node offers every live kernel of its engine; the options of
 * that choice are left out and the chosen entry is kept, so a kernel going live elsewhere in the
 * catalogue does not change the contract of a graph that does not use it.
 */
function surface(n: NodeInstance, d: AnyNodeDef) {
  const chosen = d.origin ? [String(n.params[d.origin.param] ?? '')] : d.entry ? [d.entry] : [];
  return {
    type: d.type, category: d.category, seeded: Boolean(d.seeded), stateful: Boolean(d.state),
    side: d.side ? { bytes: d.side.bytes } : null,
    entries: chosen,
    params: d.params.map((p) => ({
      key: p.key, kind: p.kind, value: p.value,
      ...(p.kind === 'range' ? { min: p.min, max: p.max, step: p.step } : {}),
      ...(p.kind === 'select' && p.key !== d.origin?.param ? { options: p.options.map((o) => o.value) } : {}),
    })),
    inputs: d.inputs.map((p) => ({ id: p.id, type: p.type, required: Boolean(p.required) })),
    outputs: d.outputs.map((p) => ({ id: p.id, type: p.type })),
  };
}

/** The capability identity of every node, by node id. */
export function capabilities(doc: GraphDoc, reg: Registry): Capability[] {
  return [...doc.nodes].sort((a, b) => (a.id < b.id ? -1 : 1)).map((n) => {
    const d = defOf(reg, n);
    if (!d) throw new Error(`flow: ${n.id}: no node type ${n.type}`);
    const s = surface(n, d);
    return {
      node: n.id, type: n.type, level: d.origin ? 'derived' : 'declared', entries: s.entries,
      determinism: d.side ? 'external-input' : d.seeded ? 'seeded' : 'pure',
      contract: hash(s),
    };
  });
}

/** One hash for the contracts of every node of the graph. */
export function contractHash(doc: GraphDoc, reg: Registry): string {
  return hash(capabilities(doc, reg).map((c) => [c.node, c.contract]));
}

/** The digests of the text attached to the graph's providers, by node id (absent: not attached). */
export type InputDigests = Readonly<Record<string, string>>;

/**
 * The identity of one run: the workflow, the digests of its attached inputs and the contracts of
 * its nodes. Two runs with one execution hash were asked the same question of the same contracts;
 * whether the same code answered is the build's revision, which no hash here covers.
 */
export function executionHash(doc: GraphDoc, reg: Registry, inputs: InputDigests = {}): string {
  const used = Object.fromEntries(Object.keys(inputs).filter((k) => doc.nodes.some((n) => n.id === k)).sort().map((k) => [k, inputs[k]]));
  return hash({ workflow: identity(doc, reg).workflow, inputs: used, contract: contractHash(doc, reg) });
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

/** The exact bits of each number, little-endian, as hex: equal text means bitwise equal doubles. */
function bits(xs: ArrayLike<number>): string {
  const view = new DataView(new ArrayBuffer(8));
  let out = '';
  for (let i = 0; i < xs.length; i++) {
    // every NaN is one NaN: its payload is not a result
    view.setFloat64(0, Number.isNaN(xs[i]) ? Number.NaN : xs[i], true);
    for (let b = 0; b < 8; b++) out += HEX[view.getUint8(b)];
  }
  return out;
}

function valueText(v: Value): unknown {
  switch (v.kind) {
    case 'series': return { kind: v.kind, unit: v.unit, index: { unit: v.index.unit, at: bits([v.index.start, v.index.step]) }, values: sha256Hex(bits(v.values)) };
    case 'points': return { kind: v.kind, x: v.x, y: v.y, xs: sha256Hex(bits(v.xs)), ys: sha256Hex(bits(v.ys)) };
    case 'table': return { kind: v.kind, keys: v.keys, units: v.units, rows: v.rows, columns: v.columns.map((c) => sha256Hex(bits(c))) };
    case 'scalar': return { kind: v.kind, unit: v.unit, value: bits([v.value]) };
    case 'record': return { kind: v.kind, rows: v.rows.map((r) => ({ label: r.label, unit: r.unit, value: bits([r.value]) })) };
  }
}

/**
 * One hash over every output of a finished run, compared bit for bit: values, units and axes,
 * not the labels a chart shows. null unless every node is done: a run that waits or failed has
 * no result to record.
 */
export function outputsHash(x: Execution): string | null {
  if (!x.ok || x.order.length === 0) return null;
  const nodes: Record<string, Record<string, unknown>> = Object.create(null);
  for (const id of x.order) {
    const t = x.nodes.get(id);
    if (!t || t.status !== 'done') return null;
    nodes[id] = Object.fromEntries(Object.keys(t.outputs).sort().map((p) => [p, valueText(t.outputs[p])]));
  }
  return hash(nodes);
}
