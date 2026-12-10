// The typed DAG node of an algorithm, derived (ADR 0032): from the capability the runtime serves
// (public/capabilities.json: ports, bounds) and the compiled contract (algorithms/<id>/contract.json:
// the judge and the proof level). Nothing is written per algorithm. A graph of such nodes has a
// canonical serialization (sorted keys, no whitespace, a content digest) whose text round-trips
// exactly, and a code that restores topology and parameters. Execution is by an `invoke` the caller
// supplies, so every surface runs the one runtime. Underscore-prefixed: a helper, not a registry module.
// Browser-safe: Web Crypto (crypto.subtle) and TextEncoder only, so a digest is the same in Node and in
// the page (test/euclid-contract.test.ts pins both). The digest functions are therefore async.
export const NODE_SCHEMA = 'algoglyph.flow-node/v1';
export const GRAPH_SCHEMA = 'algoglyph.flow-graph/v1';

/** JSON with sorted keys and no whitespace: the same value always gives the same text. */
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
/** sha256 of the UTF-8 text, as `sha256:<hex>`, by Web Crypto. */
export const sha = async (s) => `sha256:${hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))}`;
const b64url = (text) => {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (code) => {
  const pad = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(pad + '='.repeat((4 - (pad.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/**
 * A port's type. A result's scalar leaf is described as its type or null (one sample cannot prove a
 * field is never absent), so a nullable leaf types as its non-null type and fits that input.
 */
const portType = (p) => (Array.isArray(p?.type) ? p.type.filter((t) => t !== 'null').join('|') || 'null' : p?.type ?? 'any');

/** The descriptor of one algorithm's node, from its capability entry and compiled contract. */
export async function nodeDescriptor(cap, contract) {
  const inProps = cap.input_schema?.properties ?? {};
  const outProps = cap.output_schema?.properties ?? {};
  const body = {
    schema: NODE_SCHEMA,
    type: `algorithm.${contract.id}`,
    capability: cap.id,
    contract: { id: contract.id, version: contract.version, digest: contract.digest },
    inputs: Object.entries(inProps).map(([port, p]) => ({
      port, type: portType(p), required: (cap.input_schema.required ?? []).includes(port),
      ...(p.minimum !== undefined ? { min: p.minimum } : {}), ...(p.maximum !== undefined ? { max: p.maximum } : {}),
      ...(cap.cell?.params?.find((q) => q.path === port)?.default !== undefined ? { default: cap.cell.params.find((q) => q.path === port).default } : {}),
    })),
    outputs: Object.entries(outProps).map(([port, p]) => ({ port, type: portType(p) })),
    determinism: 'deterministic',
    limits: cap.limits ?? null,
    doc: `algorithms/${contract.id}/README.md`,
    verification: {
      oracle: contract.registry.oracle,
      properties: contract.registry.properties,
      relation_to_rhai: contract.epistemics.relation_to_rhai,
      lean_level: contract.epistemics.lean_level?.name ?? null,
    },
  };
  return { ...body, digest: await sha(canonical(body)) };
}

/** Canonical text of a descriptor or graph, and its parse: refused when the digest does not hold. */
export const serialize = (doc) => canonical(doc);
export async function parse(text) {
  const doc = JSON.parse(text);
  const { digest, ...body } = doc;
  if (doc.schema === NODE_SCHEMA && digest !== await sha(canonical(body))) throw new Error('node descriptor digest does not match its content');
  if (doc.schema !== NODE_SCHEMA && doc.schema !== GRAPH_SCHEMA) throw new Error(`unknown schema ${doc.schema}`);
  if (canonical(doc) !== text) throw new Error('text is not in canonical form');
  return doc;
}

/** A graph: nodes {id, type, params}, edges {from: {node, port}, to: {node, port}}. */
export async function graph(nodes, edges) {
  const body = { schema: GRAPH_SCHEMA, nodes, edges };
  return { ...body, digest: await sha(canonical(body)) };
}

/** The refusals of a graph against its descriptors (by node type); empty when it can run. */
export function checkGraph(g, descriptors) {
  const errors = [];
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  if (byId.size !== g.nodes.length) errors.push('duplicate node id');
  const desc = (n) => descriptors[n.type];
  for (const n of g.nodes) {
    const d = desc(n);
    if (!d) { errors.push(`${n.id}: no descriptor for ${n.type}`); continue; }
    for (const [k, v] of Object.entries(n.params ?? {})) {
      const p = d.inputs.find((i) => i.port === k);
      if (!p) errors.push(`${n.id}: ${k} is not an input of ${n.type}`);
      else if (p.type === 'integer' && !Number.isInteger(v)) errors.push(`${n.id}.${k}: ${JSON.stringify(v)} is not an integer`);
      else if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max)) errors.push(`${n.id}.${k}: ${v} is outside ${p.min}..${p.max}`);
    }
  }
  const bound = new Set();
  for (const e of g.edges) {
    const from = byId.get(e.from.node);
    const to = byId.get(e.to.node);
    if (!from || !to) { errors.push(`edge ${e.from.node}.${e.from.port} > ${e.to.node}.${e.to.port}: unknown node`); continue; }
    const out = desc(from)?.outputs.find((o) => o.port === e.from.port);
    const inn = desc(to)?.inputs.find((i) => i.port === e.to.port);
    if (!out) errors.push(`${e.from.node} has no output ${e.from.port}`);
    else if (!inn) errors.push(`${e.to.node} has no input ${e.to.port}`);
    else if (out.type !== inn.type) errors.push(`${e.from.node}.${e.from.port} (${out.type}) does not fit ${e.to.node}.${e.to.port} (${inn.type})`);
    const key = `${e.to.node}.${e.to.port}`;
    if (bound.has(key)) errors.push(`${key} is bound twice`);
    bound.add(key);
  }
  for (const n of g.nodes) {
    for (const i of desc(n)?.inputs ?? []) {
      if (i.required && n.params?.[i.port] === undefined && !bound.has(`${n.id}.${i.port}`)) errors.push(`${n.id}.${i.port} has no value and no upstream node`);
    }
  }
  if (!errors.length && order(g) === null) errors.push('the graph has a cycle');
  return errors;
}

/** Node ids in dependency order, or null on a cycle. */
export function order(g) {
  const indeg = new Map(g.nodes.map((n) => [n.id, 0]));
  for (const e of g.edges) indeg.set(e.to.node, (indeg.get(e.to.node) ?? 0) + 1);
  const ready = g.nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  const out = [];
  while (ready.length) {
    const id = ready.shift();
    out.push(id);
    for (const e of g.edges.filter((x) => x.from.node === id)) {
      indeg.set(e.to.node, indeg.get(e.to.node) - 1);
      if (indeg.get(e.to.node) === 0) ready.push(e.to.node);
    }
  }
  return out.length === g.nodes.length ? out : null;
}

/** Run a checked graph: `invoke(capabilityId, input)` answers the output object. Returns every node's output. */
export async function runGraph(g, descriptors, invoke) {
  const errors = checkGraph(g, descriptors);
  if (errors.length) throw new Error(`graph refused: ${errors.join('; ')}`);
  const results = {};
  for (const id of order(g)) {
    const n = g.nodes.find((x) => x.id === id);
    const input = { ...(n.params ?? {}) };
    for (const e of g.edges.filter((x) => x.to.node === id)) input[e.to.port] = results[e.from.node][e.from.port];
    results[id] = await invoke(descriptors[n.type].capability, input);
  }
  return results;
}

/** The code a link carries: base64url of the canonical graph. Restores topology and parameters exactly. */
export const encodeGraph = (g) => b64url(canonical(g));
export const decodeGraph = async (code) => {
  const text = unb64url(code);
  const g = await parse(text);
  if (g.schema !== GRAPH_SCHEMA) throw new Error('not a graph');
  const { digest, ...body } = g;
  if (digest !== await sha(canonical(body))) throw new Error('graph digest does not match its content');
  return g;
};
