// Running a flow cell (ADR 0043): the workflow its reference names, checked against the cell's
// digest, its bound parameters set and validated by the node's own declaration, then run by the
// flow's runtime (src/flow/runtime.ts), the one the studio runs. Loaded on first use: it brings
// the whole node library.
import { paramValue, type GraphDoc } from '../flow/graph';
import { trust } from '../flow/function';
import { executionHash, identity, outputsHash } from '../flow/identity';
import { decodeLink, encodeLink } from '../flow/link';
import { defOf } from '../flow/node';
import { REGISTRY } from '../flow/nodes';
import { preset, PRESETS } from '../flow/presets';
import { Runtime } from '../flow/runtime';
import { linkQuery } from '../flow/studio-model';
import type { Value } from '../flow/types';
import { flowRefs, type FlowRef } from './flow';
import type { Doc } from './format';

type Found = { ok: true; doc: GraphDoc } | { ok: false; reason: string; message: string };
const no = (reason: string, message: string) => ({ ok: false as const, reason, message });

export const digestOfFlow = (doc: GraphDoc): string => `sha256:${identity(doc, REGISTRY).workflow}`;

/** The studio's starting graphs as references, for the form that adds a flow cell. */
export const startingFlows = (): (FlowRef & { title: string; summary: string })[] => PRESETS
  .map((p) => ({ flow: p.id, digest: digestOfFlow(p.build(REGISTRY)), title: p.title, summary: p.summary }));

/** The workflow of a studio link, as the digest a cell pins and the link a document carries. */
export function linkedFlow(text: string): { ok: true; digest: string; link: string } | { ok: false; message: string } {
  const query = linkQuery(text.trim());
  if (query === null) return no('no_link', 'this is not a link of the flow studio (…#/flow?g=…)');
  const r = decodeLink(query, REGISTRY);
  return r.ok ? { ok: true, digest: digestOfFlow(r.doc), link: encodeLink(r.doc, REGISTRY).query } : no(r.code, r.errors.join('; '));
}

/** The workflow a reference names: the document's own copy first, then the starting graph. */
export function resolveFlow(ref: FlowRef, attached: Doc['flows']): Found {
  const link = attached && Object.hasOwn(attached, ref.digest) ? attached[ref.digest] : undefined;
  let doc: GraphDoc | undefined;
  if (link !== undefined) {
    const r = decodeLink(link, REGISTRY);
    if (!r.ok) return no('bad_flow', `the workflow '${ref.flow}' this document carries is refused: ${r.errors.join('; ')}`);
    doc = r.doc;
  } else doc = preset(ref.flow)?.build(REGISTRY);
  if (!doc) return no('unknown_flow', `this document carries no workflow '${ref.flow}' of that digest, and the studio has no starting graph of that name`);
  const digest = digestOfFlow(doc);
  if (digest !== ref.digest) {
    return no('flow_digest', `the cell is pinned to the workflow ${ref.digest.slice(7, 19)}; the '${ref.flow}' found here is ${digest.slice(7, 19)}`);
  }
  return { ok: true, doc };
}

/** Where the studio opens the workflow a cell names, or null when it cannot be found. */
export function studioHref(ref: FlowRef, attached: Doc['flows']): string | null {
  const r = resolveFlow(ref, attached);
  return r.ok ? `#/flow?${encodeLink(r.doc, REGISTRY).query}` : null;
}

/** The document with every workflow its cells name attached, and no other: what an export holds. */
export function withFlows(doc: Doc): Doc {
  const flows: Record<string, string> = {};
  for (const ref of flowRefs(doc)) {
    const r = resolveFlow(ref, doc.flows);
    if (r.ok) flows[ref.digest] = doc.flows?.[ref.digest] ?? encodeLink(r.doc, REGISTRY).query;
  }
  const { flows: _old, ...rest } = doc;
  return Object.keys(flows).length ? { ...rest, flows } : rest;
}

/** What a cell shows of one output: a readout's values by label; of a series, its extent. */
function shown(v: Value): unknown {
  if (v.kind === 'scalar') return v.value;
  if (v.kind === 'record') return Object.fromEntries(v.rows.map((r) => [r.label, r.value]));
  if (v.kind === 'points') return { points: v.xs.length };
  if (v.kind === 'table') return { rows: v.rows, columns: v.keys };
  let min = Infinity;
  let max = -Infinity;
  for (const x of v.values) { if (x < min) min = x; if (x > max) max = x; }
  return { values: v.values.length, unit: v.unit, ...(v.values.length ? { min, max } : {}) };
}

export interface FlowValue {
  flow: string;
  digest: string;
  /** The identity of this run: the workflow with its bound parameters, and its nodes' contracts. */
  execution: string;
  /** One hash over every output, bit for bit. */
  outputs: string;
  /** Node, then output port, then what it holds. */
  nodes: Record<string, Record<string, unknown>>;
}
export type FlowRun = { ok: true; value: FlowValue; input: Record<string, unknown> } | { ok: false; reason: string; message: string };

/** Run the workflow a reference names; null when it was cancelled. `bound` is `node.param` → value. */
export async function runFlow(ref: FlowRef, attached: Doc['flows'], bound: Record<string, unknown>, runtime: Runtime): Promise<FlowRun | null> {
  const found = resolveFlow(ref, attached);
  if (!found.ok) return found;
  const doc = structuredClone(found.doc);
  for (const [path, raw] of Object.entries(bound)) {
    const [id, key] = path.split('.');
    const node = doc.nodes.find((n) => n.id === id);
    const def = node && defOf(REGISTRY, node)?.params.find((p) => p.key === key);
    if (!node || !def) return no('unbound', `the workflow '${ref.flow}' has no parameter ${path}`);
    const v = paramValue(def, raw);
    if ('error' in v) return no('bad_parameter', `${id}: ${v.error}`);
    node.params[key] = v.value;
  }
  const x = await runtime.run(doc);
  if (!x) return null;
  const bad = x.order.map((id) => x.nodes.get(id)!).find((t) => t.status !== 'done');
  if (!x.ok || bad) return no('flow_failed', bad ? `${bad.id}: ${bad.reason}` : x.errors.map((e) => e.message).join('; '));
  return {
    ok: true, input: bound,
    value: {
      flow: ref.flow, digest: ref.digest, execution: `sha256:${executionHash(doc, REGISTRY)}`, outputs: `sha256:${outputsHash(x)}`,
      nodes: Object.fromEntries(x.order.map((id) => [id, x.nodes.get(id)!.outputs] as const)
        .filter(([, o]) => Object.keys(o).length)
        .map(([id, o]) => [id, Object.fromEntries(Object.entries(o).map(([p, v]) => [p, shown(v)]))])),
    },
  };
}

/** The flow's runtime, with the function blocks' code the reader allowed in the studio (ADR 0045). */
export function flowRuntime(allowed: string[] = []): Runtime {
  trust(...allowed);
  return new Runtime(REGISTRY);
}
