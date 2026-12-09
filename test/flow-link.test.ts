// FlowLink (docs/rfc/0002-flowlink-v2.md): a version 2 link carries topology, configuration, seed and
// presentation as separate parts and rebuilds the same workflow through the one validator, the
// rebuilt workflow computes what an independent reference computes, and every malformed or
// hostile link is refused with a code and a reason, never repaired and never replaced.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/core/route';
import { canonicalExecution, canonicalizeWorkflow, canonicalJson } from '../src/flow/canon';
import { b64url, encodeGraph, LIMITS, parseGraph, serialiseGraph, type GraphDoc } from '../src/flow/graph';
import {
  CORE_SCHEMA, decodeLink, defaultsDigest, encodeLink, PARAMS_SCHEMA, UI_SCHEMA, type LinkErrorCode, type LinkOptions,
} from '../src/flow/link';
import { REGISTRY } from '../src/flow/nodes';
import { PRESETS } from '../src/flow/presets';
import { Runtime } from '../src/flow/runtime';
import type { RecordValue, SeriesValue } from '../src/flow/types';

/** The link with JSON parts, so a test can read and rewrite what a part carries. */
const plain = (d: GraphDoc, o: LinkOptions = {}) => encodeLink(d, REGISTRY, { codecs: ['j'], ...o });
/** A query whose parts a test is about to change: without the check that would notice. */
const editable = (query: string) => { const q = new URLSearchParams(query); q.delete('h'); return q; };
const preset = (id: string): GraphDoc => PRESETS.find((p) => p.id === id)!.build(REGISTRY);
const exec = (d: GraphDoc) => canonicalJson(canonicalExecution(d, REGISTRY));
const whole = (d: GraphDoc) => canonicalJson(canonicalizeWorkflow(d, REGISTRY));
const tok = (v: unknown, codec = 'j') => `${codec}.${b64url(new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v)))}`;
/** The JSON text a part of a query carries (codec j). */
const partText = (query: string, key: string) => {
  const t = new URLSearchParams(query).get(key) ?? '';
  const payload = t.slice(t.lastIndexOf('.') + 1);
  return new TextDecoder().decode(Uint8Array.from(atob(payload.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
};
const open = (query: string) => {
  const r = decodeLink(query, REGISTRY);
  if (!r.ok) throw new Error(`${r.code}: ${r.errors.join('; ')}`);
  return r;
};

describe('version 1 through the one decoder', () => {
  const V1: { links: { preset: string; document: string; token: string }[] } = JSON.parse(readFileSync('test/fixtures/flow/v1-links.json', 'utf8'));

  it.each(V1.links)('$preset: the frozen version 1 token opens as version 1, to the frozen workflow', (f) => {
    const r = open(`g=${f.token}`);
    expect(r.version).toBe(1);
    const frozen = parseGraph(f.document, REGISTRY);
    expect(frozen.ok && whole(frozen.doc)).toBe(whole(r.doc));
  });

  it('a malformed version 1 token is refused with the graph code', () => {
    for (const t of ['%%%', btoa('not json'), 'AAAA']) {
      expect(decodeLink(`g=${encodeURIComponent(t)}`, REGISTRY)).toMatchObject({ ok: false, code: 'graph' });
    }
  });

  it('the route hands a version 2 query to the editor untouched', () => {
    const v2 = encodeLink(preset('sorting'), REGISTRY).query;
    expect(parseRoute(`#/flow?${v2}`)).toMatchObject({ view: 'flow', query: v2 });
    expect(parseRoute(`#/p/quicksort?seed=7&${v2}`)).toMatchObject({ view: 'plate', id: 'quicksort', seed: 7 });
  });
});

describe('version 2: separate parts, one workflow', () => {
  it('the wire of the sorting preset is its topology, its configuration, its seed and its positions', () => {
    const { query } = plain(preset('sorting'));
    expect([...new URLSearchParams(query).keys()]).toEqual(['g', 'p', 'seed', 'ui', 'h']);
    expect(new URLSearchParams(query).get('g')).toMatch(/^ag2\.j\.[A-Za-z0-9_-]+$/);
    expect(JSON.parse(partText(query, 'g'))).toEqual({
      schema: CORE_SCHEMA,
      nodes: [{ id: 'chart', type: 'chart' }, { id: 'counts', type: 'readout' }, { id: 'keys', type: 'keys' }, { id: 'sort', type: 'sort' }],
      edges: [
        { from: ['keys', 'keys'], to: ['chart', 'b'] }, { from: ['keys', 'keys'], to: ['sort', 'in'] },
        { from: ['sort', 'counts'], to: ['counts', 'in'] }, { from: ['sort', 'sorted'], to: ['chart', 'a'] },
      ],
    });
    expect(JSON.parse(partText(query, 'p'))).toEqual({
      schema: PARAMS_SCHEMA,
      nodes: { chart: { params: { logy: false } }, keys: { params: { n: 64, shape: 'random' } }, sort: { params: { kernel: 'quicksort' } } },
    });
    expect(new URLSearchParams(query).get('seed')).toBe('4242');
    expect(JSON.parse(partText(query, 'ui')).schema).toBe(UI_SCHEMA);
    expect(query).toMatch(/^[A-Za-z0-9_.=&-]+$/);
  });

  it.each(PRESETS.map((p) => p.id))('%s round-trips to the same workflow, byte for byte the same link', (id) => {
    const d = preset(id);
    const a = encodeLink(d, REGISTRY);
    const r = open(a.query);
    expect(r.version).toBe(2);
    expect(r.defaulted).toEqual([]);
    expect(whole(r.doc)).toBe(whole(d));
    expect(encodeLink(r.doc, REGISTRY).query).toBe(a.query);
    expect(encodeLink(d, REGISTRY).query).toBe(a.query);
  });

  it('every format carries the same execution: version 1, version 2, exported JSON', () => {
    for (const p of PRESETS) {
      const d = p.build(REGISTRY);
      const v1 = open(`g=${encodeGraph(d)}`).doc;
      const v2 = open(encodeLink(d, REGISTRY).query).doc;
      const json = parseGraph(serialiseGraph(d), REGISTRY);
      expect(exec(v1), p.id).toBe(exec(d));
      expect(exec(v2), p.id).toBe(exec(d));
      expect(json.ok && exec(json.doc), p.id).toBe(exec(d));
    }
  });

  it('a listing in another order is the same link', () => {
    const d = preset('table');
    const other: GraphDoc = { ...d, nodes: [...d.nodes].reverse().map((n) => ({ ...n, params: Object.fromEntries(Object.entries(n.params).reverse()) })), edges: [...d.edges].reverse() };
    expect(encodeLink(other, REGISTRY).query).toBe(encodeLink(d, REGISTRY).query);
  });

  it('a moved card changes ui and nothing else; a changed kernel changes p and nothing else', () => {
    const d = preset('sorting');
    const parts = (x: GraphDoc) => Object.fromEntries(new URLSearchParams(encodeLink(x, REGISTRY).query));
    const moved = parts({ ...d, nodes: d.nodes.map((n) => (n.id === 'sort' ? { ...n, at: [n.at[0] + 20, n.at[1]] as [number, number] } : n)) });
    const merged = parts({ ...d, nodes: d.nodes.map((n) => (n.id === 'sort' ? { ...n, params: { kernel: 'mergesort-top-down' } } : n)) });
    const base = parts(d);
    expect({ ...moved, ui: base.ui }).toEqual(base);
    expect(moved.ui).not.toBe(base.ui);
    // the check covers g and p, so it follows p; a moved card leaves it alone
    expect({ ...merged, p: base.p, h: base.h }).toEqual(base);
    expect(merged.p).not.toBe(base.p);
    expect(merged.h).not.toBe(base.h);
  });

  it('without ui the workflow is the same and its cards are laid out', () => {
    const d = preset('spectrum');
    const { query } = encodeLink(d, REGISTRY, { presentation: false });
    expect(query).not.toContain('ui=');
    expect(exec(open(query).doc)).toBe(exec(d));
    expect(whole(open(query).doc)).toBe(whole(d));
  });

  it('explicit overrides in the query are applied over p, and the link written back folds them in', () => {
    const { query } = encodeLink(preset('sorting'), REGISTRY);
    const r = open(`${query}&set.sort.kernel=mergesort-top-down&set.keys.n=256`);
    expect(r.doc.nodes.find((n) => n.id === 'sort')?.params.kernel).toBe('mergesort-top-down');
    expect(r.doc.nodes.find((n) => n.id === 'keys')?.params.n).toBe(256);
    const again = encodeLink(r.doc, REGISTRY).query;
    expect(again).not.toContain('set.');
    expect(exec(open(again).doc)).toBe(exec(r.doc));
  });

  it('a parameter the link does not name takes the default, and the reader is told which', () => {
    const q = editable(plain(preset('sorting')).query);
    q.set('p', tok({ schema: PARAMS_SCHEMA, nodes: { keys: { params: { n: 128 } } } }));
    const r = open(q.toString());
    expect(r.defaulted).toEqual(['chart.logy', 'keys.shape', 'sort.kernel']);
    expect(r.doc.nodes.find((n) => n.id === 'keys')?.params).toEqual({ shape: 'random', n: 128 });
  });

  it('keys this build does not read are reported, not obeyed', () => {
    const r = open(`${encodeLink(preset('fit'), REGISTRY).query}&run=rm&utm=x`);
    expect(r.ignored).toEqual(['run', 'utm']);
  });
});

describe('pinned defaults: a shorter link that names the defaults it relied on', () => {
  it('leaves out parameters at their default, keeps state, and opens to the same workflow', () => {
    for (const p of PRESETS) {
      const d = p.build(REGISTRY);
      const pinned = encodeLink(d, REGISTRY, { defaults: 'pinned' });
      const explicit = encodeLink(d, REGISTRY);
      expect(pinned.query.length, p.id).toBeLessThanOrEqual(explicit.query.length + 30);
      const r = open(pinned.query);
      expect(whole(r.doc), p.id).toBe(whole(d));
      expect(r.defaulted).toEqual([]);
    }
    const sorting = plain(preset('sorting'), { defaults: 'pinned' }).query;
    expect(JSON.parse(partText(sorting, 'p'))).toEqual({ schema: PARAMS_SCHEMA, base: defaultsDigest(['keys', 'sort', 'chart', 'readout'], REGISTRY), nodes: {} });
    const changed: GraphDoc = { ...preset('sorting'), nodes: preset('sorting').nodes.map((n) => (n.id === 'keys' ? { ...n, params: { ...n.params, n: 256 } } : n)) };
    expect(JSON.parse(partText(plain(changed, { defaults: 'pinned' }).query, 'p')).nodes).toEqual({ keys: { params: { n: 256 } } });
  });

  it('is refused by a build whose defaults are not the ones it names', () => {
    const q = editable(plain(preset('sorting'), { defaults: 'pinned' }).query);
    q.set('p', tok({ schema: PARAMS_SCHEMA, base: '0123456789abcdef', nodes: {} }));
    const r = decodeLink(q.toString(), REGISTRY);
    expect(r).toMatchObject({ ok: false, code: 'defaults' });
    if (!r.ok) expect(r.errors[0]).toMatch(/left out parameters equal to their defaults \(0123456789abcdef\)/);
  });

  it('the digest depends on the defaults of the node types used, in any order, and on nothing else', () => {
    expect(defaultsDigest(['sort', 'keys', 'keys'], REGISTRY)).toBe(defaultsDigest(['keys', 'sort'], REGISTRY));
    expect(defaultsDigest(['keys'], REGISTRY)).not.toBe(defaultsDigest(['keys', 'sort'], REGISTRY));
    expect(defaultsDigest(['keys'], REGISTRY)).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('a link is untrusted: refused with a code and a reason, never repaired', () => {
  const good = () => editable(plain(preset('sorting')).query);
  const core = () => JSON.parse(partText(good().toString(), 'g'));
  const conf = () => JSON.parse(partText(good().toString(), 'p'));
  const ui = () => JSON.parse(partText(good().toString(), 'ui'));
  const withPart = (key: string, value: string) => { const q = good(); q.set(key, key === 'g' ? `ag2.${value}` : value); return q.toString(); };
  const mutCore = (f: (o: any) => void) => { const o = core(); f(o); return withPart('g', tok(o)); }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const mutConf = (f: (o: any) => void) => { const o = conf(); f(o); return withPart('p', tok(o)); }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const mutUi = (f: (o: any) => void) => { const o = ui(); f(o); return withPart('ui', tok(o)); }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const deep = (n: number) => { let v: unknown = 1; for (let i = 0; i < n; i++) v = [v]; return v; };
  const without = (key: string) => { const q = good(); q.delete(key); return q.toString(); };
  const bytes = (b: number[]) => `j.${b64url(Uint8Array.from(b))}`;
  const fitConf = () => { const q = plain(preset('fit')).query; return { q: editable(q), p: JSON.parse(partText(q, 'p')) }; };

  const cases: [string, () => string, LinkErrorCode, RegExp][] = [
    ['no graph at all', () => 'seed=1', 'no-graph', /carries no graph/],
    ['an empty graph', () => 'g=&seed=1', 'no-graph', /carries no graph/],
    ['a version this build does not read', () => good().toString().replace('g=ag2.', 'g=ag3.'), 'version', /FlowLink version 3; this build reads versions 1 and 2/],
    ['a dotted token that is no version', () => 'g=v2.j.e30&seed=1', 'syntax', /neither a version 1 token nor/],
    ['a codec this build does not read', () => withPart('g', tok(core(), 'z')), 'codec', /does not read codec z/],
    ['a part without a codec', () => withPart('p', 'e30'), 'syntax', /not <codec>\.<base64url>/],
    ['characters outside base64url', () => withPart('g', 'j.e30$'), 'syntax', /not <codec>\.<base64url>/],
    ['an impossible base64url length', () => withPart('g', 'j.e30aa'), 'encoding', /not base64url/],
    ['a truncated part', () => { const t = good().get('g')!; return withPart('g', t.slice(4, t.length - 8)); }, 'json', /g: the part is not JSON/],
    ['bytes that are not UTF-8', () => withPart('p', bytes([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x7d])), 'encoding', /p: the part is not UTF-8/],
    ['an overlong UTF-8 encoding', () => withPart('p', bytes([0xc0, 0xaf])), 'encoding', /not UTF-8/],
    ['text that is not JSON', () => withPart('g', tok('{nope')), 'json', /not JSON/],
    ['JSON that is not an object', () => withPart('g', tok('[1,2]')), 'shape', /not an object/],
    ['nesting past the limit', () => mutConf((o) => { o.nodes.keys.state = deep(LIMITS.depth); }), 'depth', /nests deeper than/],
    ['a part over the size limit', () => withPart('ui', tok({ schema: UI_SCHEMA, at: {}, pad: 'x'.repeat(LIMITS.bytes) })), 'size', /over \d+ (bytes|characters)/],
    ['more nodes than the limit', () => mutCore((o) => { o.nodes = Array.from({ length: LIMITS.nodes + 1 }, (_, i) => ({ id: `n${i}`, type: 'keys' })); }), 'size', /more than \d+ nodes/],
    ['more edges than the limit', () => mutCore((o) => { o.edges = Array.from({ length: LIMITS.edges + 1 }, () => o.edges[0]); }), 'size', /more than \d+ edges/],
    ['another topology schema', () => mutCore((o) => { o.schema = 'algoglyph.flowlink-core/v3'; }), 'version', /is not algoglyph\.flowlink-core\/v2/],
    ['another configuration schema', () => mutConf((o) => { o.schema = 'algoglyph.flowlink-params/v7'; }), 'version', /is not algoglyph\.flowlink-params\/v1/],
    ['another presentation schema', () => mutUi((o) => { o.schema = 'x'; }), 'version', /is not algoglyph\.flowlink-ui\/v1/],
    ['a key the topology does not have', () => mutCore((o) => { o.run = 'rm -rf'; }), 'shape', /a topology is/],
    ['a node with a key it does not have', () => mutCore((o) => { o.nodes[0].params = {}; }), 'shape', /node 1 is not an id and a type/],
    ['an edge that is not two port references', () => mutCore((o) => { o.edges[0].from = ['keys']; }), 'shape', /edge 1 is not from/],
    ['an unknown node type', () => mutCore((o) => { o.nodes[0].type = 'eval'; }), 'graph', /no node type eval/],
    ['an unknown port', () => mutCore((o) => { o.edges[0].from = ['keys', 'nope']; }), 'graph', /has no output nope/],
    ['an edge to a node that does not exist', () => mutCore((o) => { o.edges[0].to = ['ghost', 'in']; }), 'graph', /names a node that does not exist/],
    ['two nodes with one id', () => mutCore((o) => { o.nodes.push({ id: 'keys', type: 'keys' }); }), 'graph', /two nodes are called keys/],
    ['an edge listed twice', () => mutCore((o) => { o.edges.push(o.edges[0]); }), 'graph', /listed twice/],
    ['two edges into one input', () => mutCore((o) => { o.edges.push({ from: ['sort', 'sorted'], to: ['sort', 'in'] }); }), 'graph', /already has a connection|cycle/],
    ['a cycle', () => { const q = new URLSearchParams(mutCore((o) => { o.nodes.push({ id: 'again', type: 'sort' }); o.edges = [{ from: ['sort', 'sorted'], to: ['again', 'in'] }, { from: ['again', 'sorted'], to: ['sort', 'in'] }]; })); q.delete('ui'); return q.toString(); }, 'graph', /a cycle Sort → Sort → Sort/],
    ['a node id shaped like a prototype key', () => mutCore((o) => { o.nodes[0].id = '__proto__'; }), 'graph', /id must match|does not place|not a node/],
    ['a configuration for a prototype key', () => withPart('p', tok(`{"schema":"${PARAMS_SCHEMA}","nodes":{"__proto__":{"params":{"polluted":true}}}}`)), 'graph', /names __proto__, which is not a node/],
    ['a parameter shaped like a prototype key', () => withPart('p', tok(`{"schema":"${PARAMS_SCHEMA}","nodes":{"keys":{"params":{"__proto__":{"n":8}}}}}`)), 'graph', /has no parameter __proto__/],
    ['a position for a prototype key', () => withPart('ui', tok(`{"schema":"${UI_SCHEMA}","at":{"__proto__":[0,0],"chart":[0,0],"counts":[0,0],"keys":[0,0],"sort":[0,0]}}`)), 'graph', /places __proto__/],
    ['a parameter out of its range', () => mutConf((o) => { o.nodes.keys.params.n = 4096; }), 'graph', /n = 4096 is outside 8 … 1024/],
    ['a parameter of the wrong kind', () => mutConf((o) => { o.nodes.keys.params.n = '64'; }), 'graph', /n must be a number/],
    ['a parameter the node does not have', () => mutConf((o) => { o.nodes.sort.params.turbo = true; }), 'graph', /has no parameter turbo/],
    ['an option the node does not offer', () => mutConf((o) => { o.nodes.sort.params.kernel = 'bogosort-9000'; }), 'graph', /not one of its options/],
    ['a configuration for a node that is not there', () => mutConf((o) => { o.nodes.ghost = { params: {} }; }), 'graph', /names ghost, which is not a node/],
    ['a configuration with a key it does not have', () => mutConf((o) => { o.nodes.keys.code = 'x'; }), 'shape', /keys is not params and state/],
    ['state for a node that keeps none', () => mutConf((o) => { o.nodes.keys.state = { a: 1 }; }), 'graph', /keeps no state/],
    ['state its node refuses', () => { const f = fitConf(); f.p.nodes.points.state = { pts: [[0, 9], [0, 0]] }; f.q.set('p', tok(f.p)); return f.q.toString(); }, 'graph', /inside the box/],
    ['a stateful node without its state', () => { const f = fitConf(); delete f.p.nodes.points; f.q.set('p', tok(f.p)); return f.q.toString(); }, 'graph', /keeps state and the configuration carries none/],
    ['a malformed defaults digest', () => mutConf((o) => { o.base = 'xyz'; }), 'shape', /base is sixteen hex digits/],
    ['no seed', () => without('seed'), 'seed', /names no seed/],
    ['a seed of zero', () => withPart('seed', '0'), 'seed', /seed must be an integer from 1/],
    ['a seed that is not a number', () => withPart('seed', '4e3'), 'seed', /seed must be/],
    ['a seed past the generator\'s range', () => withPart('seed', '9999999999'), 'graph', /seed must be an integer from 1/],
    ['a position that is not two numbers', () => mutUi((o) => { o.at.keys = [1, 'x']; }), 'shape', /keys is not placed at two numbers/],
    ['a position far outside the canvas', () => mutUi((o) => { o.at.keys = [1e9, 0]; }), 'graph', /at must be two finite numbers/],
    ['positions for some of the nodes only', () => mutUi((o) => { delete o.at.keys; }), 'graph', /does not place keys/],
    ['a part named twice', () => `${good().toString()}&seed=7`, 'syntax', /names seed more than once/],
    ['an override that names no parameter', () => `${good().toString()}&set.keys=8`, 'syntax', /is not set\.<node>\.<parameter>/],
    ['an override out of range', () => `${good().toString()}&set.keys.n=4096`, 'graph', /n = 4096 is outside/],
    ['an override of a node that is not there', () => `${good().toString()}&set.ghost.n=8`, 'graph', /ghost, which is not a node/],
  ];

  it.each(cases)('%s', (_name, make, code, why) => {
    const r = decodeLink(make(), REGISTRY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe(code);
    expect(r.errors.join(' | ')).toMatch(why);
    expect(r.errors.join(' | ').length).toBeLessThan(2000);
  });

  it('a hostile link pollutes no prototype', () => {
    decodeLink(withPart('p', tok(`{"schema":"${PARAMS_SCHEMA}","nodes":{"__proto__":{"params":{"polluted":true}},"constructor":{"params":{}}}}`)), REGISTRY);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype).not.toHaveProperty('params');
  });

  it('every seeded single-character corruption of a link is refused or opens a valid graph, and never throws', () => {
    const q = plain(preset('table')).query;
    const alphabet = 'ABCxyz019-_.=&%{';
    let refused = 0;
    for (let i = 0; i < q.length; i += 3) {
      const bad = q.slice(0, i) + alphabet[i % alphabet.length] + q.slice(i + 1);
      const r = decodeLink(bad, REGISTRY);
      if (r.ok) expect(parseGraph(serialiseGraph(r.doc), REGISTRY).ok).toBe(true);
      else { refused++; expect(r.errors.length).toBeGreaterThan(0); }
    }
    expect(refused).toBeGreaterThan(q.length / 6);
  });
});

describe('a reader\'s table never enters a link', () => {
  it('the link of a graph with an attached table carries the approved schema and no value', async () => {
    const d = preset('table');
    const text = 'time,level\n0,4.75\n1,2.5\n2,9.125\n3,1.0625\n';
    const approved: GraphDoc = { ...d, nodes: d.nodes.map((n) => (n.id === 'csv' ? { ...n, state: { columns: [{ key: 'time', unit: 's' }, { key: 'level', unit: 'm' }] } } : n)) };
    const x = await new Runtime(REGISTRY, (id) => (id === 'csv' ? { text, digest: 'd1' } : undefined)).run(approved);
    expect(x?.nodes.get('chart')?.status).toBe('done');
    const { query } = plain(approved);
    const carried = ['g', 'p', 'ui'].map((k) => partText(query, k)).join('\n');
    expect(carried).toContain('"unit":"m"');
    for (const v of ['4.75', '9.125', '1.0625', 'd1']) expect(carried).not.toContain(v);
    // reopened elsewhere the table is absent, and the graph says so instead of computing something
    const again = await new Runtime(REGISTRY).run(open(query).doc);
    expect(again?.nodes.get('csv')).toMatchObject({ status: 'waiting', reason: 'attach a CSV' });
    expect(again?.nodes.get('chart')?.status).toBe('waiting');
  });
});

describe('a reopened link computes what was shared (independent references)', () => {
  const variantLink = (kernel: string, n: number, seed: number) => {
    const q = new URLSearchParams(encodeLink(preset('sorting'), REGISTRY, { presentation: false }).query);
    q.set('seed', String(seed));
    return `${q.toString()}&set.sort.kernel=${kernel}&set.keys.n=${n}`;
  };

  it.each([['quicksort', 64, 42], ['mergesort-top-down', 256, 42], ['quicksort', 256, 100]] as const)('%s on %i keys, seed %i: sorted like a reference sort, counts measured', async (kernel, n, seed) => {
    const { doc } = open(variantLink(kernel, n, seed));
    const x = await new Runtime(REGISTRY).run(doc);
    const keys = (x?.nodes.get('keys')?.outputs.keys as SeriesValue).values;
    const sorted = (x?.nodes.get('sort')?.outputs.sorted as SeriesValue).values;
    expect(keys.length).toBe(n);
    // the reference: the platform's own numeric sort, which shares no code with the kernels
    expect(Array.from(sorted)).toEqual(Array.from(keys).sort((a, b) => a - b));
    const counts = Object.fromEntries((x?.nodes.get('sort')?.outputs.counts as RecordValue).rows.map((r) => [r.label, r.value]));
    expect(counts.Compares).toBeGreaterThanOrEqual(n - 1);
    expect(x?.nodes.get('chart')?.status).toBe('done');
    expect(x?.nodes.get('counts')?.status).toBe('done');
  });

  it('the three variants are three computations over one topology', async () => {
    const docs = [variantLink('quicksort', 64, 42), variantLink('mergesort-top-down', 256, 42), variantLink('quicksort', 256, 100)].map((q) => open(q).doc);
    expect(new Set(docs.map(exec)).size).toBe(3);
    const keys = await Promise.all(docs.map(async (d) => Array.from(((await new Runtime(REGISTRY).run(d))?.nodes.get('keys')?.outputs.keys as SeriesValue).values)));
    expect(keys[1]).not.toEqual(keys[2]);
    expect(keys.map((k) => k.length)).toEqual([64, 256, 256]);
  });

  it('a link that differs only in its positions recomputes nothing', async () => {
    const d = preset('sorting');
    const rt = new Runtime(REGISTRY);
    await rt.run(open(encodeLink(d, REGISTRY).query).doc);
    const before = new Map(rt.runs);
    const moved: GraphDoc = { ...d, nodes: d.nodes.map((n) => ({ ...n, at: [n.at[0] + 20, n.at[1] + 5] as [number, number] })) };
    const x = await rt.run(open(encodeLink(moved, REGISTRY).query).doc);
    expect(new Map(rt.runs)).toEqual(before);
    expect([...x!.nodes.values()].every((t) => t.cached)).toBe(true);
    // and one changed parameter re-runs its node and what depends on it, nothing upstream
    const merged = open(`${encodeLink(moved, REGISTRY).query}&set.sort.kernel=mergesort-top-down`).doc;
    const y = await rt.run(merged);
    expect(y?.nodes.get('keys')?.cached).toBe(true);
    expect(y?.nodes.get('sort')?.cached).toBe(false);
    expect(y?.nodes.get('counts')?.cached).toBe(false);
  });
});
