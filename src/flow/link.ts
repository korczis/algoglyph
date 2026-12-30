// FlowLink: a workflow as a URL (docs/rfc/0002-flowlink-v2.md). Version 1 is the whole graph
// document in one token (graph.ts encodeGraph) and stays readable for good. Version 2 is a
// transport over the same document, not a second model: the query carries the canonical parts of
// src/flow/canon.ts separately,
//
//   g=ag2.<codec>.<topology>   algoglyph.flowlink-core/v2    node ids, types and edges
//   p=<codec>.<configuration>  algoglyph.flowlink-params/v1  parameters and node-owned state
//   seed=<integer>             the graph's seed
//   ui=<codec>.<presentation>  algoglyph.flowlink-ui/v1      card positions; optional
//   set.<node>.<key>=<value>   explicit overrides, applied over p; optional
//   h=<16 hex>                 a check over what g and p carry: a damaged link is refused
//   ref=<workflow>.<contract>.<outputs>.<build>   a reproducible run link's reference (repro.ts)
//   in.<node>=<16 hex>         the digest of the data that run had attached; never the data
//
// and decoding rebuilds a graph document that passes parseGraph() and check() like an import.
// A link is untrusted input: every part is bounded before it is decoded, decoded strictly, and
// refused with a reason and a code; nothing in it names code to run, and a refused link never
// becomes some other workflow. Pure, without a DOM.
import { deflateSync, inflateSync } from 'fflate';
import { sha256Hex } from '../core/data';
import {
  canonicalConfiguration, canonicalizeWorkflow, canonicalJson, reconstructWorkflow,
  type Configuration, type NodeConfig, type Override, type Presentation, type Topology,
} from './canon';
import { b64url, decodeGraph, depth, LIMITS, paramValue, type GraphDoc } from './graph';
import { short, type InputDigests } from './identity';
import type { RunReference } from './repro';
import { defOf, type Registry } from './node';

export const LINK_VERSION = 2;
export const CORE_SCHEMA = 'algoglyph.flowlink-core/v2';
export const PARAMS_SCHEMA = 'algoglyph.flowlink-params/v1';
export const UI_SCHEMA = 'algoglyph.flowlink-ui/v1';

/** Why a link is refused, for a caller that branches on it (the command line, a test). */
export type LinkErrorCode =
  | 'no-graph' | 'syntax' | 'version' | 'codec' | 'size' | 'encoding' | 'json' | 'depth' | 'shape'
  | 'seed' | 'defaults' | 'digest' | 'graph';

/** How a part's canonical JSON becomes the bytes a token carries. `j` is the JSON itself. */
interface Codec {
  encode(json: Uint8Array): Uint8Array;
  /** The JSON bytes, never more than `cap` of them; or the reason the payload is refused. */
  decode(payload: Uint8Array, cap: number): Uint8Array | string;
}

/**
 * What codec `d` primes DEFLATE with: the words of the wire itself (schema ids and the keys of the
 * three parts), so a short part does not pay for spelling them. Part of the codec: changing a
 * byte of it is a new codec letter, never an edit. It names no node type, port or parameter.
 */
export const CODEC_DICTIONARY = new TextEncoder().encode(
  '":true,"":false,"":null,"state":{"},"state":"base":"{"schema":"algoglyph.flowlink-ui/v1","at":{"":['
  + '{"schema":"algoglyph.flowlink-params/v1","nodes":{"":{"params":{""}},"'
  + '{"schema":"algoglyph.flowlink-core/v2","edges":[{"from":["","],"to":[""]},{"from":["'
  + '"nodes":[{"id":"","type":""},{"id":"');

const CODECS: Record<string, Codec> = {
  j: { encode: (b) => b, decode: (b, cap) => (b.length > cap ? `the part is over ${cap} bytes` : b) },
  // raw DEFLATE by the pinned fflate (package.json), level 9, primed with CODEC_DICTIONARY. Inflation
  // writes into a buffer of cap + 1 bytes that is never grown: a part that would inflate past the
  // cap is refused, and no byte past it is ever stored
  d: {
    encode: (b) => deflateSync(b, { level: 9, dictionary: CODEC_DICTIONARY }),
    decode: (b, cap) => {
      let out: Uint8Array;
      try {
        out = inflateSync(b, { out: new Uint8Array(cap + 1), dictionary: CODEC_DICTIONARY });
      } catch {
        return 'the part is not a DEFLATE stream';
      }
      return out.length > cap ? `the part inflates past ${cap} bytes` : out;
    },
  },
};
/** Codecs in the order a tie is broken: the first of the shortest tokens is written. */
const CODEC_ORDER = ['j', 'd'];

/** One part of a link as written: its codec, its token and the size of the JSON it carries. */
export interface PartInfo { codec: string; chars: number; bytes: number }

export interface LinkOptions {
  /** The codecs the encoder may choose from (default: every codec; the shortest token wins). */
  codecs?: readonly string[];
  /** Carry the card positions (`ui`). Default true; without them a reader's cards are laid out. */
  presentation?: boolean;
  /**
   * `explicit` (default) writes every parameter, so a default that changes later cannot change
   * what the link computes. `pinned` leaves out parameters equal to their default and names the
   * digest of the defaults it relied on; a build with other defaults refuses the link.
   */
  defaults?: 'explicit' | 'pinned';
  /**
   * Makes the link a reproducible run link: the reference of a finished run (repro.ts
   * referenceOf) and the digests of the data it had attached. The digests identify the data to
   * someone who has it; they carry none of it, and the caller says so where the link is copied.
   */
  run?: { reference: RunReference; inputs?: InputDigests };
}

export interface EncodedLink {
  /** The query of `#/flow?…`. */
  query: string;
  parts: { g: PartInfo; p?: PartInfo; ui?: PartInfo };
}

export type LinkResult =
  | {
    ok: true; version: 1 | 2; doc: GraphDoc;
    /** `node.key` of each parameter the link left to this build's default without pinning it. */
    defaulted: string[];
    /** Query keys this build does not read, each once; the editor names them to the reader. */
    ignored: string[];
    /** Whether the link carried a check over its parts (it then matched: a mismatch is refused). */
    checked: boolean;
    /** A run link's reference and the digests of the inputs its run had, as the link states them. */
    reference?: RunReference;
    inputs: Record<string, string>;
  }
  | { ok: false; code: LinkErrorCode; errors: string[] };

const utf8 = new TextEncoder();

/**
 * What the site shares as a link: the whole URL, in characters. Past it Copy link refuses and
 * points to Export JSON, because chat tools, mail and proxies cut long URLs and a cut link is a
 * refused link. The browser gate opens a link just under it (scripts/lib/audit-flowlink.mjs).
 */
export const URL_BUDGET = 8192;

/** A part's canonical JSON as `<codec>.<payload>`, the shortest of the codecs allowed. */
export function encodePart(json: string, codecs: readonly string[] = CODEC_ORDER): string {
  return token(json, codecs).text;
}

function token(json: string, codecs: readonly string[] = CODEC_ORDER): { text: string; json: string; info: PartInfo } {
  const bytes = utf8.encode(json);
  let best = '';
  for (const id of CODEC_ORDER.filter((c) => codecs.includes(c))) {
    const t = `${id}.${b64url(CODECS[id].encode(bytes))}`;
    if (!best || t.length < best.length) best = t;
  }
  return { text: best, json, info: { codec: best[0], chars: best.length, bytes: bytes.length } };
}

/**
 * The digest a `pinned` link names: the defaults of every parameter of the given node types.
 * Sixteen hex digits of SHA-256 over their canonical text; it identifies, it is not a signature.
 */
export function defaultsDigest(types: readonly string[], reg: Registry): string {
  const by: Record<string, Record<string, unknown>> = Object.create(null);
  for (const t of [...new Set(types)].sort()) {
    const d = reg.get(t);
    if (!d) throw new Error(`flow: no node type ${t}`);
    by[t] = Object.fromEntries(d.params.map((p) => [p.key, p.value]));
  }
  return sha256Hex(canonicalJson(by)).slice(0, 16);
}

/** The configuration as a link writes it: nodes with nothing to say are left out. */
function wireConfiguration(doc: GraphDoc, reg: Registry, pinned: boolean): { nodes: Record<string, Partial<NodeConfig>>; base?: string } {
  const full = canonicalConfiguration(doc, reg);
  const nodes: Record<string, Partial<NodeConfig>> = Object.create(null);
  for (const n of doc.nodes) {
    const c = full.nodes[n.id];
    const d = defOf(reg, n)!;
    // the digest of a pinned link names the defaults of types; a block whose state decides its
    // parameters has none by type, so each of its values is written
    const keep = d.surface ? d.params : d.params.filter((p) => {
      const v = paramValue(p, p.value);
      return !pinned || 'error' in v || c.params[p.key] !== v.value;
    });
    const params = Object.fromEntries(keep.map((p) => [p.key, c.params[p.key]]));
    if (keep.length || c.state !== undefined) nodes[n.id] = { ...(keep.length ? { params } : {}), ...(c.state !== undefined ? { state: c.state } : {}) };
  }
  return { nodes, ...(pinned ? { base: defaultsDigest(doc.nodes.map((n) => n.type), reg) } : {}) };
}

/** A valid document as a version 2 link. The same document always gives the same query. */
export function encodeLink(doc: GraphDoc, reg: Registry, opt: LinkOptions = {}): EncodedLink {
  const w = canonicalizeWorkflow(doc, reg);
  const g = token(canonicalJson({ schema: CORE_SCHEMA, nodes: w.topology.nodes, edges: w.topology.edges }), opt.codecs);
  const conf = wireConfiguration(doc, reg, opt.defaults === 'pinned');
  const p = Object.keys(conf.nodes).length || conf.base ? token(canonicalJson({ schema: PARAMS_SCHEMA, ...conf }), opt.codecs) : undefined;
  const ui = opt.presentation === false ? undefined : token(canonicalJson({ schema: UI_SCHEMA, at: w.presentation.at }), opt.codecs);
  const check = short(sha256Hex(`${g.json}\n${p ? p.json : ''}`));
  const r = opt.run?.reference;
  const ins = opt.run?.inputs ?? {};
  const query = [
    `g=ag${LINK_VERSION}.${g.text}`, p && `p=${p.text}`, `seed=${w.seed}`, ui && `ui=${ui.text}`, `h=${check}`,
    r && `ref=${r.workflow}.${r.contract}.${r.outputs}.${/^[0-9a-f]{7,40}$/.test(r.build) ? r.build.slice(0, 12) : 'unknown'}`,
    ...Object.keys(ins).filter((k) => doc.nodes.some((n) => n.id === k)).sort().map((k) => `in.${k}=${short(ins[k])}`),
  ].filter(Boolean).join('&');
  return { query, parts: { g: { ...g.info, chars: g.info.chars + 4 }, ...(p ? { p: p.info } : {}), ...(ui ? { ui: ui.info } : {}) } };
}

type Fail = { ok: false; code: LinkErrorCode; errors: string[] };
const fail = (code: LinkErrorCode, ...errors: string[]): Fail => ({ ok: false, code, errors });

const MAX_CHARS = Math.ceil((LIMITS.bytes * 4) / 3);
/**
 * The longest query decodeLink() looks at: the three parts at their cap with their keys and
 * codec letters, and room for the seed and explicit overrides. A longer one is refused before
 * it is parsed, so the cost of a refusal does not grow with what a link was padded with.
 */
export const QUERY_LIMIT = 3 * (MAX_CHARS + 16) + 4096;
const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const onlyKeys = (o: Record<string, unknown>, allowed: string[]) => Object.keys(o).every((k) => allowed.includes(k));

/** One `<codec>.<payload>` part back to its JSON value: bounded, strict, never evaluated. */
function part(name: string, text: string): { value: Record<string, unknown> } | Fail {
  const m = /^([a-z])\.([A-Za-z0-9_-]*)$/.exec(text);
  if (!m) return fail('syntax', `${name}: the part is not <codec>.<base64url>`);
  const codec = CODECS[m[1]];
  if (!codec) return fail('codec', `${name}: this build does not read codec ${m[1]} (it reads ${CODEC_ORDER.join(', ')})`);
  if (m[2].length > MAX_CHARS) return fail('size', `${name}: the part is over ${MAX_CHARS} characters`);
  if (m[2].length % 4 === 1) return fail('encoding', `${name}: the part is not base64url`);
  let payload: Uint8Array;
  try {
    payload = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  } catch {
    return fail('encoding', `${name}: the part is not base64url`);
  }
  // trailing bits a decoder would drop are refused: the same bytes have one spelling
  if (b64url(payload) !== m[2]) return fail('encoding', `${name}: the part is not the canonical base64url of its bytes`);
  const json = codec.decode(payload, LIMITS.bytes);
  if (typeof json === 'string') return fail('size', `${name}: ${json}`);
  let textJson: string;
  try {
    // a byte order mark is kept, so that JSON.parse refuses it: one text, one token
    textJson = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(json);
  } catch {
    return fail('encoding', `${name}: the part is not UTF-8`);
  }
  let value: unknown;
  try { value = JSON.parse(textJson); } catch { return fail('json', `${name}: the part is not JSON`); }
  if (depth(value) > LIMITS.depth) return fail('depth', `${name}: the part nests deeper than ${LIMITS.depth}`);
  if (!isObj(value)) return fail('shape', `${name}: the part is not an object`);
  return { value };
}

function topologyOf(v: Record<string, unknown>): Topology | Fail {
  if (v.schema !== CORE_SCHEMA) return fail('version', `g: schema ${String(v.schema)} is not ${CORE_SCHEMA}`);
  if (!onlyKeys(v, ['schema', 'nodes', 'edges']) || !Array.isArray(v.nodes) || !Array.isArray(v.edges)) {
    return fail('shape', 'g: a topology is a schema, a list of nodes and a list of edges');
  }
  if (v.nodes.length > LIMITS.nodes) return fail('size', `g: more than ${LIMITS.nodes} nodes`);
  if (v.edges.length > LIMITS.edges) return fail('size', `g: more than ${LIMITS.edges} edges`);
  const nodes: Topology['nodes'] = [];
  for (const [i, n] of v.nodes.entries()) {
    if (!isObj(n) || !onlyKeys(n, ['id', 'type']) || typeof n.id !== 'string' || typeof n.type !== 'string') {
      return fail('shape', `g: node ${i + 1} is not an id and a type`);
    }
    nodes.push({ id: n.id, type: n.type });
  }
  const ref = (r: unknown): r is [string, string] => Array.isArray(r) && r.length === 2 && r.every((x) => typeof x === 'string');
  const edges: Topology['edges'] = [];
  for (const [i, e] of v.edges.entries()) {
    if (!isObj(e) || !onlyKeys(e, ['from', 'to']) || !ref(e.from) || !ref(e.to)) {
      return fail('shape', `g: edge ${i + 1} is not from [node, port] to [node, port]`);
    }
    edges.push({ from: [e.from[0], e.from[1]], to: [e.to[0], e.to[1]] });
  }
  return { nodes, edges };
}

function configurationOf(v: Record<string, unknown>): { configuration: Configuration; base?: string } | Fail {
  if (v.schema !== PARAMS_SCHEMA) return fail('version', `p: schema ${String(v.schema)} is not ${PARAMS_SCHEMA}`);
  if (!onlyKeys(v, ['schema', 'nodes', 'base']) || !isObj(v.nodes)) return fail('shape', 'p: a configuration is a schema and its nodes');
  if (v.base !== undefined && (typeof v.base !== 'string' || !/^[0-9a-f]{16}$/.test(v.base))) return fail('shape', 'p: base is sixteen hex digits');
  const nodes: Configuration['nodes'] = Object.create(null);
  for (const id of Object.keys(v.nodes)) {
    const c = v.nodes[id];
    if (!isObj(c) || !onlyKeys(c, ['params', 'state']) || (c.params !== undefined && !isObj(c.params))) {
      return fail('shape', `p: ${id} is not params and state`);
    }
    nodes[id] = { params: { ...(c.params as NodeConfig['params'] | undefined) }, ...(c.state !== undefined ? { state: c.state } : {}) };
  }
  return { configuration: { nodes }, ...(v.base !== undefined ? { base: v.base as string } : {}) };
}

function presentationOf(v: Record<string, unknown>): Presentation | Fail {
  if (v.schema !== UI_SCHEMA) return fail('version', `ui: schema ${String(v.schema)} is not ${UI_SCHEMA}`);
  if (!onlyKeys(v, ['schema', 'at']) || !isObj(v.at)) return fail('shape', 'ui: a presentation is a schema and positions');
  const at: Presentation['at'] = Object.create(null);
  for (const id of Object.keys(v.at)) {
    const xy = v.at[id];
    if (!Array.isArray(xy) || xy.length !== 2 || !xy.every((n) => typeof n === 'number' && Number.isFinite(n))) {
      return fail('shape', `ui: ${id} is not placed at two numbers`);
    }
    at[id] = [xy[0], xy[1]];
  }
  return { at };
}

/** The keys of a version 2 query this build reads; `set.<node>.<key>` besides. */
const KEYS = ['g', 'p', 'seed', 'ui', 'h', 'ref'];

/**
 * What a query says besides the keys its version reads: explicit overrides, the input digests of
 * a recorded run (version 2, for nodes of the graph), and keys no build reads.
 */
function extras(q: URLSearchParams, known: string[], nodes?: Topology['nodes']): { overrides: Override[]; ignored: string[]; inputs: Record<string, string> } | Fail {
  const overrides: Override[] = [];
  const ignored = new Set<string>();
  const inputs: Record<string, string> = Object.create(null);
  const ids = nodes && new Set(nodes.map((n) => n.id));
  for (const [k, value] of q) {
    if (known.includes(k)) continue;
    if (ids && k.startsWith('in.')) {
      if (!ids.has(k.slice(3)) || !/^[0-9a-f]{16}$/.test(value)) return fail('syntax', `${k} is not in.<node>=<16 hex digits> for a node of the graph`);
      inputs[k.slice(3)] = value;
      continue;
    }
    if (!k.startsWith('set.')) { ignored.add(k); continue; }
    const m = /^set\.([^.]+)\.(.+)$/.exec(k);
    if (!m) return fail('syntax', `${k} is not set.<node>.<parameter>`);
    overrides.push({ node: m[1], key: m[2], value });
  }
  return { overrides, ignored: [...ignored], inputs };
}

/**
 * A `#/flow` query back to a graph document. A `g` that starts `ag2.` is version 2; a `g` of
 * plain base64url is version 1 and goes through decodeGraph() unchanged; any other version is
 * refused by name. The order of checks is the order of cost: syntax, version, codec, size,
 * base64url, UTF-8, JSON, depth, shape, and only then the graph's own validator.
 */
export function decodeLink(query: string, reg: Registry): LinkResult {
  if (query.length > QUERY_LIMIT) return fail('size', `the link is ${query.length} characters; a link is at most ${QUERY_LIMIT}`);
  const q = new URLSearchParams(query);
  const g = q.getAll('g');
  if (g.length === 0 || g[0] === '') return fail('no-graph', 'the link carries no graph');
  const ver = /^ag(\d+)\.(.*)$/s.exec(g[0]);
  if (!ver) {
    if (g[0].includes('.')) return fail('syntax', 'the link\'s graph is neither a version 1 token nor ag<version>.<codec>.<payload>');
    const r = decodeGraph(g[0], reg);
    if (!r.ok) return fail('graph', ...r.errors);
    // a version 1 token is the whole document; explicit overrides apply over it as over version 2
    const x = extras(q, ['g']);
    if ('ok' in x) return x;
    const v1 = { version: 1 as const, defaulted: [], ignored: x.ignored, checked: false, inputs: {} };
    if (!x.overrides.length) return { ok: true, doc: r.doc, ...v1 };
    const o = reconstructWorkflow({ ...canonicalizeWorkflow(r.doc, reg), overrides: x.overrides }, reg);
    return o.ok ? { ok: true, doc: o.doc, ...v1 } : fail('graph', ...o.errors);
  }
  if (ver[1] !== String(LINK_VERSION)) {
    return fail('version', `the link is FlowLink version ${ver[1]}; this build reads versions 1 and ${LINK_VERSION}`);
  }
  for (const k of KEYS) if (q.getAll(k).length > 1) return fail('syntax', `the link names ${k} more than once`);

  const core = part('g', ver[2]);
  if ('ok' in core) return core;
  const topology = topologyOf(core.value);
  if ('ok' in topology) return topology;

  let configuration: Configuration = { nodes: Object.create(null) };
  let base: string | undefined;
  let carried: unknown;
  const pText = q.get('p');
  if (pText !== null) {
    const raw = part('p', pText);
    if ('ok' in raw) return raw;
    carried = raw.value;
    const c = configurationOf(raw.value);
    if ('ok' in c) return c;
    configuration = c.configuration;
    base = c.base;
  }

  const seedText = q.get('seed');
  if (seedText === null) return fail('seed', 'the link names no seed');
  if (!/^[1-9]\d{0,9}$/.test(seedText)) return fail('seed', 'seed must be an integer from 1');

  let presentation: Presentation | undefined;
  const uiText = q.get('ui');
  if (uiText !== null) {
    const raw = part('ui', uiText);
    if ('ok' in raw) return raw;
    const u = presentationOf(raw.value);
    if ('ok' in u) return u;
    presentation = u;
  }

  // the check covers what g and p carry, as carried; the seed and the overrides are the part of
  // a link a person may edit, and stay outside it
  const h = q.get('h');
  if (h !== null) {
    let now: string;
    try {
      now = short(sha256Hex(`${canonicalJson(core.value)}\n${carried === undefined ? '' : canonicalJson(carried)}`));
    } catch {
      return fail('shape', 'the link carries text that is not well-formed Unicode');
    }
    if (!/^[0-9a-f]{16}$/.test(h) || h !== now) {
      return fail('digest', `the link's check (${h.slice(0, 16)}) does not match what it carries (${now}): it was cut short or changed on the way`);
    }
  }
  let reference: RunReference | undefined;
  const refText = q.get('ref');
  if (refText !== null) {
    const m = /^([0-9a-f]{16})\.([0-9a-f]{16})\.([0-9a-f]{16})\.([0-9a-f]{7,40}|unknown)$/.exec(refText);
    if (!m) return fail('syntax', 'ref is not <workflow>.<contract>.<outputs>.<build>');
    reference = { workflow: m[1], contract: m[2], outputs: m[3], build: m[4] };
  }

  const x = extras(q, KEYS, topology.nodes);
  if ('ok' in x) return x;
  const { overrides, ignored, inputs } = x;

  if (base !== undefined && topology.nodes.every((n) => reg.has(n.type))) {
    const now = defaultsDigest(topology.nodes.map((n) => n.type), reg);
    if (now !== base) {
      return fail('defaults', `the link left out parameters equal to their defaults (${base}); this build's defaults are ${now}, `
        + 'so what it would compute is not what was shared. Ask for a link that carries every parameter, or the exported JSON');
    }
  }
  const r = reconstructWorkflow({ topology, configuration, seed: Number(seedText), presentation, overrides }, reg);
  if (!r.ok) return fail('graph', ...r.errors);
  return { ok: true, version: 2, doc: r.doc, defaulted: base !== undefined ? [] : r.defaulted, ignored, checked: h !== null, ...(reference ? { reference } : {}), inputs };
}
