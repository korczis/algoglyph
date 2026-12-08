// FlowLink query transport. This module only serializes/deserializes graph data; parseGraph and
// check remain the authority for node, parameter, state, port, type and DAG validity.
import { canonicalConfiguration, canonicalJson, canonicalPresentation, canonicalTopology } from './canonical';
import { decodeGraph, LIMITS, parseGraph, type GraphDoc } from './graph';
import type { Registry } from './node';
import { layout } from './presets';

const PREFIX = 'ag2j.';
const MAX_TOKEN = PREFIX.length + Math.ceil((LIMITS.bytes * 4) / 3);

type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };
export type FlowLinkEncode = Result<{ query: string; bytes: number }>;
export type FlowLinkDecode = Result<GraphDoc>;

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const exactKeys = (x: Record<string, unknown>, keys: string[]) => Object.keys(x).sort().join('\0') === keys.sort().join('\0');

function encodePart(value: unknown): string {
  const bytes = new TextEncoder().encode(canonicalJson(value));
  if (bytes.length > LIMITS.bytes) throw new RangeError(`a FlowLink component is over ${LIMITS.bytes} bytes`);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodePart(token: string): Result<unknown> {
  if (!token.startsWith(PREFIX)) return { ok: false, errors: ['the FlowLink component has an unsupported version or codec'] };
  const payload = token.slice(PREFIX.length);
  if (!payload || payload.length > Math.ceil((LIMITS.bytes * 4) / 3) || !/^[A-Za-z0-9_-]+$/.test(payload)) {
    return { ok: false, errors: ['the FlowLink component is malformed or too large'] };
  }
  try {
    const binary = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    if (bytes.length > LIMITS.bytes) return { ok: false, errors: [`the FlowLink component is over ${LIMITS.bytes} bytes`] };
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const value: unknown = JSON.parse(text);
    if (!isRecord(value)) return { ok: false, errors: ['the FlowLink component must be an object'] };
    return { ok: true, value };
  } catch {
    return { ok: false, errors: ['the FlowLink component is not valid UTF-8 JSON'] };
  }
}

/** Encode a validated GraphDoc into separate topology, configuration, seed, and UI query fields. */
export function encodeFlowLink(doc: GraphDoc, reg: Registry): FlowLinkEncode {
  try {
    const source = canonicalJson(doc);
    const parsed = parseGraph(source, reg);
    if (!parsed.ok) return parsed;
    const graph = parsed.doc;
    const entries = [
      `g=${encodeURIComponent(encodePart(canonicalTopology(graph)))}`,
      `p=${encodeURIComponent(encodePart(canonicalConfiguration(graph)))}`,
      `seed=${graph.seed}`,
      `ui=${encodeURIComponent(encodePart(canonicalPresentation(graph)))}`,
    ];
    const query = entries.join('&');
    return { ok: true, value: { query, bytes: new TextEncoder().encode(query).length } };
  } catch (error) {
    return { ok: false, errors: [error instanceof Error ? error.message : 'the FlowLink could not be encoded'] };
  }
}

function bad(reason: string): FlowLinkDecode { return { ok: false, errors: [reason] }; }

/** Decode either a V1 graph token or the strict V2 split-component query. */
export function decodeFlowLink(query: string, reg: Registry): FlowLinkDecode {
  const params = new URLSearchParams(query);
  const graphTokens = params.getAll('g');
  if (graphTokens.length !== 1) return bad('the link must contain exactly one graph');
  const graphToken = graphTokens[0];
  if (!/^ag\d+[a-z]\./.test(graphToken)) {
    if ([...params.keys()].some((key) => key !== 'g')) return bad('a V1 graph link cannot contain FlowLink v2 fields');
    const legacy = decodeGraph(graphToken, reg);
    return legacy.ok ? { ok: true, value: legacy.doc } : legacy;
  }

  if ([...params.keys()].some((key) => !['g', 'p', 'seed', 'ui'].includes(key))) return bad('the FlowLink contains an unsupported query field');
  for (const key of ['p', 'seed', 'ui']) if (params.getAll(key).length > 1) return bad(`the FlowLink contains more than one ${key} field`);
  const pToken = params.get('p');
  const seedText = params.get('seed');
  const uiToken = params.get('ui');
  if (!pToken || seedText === null) return bad('the FlowLink is missing configuration or seed');
  if (!/^[1-9][0-9]*$/.test(seedText)) return bad('seed must be an integer from 1');
  const seed = Number(seedText);
  if (!Number.isSafeInteger(seed) || seed > 0x7fffffff) return bad('seed must be an integer from 1');
  if ([graphToken, pToken, ...(uiToken ? [uiToken] : [])].some((token) => token.length > MAX_TOKEN)) return bad('a FlowLink component is too large');

  const topologyResult = decodePart(graphToken);
  const configResult = decodePart(pToken);
  const uiResult = uiToken === null ? undefined : decodePart(uiToken);
  if (!topologyResult.ok) return topologyResult;
  if (!configResult.ok) return configResult;
  if (uiResult && !uiResult.ok) return uiResult;
  const topology = topologyResult.value;
  const config = configResult.value;
  const uiValue = uiResult?.ok ? uiResult.value : undefined;
  if (!isRecord(topology) || !isRecord(config) || (uiValue !== undefined && !isRecord(uiValue))) return bad('the FlowLink components must be JSON objects');
  const ui = uiValue as Record<string, unknown> | undefined;
  if (!exactKeys(topology, ['schema', 'nodes', 'edges']) || topology.schema !== 'algoglyph.flowlink-topology/v2') return bad('the FlowLink topology schema is unsupported');
  if (!exactKeys(config, ['schema', 'nodes']) || config.schema !== 'algoglyph.flowlink-config/v1') return bad('the FlowLink configuration schema is unsupported');
  if (!Array.isArray(topology.nodes) || !Array.isArray(topology.edges) || !Array.isArray(config.nodes)) return bad('the FlowLink nodes and edges must be lists');
  if (topology.nodes.length > LIMITS.nodes || topology.edges.length > LIMITS.edges) return bad('the FlowLink exceeds the graph node or edge limit');

  const topologyNodes: { id: string; type: string }[] = [];
  for (const node of topology.nodes) {
    if (!isRecord(node) || !exactKeys(node, ['id', 'type']) || typeof node.id !== 'string' || typeof node.type !== 'string') return bad('a topology node must contain only an id and type');
    topologyNodes.push({ id: node.id, type: node.type });
  }
  const ids = topologyNodes.map((n) => n.id);
  if (new Set(ids).size !== ids.length) return bad('the FlowLink contains duplicate node ids');

  const configById = new Map<string, Record<string, unknown>>();
  for (const node of config.nodes) {
    if (!isRecord(node) || typeof node.id !== 'string' || !isRecord(node.params)) return bad('a configuration node must contain an id and params object');
    if (!exactKeys(node, node.state === undefined ? ['id', 'params'] : ['id', 'params', 'state'])) return bad('a configuration node contains an unsupported field');
    if (configById.has(node.id)) return bad(`the FlowLink repeats configuration for node ${node.id}`);
    configById.set(node.id, node);
  }
  if (configById.size !== ids.length || ids.some((id) => !configById.has(id))) return bad('topology and configuration must name the same nodes');

  const nodes: Record<string, unknown>[] = [];
  for (const n of topologyNodes) {
    const cfg = configById.get(n.id) as Record<string, unknown>;
    const def = reg.get(n.type);
    if (!def) return bad(`${n.id}: no node type ${n.type}`);
    const params = cfg.params as Record<string, unknown>;
    if (def.params.length !== Object.keys(params).length || def.params.some((p) => !Object.hasOwn(params, p.key))) {
      return bad(`${n.id}: FlowLink configuration must include every current parameter`);
    }
    if (def.state && !Object.hasOwn(cfg, 'state')) return bad(`${n.id}: FlowLink configuration is missing owned state`);
    if (!def.state && Object.hasOwn(cfg, 'state')) return bad(`${n.id}: ${def.title} keeps no state`);
    nodes.push({ id: n.id, type: n.type, params, ...(Object.hasOwn(cfg, 'state') ? { state: cfg.state } : {}), at: [0, 0] });
  }

  let atById = new Map<string, [number, number]>();
  if (ui !== undefined) {
    if (!exactKeys(ui, ['schema', 'nodes']) || ui.schema !== 'algoglyph.flowlink-presentation/v1' || !Array.isArray(ui.nodes)) return bad('the FlowLink presentation schema is unsupported');
    if (ui.nodes.length !== ids.length) return bad('topology and presentation must name the same nodes');
    for (const entry of ui.nodes) {
      if (!isRecord(entry) || !exactKeys(entry, ['id', 'at']) || typeof entry.id !== 'string' || !Array.isArray(entry.at)) return bad('a presentation node has invalid coordinates');
      const coordinates = entry.at;
      if (coordinates.length !== 2 || !coordinates.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e5)) return bad('a presentation node has invalid coordinates');
      if (!ids.includes(entry.id) || atById.has(entry.id)) return bad('the FlowLink presentation contains an unknown or duplicate node id');
      atById.set(entry.id, [coordinates[0] as number, coordinates[1] as number]);
    }
  }
  const positioned = nodes.map((n) => ({ ...n, at: atById.get(n.id as string) ?? n.at }));
  const document = { schema: 'algoglyph.graph/v1', seed, nodes: positioned, edges: topology.edges };
  const parsed = parseGraph(canonicalJson(document), reg);
  return parsed.ok ? { ok: true, value: ui === undefined ? layout(parsed.doc, reg) : parsed.doc } : parsed;
}
