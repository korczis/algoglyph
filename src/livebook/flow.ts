// A cell of kind `flow` (ADR 0043): a workflow of the flow studio, named by an id and pinned by the
// SHA-256 of what it computes (identity().workflow, src/flow/identity.ts). Its source is
//
//   { "flow": "sorting", "digest": "sha256:…" }
//
// and `bind` sets a parameter of one of its nodes (`keys.n`) from another cell's value. A document
// may carry workflows as FlowLinks under their digests; a cell's digest is looked up there first,
// then its id among the studio's starting graphs. This file reads and writes the reference and
// imports nothing of the flow; running it is flow-run.ts, loaded when a flow cell first needs it.
import { cells, type Cell, type Doc } from './format';

export interface FlowRef { flow: string; digest: string }

export const FLOW_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** What a flow cell binds: one parameter of one node. */
export const FLOW_BIND = /^[a-z0-9]+(-[a-z0-9]+)*\.[A-Za-z][A-Za-z0-9_]*$/;

/** A flow cell's reference, or why its source is none. */
export function flowRef(source: string): FlowRef | string {
  let v: unknown;
  try {
    v = JSON.parse(source);
  } catch (e) {
    return `its reference is not JSON: ${(e as Error).message}`;
  }
  const { flow, digest } = (v ?? {}) as Record<string, unknown>;
  if (typeof flow !== 'string' || !FLOW_ID.test(flow)) return 'names no workflow: `flow` is a lowercase id';
  if (typeof digest !== 'string' || !DIGEST.test(digest)) return `names no digest of the workflow '${flow}': \`digest\` is sha256: and 64 hex digits`;
  return { flow, digest };
}

/** The references a document's flow cells hold, unreadable ones left out. */
export const flowRefs = (doc: Doc): FlowRef[] => cells(doc).filter((x) => x.cell.kind === 'flow')
  .map((x) => flowRef(x.cell.source)).filter((r): r is FlowRef => typeof r !== 'string');

/** A document with a flow cell added at its end, and the workflow attached when a link is given. */
export function addFlow(doc: Doc, ref: FlowRef, link?: string): { doc: Doc; id: string } {
  const next = structuredClone(doc);
  const taken = new Set(cells(doc).map((x) => x.cell.id));
  const base = ref.flow.replace(/-/g, '_').replace(/^(?=\d)/, 'flow_');
  let id = base;
  for (let k = 2; taken.has(id); k++) id = `${base}_${k}`;
  const cell: Cell = { type: 'cell', id, kind: 'flow', lang: 'json', source: JSON.stringify(ref, null, 2) };
  // a branch's cells are seen by nothing outside it: the cell goes to the last ordinary section
  const last = [...next.sections].reverse().find((s) => s.branch === undefined);
  if (last) last.blocks.push(cell);
  else next.sections.push({ id: 'workflow', title: 'Workflow', blocks: [cell] });
  if (link) next.flows = { ...next.flows, [ref.digest]: link };
  return { doc: next, id };
}
