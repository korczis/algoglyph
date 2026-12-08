// Canonical pieces for FlowLink v2. Stable node ids remain identity-bearing: this sorts and
// separates a document, it does not attempt graph-isomorphism labelling. Presentation is kept
// separate so moving a card never changes the bytes used for execution identity.
import type { Edge, GraphDoc } from './graph';

export interface CanonicalTopology {
  schema: 'algoglyph.flowlink-topology/v2';
  nodes: { id: string; type: string }[];
  edges: Edge[];
}

export interface CanonicalConfiguration {
  schema: 'algoglyph.flowlink-config/v1';
  nodes: { id: string; params: Record<string, unknown>; state?: unknown }[];
}

export interface CanonicalPresentation {
  schema: 'algoglyph.flowlink-presentation/v1';
  nodes: { id: string; at: [number, number] }[];
}

export interface CanonicalWorkflow {
  topology: CanonicalTopology;
  configuration: CanonicalConfiguration;
  seed: number;
  presentation: CanonicalPresentation;
}

const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const normalNumber = (n: number) => Object.is(n, -0) ? 0 : n;

/**
 * JSON for plain, finite data with recursively sorted object keys. Strings retain their exact
 * Unicode code points; unpaired UTF-16 surrogates are refused instead of being lossy in UTF-8.
 */
export function canonicalJson(value: unknown): string {
  const ancestors = new Set<object>();
  const encode = (v: unknown): string => {
    if (v === null) return 'null';
    if (typeof v === 'string') {
      for (let i = 0; i < v.length; i++) {
        const c = v.charCodeAt(i);
        if (c >= 0xd800 && c <= 0xdbff) {
          const next = v.charCodeAt(i + 1);
          if (!(next >= 0xdc00 && next <= 0xdfff)) throw new TypeError('canonical JSON contains an unpaired surrogate');
          i++;
        } else if (c >= 0xdc00 && c <= 0xdfff) throw new TypeError('canonical JSON contains an unpaired surrogate');
      }
      return JSON.stringify(v);
    }
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw new TypeError('canonical JSON numbers must be finite');
      return JSON.stringify(normalNumber(v));
    }
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (Array.isArray(v)) {
      if (ancestors.has(v)) throw new TypeError('canonical JSON cannot contain a cycle');
      ancestors.add(v);
      const out = `[${v.map((item) => encode(item)).join(',')}]`;
      ancestors.delete(v);
      return out;
    }
    if (typeof v === 'object') {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new TypeError('canonical JSON objects must be plain objects');
      if (ancestors.has(v)) throw new TypeError('canonical JSON cannot contain a cycle');
      ancestors.add(v);
      const record = v as Record<string, unknown>;
      const out = `{${Object.keys(record).sort(cmp).map((key) => `${encode(key)}:${encode(record[key])}`).join(',')}}`;
      ancestors.delete(v);
      return out;
    }
    throw new TypeError(`canonical JSON cannot contain ${typeof v}`);
  };
  return encode(value);
}

const edgeOrder = (a: Edge, b: Edge) => cmp(a.from.node, b.from.node)
  || cmp(a.from.port, b.from.port)
  || cmp(a.to.node, b.to.node)
  || cmp(a.to.port, b.to.port);

/** Topology identity inputs. Node instance identifiers are deliberately identity-bearing. */
export function canonicalTopology(doc: GraphDoc): CanonicalTopology {
  return {
    schema: 'algoglyph.flowlink-topology/v2',
    nodes: doc.nodes.map(({ id, type }) => ({ id, type })).sort((a, b) => cmp(a.id, b.id)),
    edges: doc.edges.map(({ from, to }) => ({ from: { node: from.node, port: from.port }, to: { node: to.node, port: to.port } })).sort(edgeOrder),
  };
}

/** Effective parameters and node-owned state, plus the seed, which are execution configuration. */
export function canonicalConfiguration(doc: GraphDoc): CanonicalConfiguration {
  return {
    schema: 'algoglyph.flowlink-config/v1',
    nodes: doc.nodes.map((n) => ({
      id: n.id,
      params: Object.fromEntries(Object.keys(n.params).sort(cmp).map((key) => [key, n.params[key]])),
      ...(n.state !== undefined ? { state: n.state } : {}),
    })).sort((a, b) => cmp(a.id, b.id)),
  };
}

/** Editor positions are retained for restoration but never enter topology/configuration bytes. */
export function canonicalPresentation(doc: GraphDoc): CanonicalPresentation {
  return {
    schema: 'algoglyph.flowlink-presentation/v1',
    nodes: doc.nodes.map((n) => ({ id: n.id, at: [normalNumber(n.at[0]), normalNumber(n.at[1])] as [number, number] }))
      .sort((a, b) => cmp(a.id, b.id)),
  };
}

export function canonicalizeWorkflow(doc: GraphDoc): CanonicalWorkflow {
  return {
    topology: canonicalTopology(doc),
    configuration: canonicalConfiguration(doc),
    seed: normalNumber(doc.seed),
    presentation: canonicalPresentation(doc),
  };
}

/** Stable UTF-8 source text for an individual canonical FlowLink component. */
export const canonicalTopologyText = (doc: GraphDoc) => canonicalJson(canonicalTopology(doc));
export const canonicalConfigurationText = (doc: GraphDoc) => canonicalJson(canonicalConfiguration(doc));
export const canonicalPresentationText = (doc: GraphDoc) => canonicalJson(canonicalPresentation(doc));
