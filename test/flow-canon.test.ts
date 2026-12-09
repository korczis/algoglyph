// The canonical form of a workflow (docs/rfc/0002-flowlink-v2.md §4): one text per concern that
// does not depend on how a document is listed, an execution identity that a moved card never
// changes and a changed parameter always does, and a reconstruction that ends in the one
// validator. The graphs are the presets and seeded variants of them, never a hand-made shape.
import { describe, expect, it } from 'vitest';
import type { ParamDef, ParamValue } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import {
  canonicalConfiguration, canonicalExecution, canonicalizeWorkflow, canonicalJson, canonicalPresentation,
  canonicalTopology, reconstructWorkflow, seedMatters,
} from '../src/flow/canon';
import { check, type GraphDoc } from '../src/flow/graph';
import { REGISTRY } from '../src/flow/nodes';
import { layout, PRESETS } from '../src/flow/presets';

const preset = (id: string): GraphDoc => PRESETS.find((p) => p.id === id)!.build(REGISTRY);
const exec = (d: GraphDoc) => canonicalJson(canonicalExecution(d, REGISTRY));
const withParam = (d: GraphDoc, node: string, key: string, value: ParamValue): GraphDoc =>
  ({ ...d, nodes: d.nodes.map((n) => (n.id === node ? { ...n, params: { ...n.params, [key]: value } } : n)) });

function shuffled<T>(xs: readonly T[], rnd: () => number): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function randomValue(p: ParamDef, rnd: () => number): ParamValue {
  if (p.kind === 'toggle') return rnd() < 0.5;
  if (p.kind === 'select') return p.options[Math.floor(rnd() * p.options.length)].value;
  const steps = Math.floor((p.max - p.min) / p.step + 1e-9);
  return Number((p.min + Math.floor(rnd() * (steps + 1)) * p.step).toFixed(10));
}

/** A preset with seeded random parameters, seed and card positions; only valid graphs are kept. */
function variant(seed: number): GraphDoc {
  const rnd = mulberry32(seed);
  let d = PRESETS[seed % PRESETS.length].build(REGISTRY);
  d = { ...d, seed: 1 + Math.floor(rnd() * 1e6), nodes: d.nodes.map((n) => ({ ...n, at: [Math.round(rnd() * 900), Math.round(rnd() * 600)] as [number, number] })) };
  for (const n of d.nodes) {
    for (const p of REGISTRY.get(n.type)!.params) {
      const next = withParam(d, n.id, p.key, randomValue(p, rnd));
      if (check(next, REGISTRY).ok) d = next;
    }
  }
  return d;
}

/** The same graph listed another way: nodes, edges and parameter keys in a seeded other order. */
function relisted(d: GraphDoc, seed: number): GraphDoc {
  const rnd = mulberry32(seed);
  return {
    ...d,
    nodes: shuffled(d.nodes, rnd).map((n) => ({ ...n, params: Object.fromEntries(shuffled(Object.entries(n.params), rnd)) })),
    edges: shuffled(d.edges, rnd),
  };
}

describe('canonicalJson', () => {
  it('sorts keys at every depth, writes -0 as 0 and is idempotent', () => {
    const a = canonicalJson({ b: [{ z: 1, a: -0 }], a: { y: 'é', x: null, w: true } });
    expect(a).toBe('{"a":{"w":true,"x":null,"y":"é"},"b":[{"a":0,"z":1}]}');
    expect(canonicalJson(JSON.parse(a))).toBe(a);
    expect(canonicalJson({ a: 1, b: 2 })).toBe(canonicalJson({ b: 2, a: 1 }));
  });

  it('writes numbers the one way ECMAScript does, so equal numbers are equal text', () => {
    expect(canonicalJson([1e21, 1.0, 0.1 + 0.2, 1e-7, 123456789012345680000])).toBe('[1e+21,1,0.30000000000000004,1e-7,123456789012345680000]');
  });

  it.each([
    ['NaN', Number.NaN], ['Infinity', Infinity], ['an undefined', { a: undefined }], ['a function', () => 1],
    ['a lone surrogate', 'a\uD800b'], ['a typed array', new Float64Array(2)], ['a Map', new Map()], ['a bigint', 1n],
  ])('refuses %s instead of repairing it', (_n, v) => {
    expect(() => canonicalJson(v)).toThrow(/^canonical: /);
  });

  it('keeps a well-formed surrogate pair', () => {
    expect(canonicalJson('😀')).toBe('"😀"');
  });
});

describe('canonical parts do not depend on the listing', () => {
  it('nodes, edges and parameter keys in any order give the same topology and configuration (300 seeded variants)', () => {
    for (let s = 1; s <= 300; s++) {
      const d = variant(s);
      const r = relisted(d, s * 7919);
      expect(canonicalJson(canonicalTopology(r))).toBe(canonicalJson(canonicalTopology(d)));
      expect(canonicalJson(canonicalConfiguration(r, REGISTRY))).toBe(canonicalJson(canonicalConfiguration(d, REGISTRY)));
      expect(canonicalJson(canonicalPresentation(r))).toBe(canonicalJson(canonicalPresentation(d)));
      expect(exec(r)).toBe(exec(d));
    }
  });

  it('canonicalising a canonical workflow changes nothing', () => {
    for (let s = 1; s <= 60; s++) {
      const w = canonicalizeWorkflow(variant(s), REGISTRY);
      const back = reconstructWorkflow(w, REGISTRY);
      expect(back.ok, String(s)).toBe(true);
      if (back.ok) expect(canonicalJson(canonicalizeWorkflow(back.doc, REGISTRY))).toBe(canonicalJson(w));
    }
  });
});

describe('identity boundaries', () => {
  const sorting = () => preset('sorting');

  it('moving a card 20 px keeps the execution and changes the presentation', () => {
    const d = sorting();
    const moved: GraphDoc = { ...d, nodes: d.nodes.map((n) => (n.id === 'sort' ? { ...n, at: [n.at[0] + 20, n.at[1]] as [number, number] } : n)) };
    expect(exec(moved)).toBe(exec(d));
    expect(canonicalJson(canonicalPresentation(moved))).not.toBe(canonicalJson(canonicalPresentation(d)));
  });

  it('quicksort to merge sort changes the configuration and keeps the topology', () => {
    const d = sorting();
    expect(d.nodes.find((n) => n.id === 'sort')?.params.kernel).toBe('quicksort');
    const m = withParam(d, 'sort', 'kernel', 'mergesort-top-down');
    expect(check(m, REGISTRY).ok).toBe(true);
    expect(canonicalJson(canonicalTopology(m))).toBe(canonicalJson(canonicalTopology(d)));
    expect(canonicalJson(canonicalConfiguration(m, REGISTRY))).not.toBe(canonicalJson(canonicalConfiguration(d, REGISTRY)));
    expect(exec(m)).not.toBe(exec(d));
  });

  it('the seed changes the execution only where a node reads it', () => {
    const s = sorting();
    expect(seedMatters(s, REGISTRY)).toBe(true);
    expect(exec({ ...s, seed: 100 })).not.toBe(exec(s));
    const f = preset('fit');
    expect(seedMatters(f, REGISTRY)).toBe(false);
    expect(exec({ ...f, seed: 100 })).toBe(exec(f));
    expect(canonicalExecution(f, REGISTRY).seed).toBeNull();
  });

  it('a node id is part of the identity: a renamed node is another graph', () => {
    const d = sorting();
    const renamed: GraphDoc = {
      ...d,
      nodes: d.nodes.map((n) => (n.id === 'counts' ? { ...n, id: 'tally' } : n)),
      edges: d.edges.map((e) => (e.to.node === 'counts' ? { ...e, to: { ...e.to, node: 'tally' } } : e)),
    };
    expect(check(renamed, REGISTRY).ok).toBe(true);
    expect(canonicalJson(canonicalTopology(renamed))).not.toBe(canonicalJson(canonicalTopology(d)));
  });

  it('a default left out and the same default written out are one configuration', () => {
    const d = sorting();
    const bare: GraphDoc = { ...d, nodes: d.nodes.map((n) => ({ ...n, params: {} })) };
    expect(canonicalJson(canonicalConfiguration(bare, REGISTRY))).toBe(canonicalJson(canonicalConfiguration(d, REGISTRY)));
  });

  it('float noise around a grid value is the grid value; another grid value is a change', () => {
    const d = sorting();
    expect(exec(withParam(d, 'keys', 'n', 64.0000000001))).toBe(exec(withParam(d, 'keys', 'n', 64)));
    expect(exec(withParam(d, 'keys', 'n', 72))).not.toBe(exec(d));
  });

  it('node-owned state is configuration: a moved point changes the execution', () => {
    const f = preset('fit');
    const pts = (f.nodes[0].state as { pts: [number, number][] }).pts;
    const moved: GraphDoc = { ...f, nodes: f.nodes.map((n) => (n.id === 'points' ? { ...n, state: { pts: pts.map((p, i) => (i === 3 ? [p[0], p[1] + 0.05] : p)) } } : n)) };
    expect(exec(moved)).not.toBe(exec(f));
    // the keys of a state object in another order are the same state
    const flipped: GraphDoc = { ...preset('table'), nodes: preset('table').nodes.map((n) => (n.id === 'csv' ? { ...n, state: { columns: [{ unit: 's', key: 't' }] } } : n)) };
    const plain: GraphDoc = { ...preset('table'), nodes: preset('table').nodes.map((n) => (n.id === 'csv' ? { ...n, state: { columns: [{ key: 't', unit: 's' }] } } : n)) };
    expect(exec(flipped)).toBe(exec(plain));
  });

  it('refuses to canonicalise what the contract refuses, and never replaces it', () => {
    const d = sorting();
    expect(() => canonicalConfiguration(withParam(d, 'keys', 'n', 4096), REGISTRY)).toThrow(/n = 4096 is outside 8 … 1024/);
    expect(() => canonicalConfiguration(withParam(d, 'keys', 'n', Number.NaN), REGISTRY)).toThrow(/n must be a number/);
    expect(() => canonicalConfiguration(withParam(d, 'sort', 'kernel', 'bogosort-9000'), REGISTRY)).toThrow(/not one of its options/);
    expect(() => canonicalConfiguration(withParam(d, 'sort', 'turbo', true), REGISTRY)).toThrow(/has no parameter turbo/);
    expect(() => canonicalConfiguration({ ...d, nodes: [{ ...d.nodes[0], type: 'nope' }] }, REGISTRY)).toThrow(/no node type nope/);
  });
});

describe('reconstructWorkflow: defaults, then the configuration, then explicit overrides', () => {
  const parts = () => canonicalizeWorkflow(preset('sorting'), REGISTRY);
  const kernelOf = (d: GraphDoc) => d.nodes.find((n) => n.id === 'sort')?.params.kernel;
  const nOf = (d: GraphDoc) => d.nodes.find((n) => n.id === 'keys')?.params.n;

  it('one topology carries many configurations, each its own identity', () => {
    const w = parts();
    const make = (kernel: string, n: number, seed: number) => {
      const r = reconstructWorkflow({ ...w, seed, overrides: [{ node: 'sort', key: 'kernel', value: kernel }, { node: 'keys', key: 'n', value: n }] }, REGISTRY);
      if (!r.ok) throw new Error(r.errors.join('; '));
      return r.doc;
    };
    const a = make('quicksort', 64, 42); const b = make('mergesort-top-down', 256, 42); const c = make('quicksort', 256, 100);
    expect(new Set([a, b, c].map((d) => canonicalJson(canonicalTopology(d)))).size).toBe(1);
    expect(new Set([a, b, c].map(exec)).size).toBe(3);
    expect([kernelOf(b), nOf(b), b.seed]).toEqual(['mergesort-top-down', 256, 42]);
  });

  it('a default is under the configuration, and the configuration under an override', () => {
    const w = parts();
    const bare = reconstructWorkflow({ ...w, configuration: { nodes: {} } }, REGISTRY);
    expect(bare.ok && [kernelOf(bare.doc), nOf(bare.doc)]).toEqual(['quicksort', 64]);
    expect(bare.ok && bare.defaulted).toEqual(['chart.logy', 'keys.shape', 'keys.n', 'sort.kernel']);
    const conf = { nodes: { ...w.configuration.nodes, keys: { params: { n: 128, shape: 'random' } } } };
    const based = reconstructWorkflow({ ...w, configuration: conf }, REGISTRY);
    expect(based.ok && nOf(based.doc)).toBe(128);
    expect(based.ok && based.defaulted).toEqual([]);
    const over = reconstructWorkflow({ ...w, configuration: conf, overrides: [{ node: 'keys', key: 'n', value: '512' }] }, REGISTRY);
    expect(over.ok && nOf(over.doc)).toBe(512);
  });

  it.each([
    [{ node: 'keys', key: 'n', value: '4096' }, /n = 4096 is outside/],
    [{ node: 'keys', key: 'n', value: 'many' }, /n must be a number/],
    [{ node: 'keys', key: 'size', value: '64' }, /keys\.size, which is not a parameter/],
    [{ node: 'nobody', key: 'n', value: '64' }, /nobody, which is not a node/],
    [{ node: 'sort', key: 'kernel', value: 'bogosort-9000' }, /not one of its options/],
  ])('refuses the override %j', (o, why) => {
    const r = reconstructWorkflow({ ...parts(), overrides: [o] }, REGISTRY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' | ')).toMatch(why);
  });

  it('refuses a configuration or a presentation that is not about this graph', () => {
    const w = parts();
    const no = (x: Parameters<typeof reconstructWorkflow>[0], why: RegExp) => {
      const r = reconstructWorkflow(x, REGISTRY);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.join(' | ')).toMatch(why);
    };
    no({ ...w, configuration: { nodes: { ghost: { params: {} } } } }, /names ghost, which is not a node/);
    no({ ...w, configuration: { nodes: { sort: { params: { turbo: true } } } } }, /has no parameter turbo/);
    no({ ...w, presentation: { at: { ...w.presentation.at, ghost: [0, 0] } } }, /places ghost/);
    no({ ...w, presentation: { at: { keys: [0, 0] } } }, /does not place chart/);
    no({ ...w, overrides: [{ node: 'keys', key: 'n', value: 64 }, { node: 'keys', key: 'n', value: 128 }] }, /overridden twice/);
    no({ ...w, topology: { ...w.topology, nodes: [...w.topology.nodes, w.topology.nodes[0]] } }, /two nodes are called/);
    const fit = canonicalizeWorkflow(preset('fit'), REGISTRY);
    no({ ...fit, configuration: { nodes: { fit: fit.configuration.nodes.fit } } }, /points: Points keeps state and the configuration carries none/);
  });

  it('without a presentation the cards are laid out, the same for any listing', () => {
    const d = preset('table');
    const { presentation: _dropped, ...w } = canonicalizeWorkflow(relisted(d, 5), REGISTRY);
    const r = reconstructWorkflow(w, REGISTRY);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(canonicalJson(canonicalPresentation(r.doc))).toBe(canonicalJson(canonicalPresentation(layout(d, REGISTRY))));
    expect(exec(r.doc)).toBe(exec(d));
  });
});
