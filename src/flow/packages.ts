// Flow blocks from the algorithm folders (ADR 0021): every algorithms/<id>/algorithm.toml whose
// `flow.block` is true becomes one node of the library, its ports and parameters exactly the
// manifest's (inferred by `just algo sync` from the capability's contract, never typed here), its
// run one invocation of the capability. Nothing lists the blocks: adding a folder adds one.
import { parseToml, type TomlTable } from '../core/toml';
import { workerClient, type LabClient } from '../livebook/client';
import type { ParamDef, Params } from '../core/plate';
import type { NodeDef, PortDecl } from './node';
import type { PortType, RecordValue, SeriesValue, Value } from './types';

/** The manifests in the tree, by path, as text: read at build time, never fetched. */
const RAW = import.meta.glob<string>('../../algorithms/*/algorithm.toml', { query: '?raw', import: 'default', eager: true });

interface Port { id: string; from?: string; label: string; kind: PortType['kind']; unit?: string; index?: string; required?: boolean; fields?: string[] }
interface FlowParam { key: string; label: string; kind: 'range' | 'select' | 'toggle'; min?: number; max?: number; step?: number; value: number | string | boolean; options?: string[] }

/** The part of a manifest a block reads (catalogue/schema/algorithm.yaml). */
export interface Manifest {
  id: string;
  title: string;
  status: string;
  flow: { block: boolean; reason?: string; inputs?: Port[]; outputs?: Port[]; params?: FlowParam[] };
  capability?: { id: string; tool: string; params: { path: string; default?: unknown }[] };
}

/** Every manifest of the tree, parsed, sorted by id. */
export function manifests(raw: Record<string, string> = RAW): Manifest[] {
  return Object.values(raw).map((t) => parseToml(t) as TomlTable as unknown as Manifest)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Runs a capability with one request and answers its result, or throws its refusal. */
export type Invoke = (capability: string, request: Record<string, unknown>, signal: AbortSignal) => Promise<Record<string, unknown>>;

const portType = (p: Port): PortType => {
  switch (p.kind) {
    case 'series': return { kind: 'series', unit: p.unit ?? '1', index: p.index ?? '1' };
    case 'points': return { kind: 'points', x: p.unit ?? '1', y: p.index ?? '1' };
    case 'table': return { kind: 'table' };
    default: return { kind: 'record' };
  }
};

const decl = (p: Port): PortDecl => ({ id: p.id, label: p.label, type: portType(p), ...(p.required ? { required: true } : {}) });

const param = (p: FlowParam): ParamDef => {
  if (p.kind === 'range') return { kind: 'range', key: p.key, label: p.label, min: p.min ?? 0, max: p.max ?? 0, step: p.step ?? 1, value: Number(p.value) };
  if (p.kind === 'select') return { kind: 'select', key: p.key, label: p.label, options: (p.options ?? []).map((o) => ({ value: o, label: o })), value: String(p.value) };
  return { kind: 'toggle', key: p.key, label: p.label, value: Boolean(p.value) };
};

/**
 * The request a block sends: the reference request's top-level values, the parameters over
 * them, and each connected series over its field (an unconnected input keeps the reference value).
 */
export function request(m: Manifest, params: Params, inputs: Record<string, Value | undefined>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of m.capability?.params ?? []) if (!p.path.includes('.') && p.default !== undefined) out[p.path] = p.default;
  for (const p of m.flow.params ?? []) if (params[p.key] !== undefined) out[p.key] = params[p.key];
  for (const p of m.flow.inputs ?? []) {
    const v = inputs[p.id];
    if (v?.kind === 'series') out[p.from ?? p.id] = Array.from(v.values);
  }
  return out;
}

/** The block's outputs from a result: one readouts record, and one series per list of numbers. */
export function outputs(m: Manifest, result: Record<string, unknown>): Record<string, Value> {
  const out: Record<string, Value> = {};
  for (const p of m.flow.outputs ?? []) {
    if (p.kind === 'record') {
      const rows = (p.fields ?? []).filter((f) => typeof result[f] === 'number')
        .map((f) => ({ label: f.replaceAll('_', ' '), value: result[f] as number, unit: '1' }));
      out[p.id] = { kind: 'record', rows } satisfies RecordValue;
    } else if (p.kind === 'series' && Array.isArray(result[p.from ?? p.id])) {
      const values = Float64Array.from(result[p.from ?? p.id] as number[]);
      out[p.id] = { kind: 'series', values, unit: p.unit ?? '1', index: { unit: p.index ?? '1', start: 0, step: 1 }, label: `${m.title}: ${p.label}` } satisfies SeriesValue;
    }
  }
  return out;
}

/** The node of one manifest; null when its flow block says it is none. */
export function packageNode(m: Manifest, invoke: Invoke): NodeDef | null {
  if (!m.flow.block || !m.capability || m.status !== 'live') return null;
  const cap = m.capability;
  const inputs = (m.flow.inputs ?? []).map(decl);
  return {
    type: `algo-${m.id}`.slice(0, 32),
    title: m.title,
    category: inputs.length ? 'processor' : 'provider',
    entry: m.id,
    summary: `The capability ${cap.id} (MCP tool ${cap.tool}), as algorithms/${m.id}/algorithm.toml declares it: an unconnected input sends the reference request's value.`,
    params: (m.flow.params ?? []).map(param),
    inputs,
    outputs: (m.flow.outputs ?? []).map(decl),
    run: async ({ params, inputs: values, signal }) => outputs(m, await invoke(cap.id, request(m, params, values), signal)),
  };
}

/** The lab in a worker, started on the first run of a block: the page's own runtime. */
let lab: LabClient | null = null;
export const labInvoke: Invoke = async (id, input) => {
  if (typeof Worker === 'undefined') throw new Error(`${id} runs in the page's lab worker; this environment has none`);
  lab ??= workerClient();
  const env = await lab.ask({ op: 'invoke', id, input });
  if (!env.ok) throw new Error(env.error.message);
  return (env.result as { output: Record<string, unknown> }).output;
};

/** Every block the folders declare, in id order. */
export function packageNodes(ms: readonly Manifest[] = manifests(), invoke: Invoke = labInvoke): NodeDef[] {
  return ms.map((m) => packageNode(m, invoke)).filter((n): n is NodeDef => n !== null);
}
