// The function block (ADR 0045, rule project.typed-flow), against the real lab module: the
// contract the lab derives is the one the graph shows; a run is held to it; foreign code waits for
// the reader; a contract that lies is refused; a changed contract leaves a valid graph; and the
// block travels in a link and a file. The derivation and the run have their own tests in Rust.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { executionHash } from '../src/flow/identity';
import { BACKENDS, contractError, describe as derive, EXAMPLE, fromWire, isTrusted, MAX_SOURCE, parseState, toWire, trust, trustKey, type Contract, type FunctionState } from '../src/flow/function';
import { canConnect, check, edgeKey, parseGraph, SCHEMA, serialiseGraph, type Edge, type GraphDoc } from '../src/flow/graph';
import { ask, envelope, GRACE, useLab } from '../src/flow/lab';
import { decodeLink, encodeLink } from '../src/flow/link';
import { defOf, registry, type NodeDef } from '../src/flow/node';
import type { PortType } from '../src/flow/types';
import { REGISTRY } from '../src/flow/nodes';
import { instance } from '../src/flow/presets';
import { Runtime } from '../src/flow/runtime';
import { connectable, FlowStore } from '../src/flow/store';
import type { LabClient } from '../src/livebook/client';
import { labOf, type Envelope, type LabRequest } from '../src/livebook/lab';

const module = await WebAssembly.compile(readFileSync('src/wasm/algoglyph_lab.wasm'));
const asked: LabRequest[] = [];
const local = (): LabClient => {
  const lab = labOf(new WebAssembly.Instance(module, {}));
  return { ask: async (r) => { asked.push(r); return lab(r); }, ready: async () => ({ ok: true, result: null }), cancel() {}, close() {}, asked: 0 };
};
beforeAll(() => useLab(local));
beforeEach(() => { asked.length = 0; });
afterAll(() => vi.useRealTimers());

const e = (a: string, ap: string, b: string, bp: string): Edge => ({ from: { node: a, port: ap }, to: { node: b, port: bp } });
const graph = (nodes: GraphDoc['nodes'], edges: Edge[] = []): GraphDoc => ({ schema: SCHEMA, seed: 1, nodes, edges });
const fn = (id: string, state: FunctionState = EXAMPLE) => {
  const d = defOf(REGISTRY, { type: 'function', state })!;
  return { ...instance(REGISTRY, id, 'function'), state, params: Object.fromEntries(d.params.map((p) => [p.key, p.value])) };
};
const src = (example: string, meta: string, body: string, title = 'T') =>
  `//! # ${title}\n//!\n//! s.\nfn example() { #{ ${example} } }\nfn meta() { #{ ${meta} } }\n${body}\n`;
const made = async (source: string): Promise<FunctionState> => {
  trust(trustKey({ backend: 'rhai', source }));
  return { backend: 'rhai', source, contract: await derive('rhai', source) };
};

describe('the contract', () => {
  it('of the example is the one the lab derives from it', async () => {
    expect(await derive('rhai', EXAMPLE.source)).toEqual(EXAMPLE.contract);
    expect(parseState(EXAMPLE)).toBe(EXAMPLE);
  });

  it('gives the node its title, ports and controls, and the bare type without one', () => {
    const d = defOf(REGISTRY, fn('f'))!;
    expect([d.title, d.inputs.map((p) => p.id), d.outputs.map((p) => p.id), d.params.map((p) => p.key)])
      .toEqual(['Envelope', ['x'], ['readouts', 'last', 'y'], ['decay']]);
    expect(defOf(REGISTRY, fn('g'))).toBe(d);
    expect(defOf(REGISTRY, { type: 'function', state: { source: 'x' } })).toBe(REGISTRY.get('function'));
    expect(defOf(REGISTRY, { type: 'function', state: 7 })).toBe(REGISTRY.get('function'));
    expect(defOf(REGISTRY, { type: 'function' })!.title).toBe('Envelope');
    expect(defOf(REGISTRY, { type: 'nothing' })).toBeUndefined();
  });

  it('is refused by name when it came malformed', () => {
    const c = EXAMPLE.contract;
    const port = (over: object, i = 0) => ({ ...c, inputs: c.inputs.map((p, k) => (k === i ? { ...p, ...over } : p)) });
    const out = (over: object) => ({ ...c, outputs: [{ ...c.outputs[0], ...over }] });
    const param = (p: unknown) => ({ ...c, params: [p] });
    const cases: [unknown, RegExp][] = [
      [null, /no contract/], [{ ...c, html: 1 }, /carries html/], [{ ...c, title: '' }, /title and the summary/], [{ ...c, summary: 'x'.repeat(401) }, /title and the summary/],
      [{ ...c, inputs: {} }, /at most 16 inputs/], [{ ...c, outputs: Array(17).fill(c.outputs[1]) }, /at most 16 outputs/], [{ ...c, params: 1 }, /at most 16 params/],
      [{ ...c, inputs: [1] }, /not an object/], [port({ id: 'A' }), /no valid id/], [port({ id: 3 }), /no valid id/], [port({ onclick: 'x' }), /carries onclick/],
      [port({ label: 1 }), /no label/], [port({ from: 1 }), /no label/], [port({ kind: 'record' }), /no known kind/], [port({ kind: 1 }), /no known kind/],
      [port({ unit: '$U' }), /valid unit/], [port({ unit: '' }), /valid unit/], [port({ index: '$I' }), /axis unit/],
      [out({ fields: 'x' }), /lists no fields/], [out({ fields: [1] }), /lists no fields/],
      [{ ...c, inputs: [c.inputs[0], c.inputs[0]] }, /twice/], [{ ...c, params: [c.params[0], c.params[0]] }, /twice/],
      [param(1), /no key or label/], [param({ key: '', label: 'x' }), /no key or label/], [param({ key: 'k', label: 'x', kind: 'z' }), /no known kind/],
      [param({ ...c.params[0], value: 9 }), /valid range/], [param({ ...c.params[0], step: 0 }), /valid range/], [param({ ...c.params[0], min: Infinity }), /valid range/],
      [param({ kind: 'toggle', key: 'k', label: 'x', value: 1 }), /not a switch/],
      [param({ kind: 'select', key: 'k', label: 'x', options: [], value: '' }), /not a choice/], [param({ kind: 'select', key: 'k', label: 'x', options: ['a'], value: 'b' }), /not a choice/],
    ];
    for (const [raw, why] of cases) expect(contractError(raw), JSON.stringify(raw)?.slice(0, 120)).toMatch(why);
    expect(contractError(param({ kind: 'select', key: 'k', label: 'x', options: ['a'], value: 'a' }))).toBe('');
    expect(contractError(param({ kind: 'toggle', key: 'k', label: 'x', value: true }))).toBe('');
  });

  it('is part of a state that is refused when anything else about it is wrong', () => {
    const cases: [unknown, RegExp][] = [
      [null, /carries its source and contract/], [{ ...EXAMPLE, run: 1 }, /carries run/], [{ ...EXAMPLE, backend: 'dll' }, /no backend dll/],
      [{ ...EXAMPLE, backend: 1 }, /no backend 1/], [{ ...EXAMPLE, source: 1 }, /no source/], [{ ...EXAMPLE, source: 'x'.repeat(MAX_SOURCE + 1) }, /over 32768 bytes/],
      [{ ...EXAMPLE, contract: 1 }, /no contract/],
    ];
    for (const [raw, why] of cases) expect(parseState(raw)).toMatch(why);
  });

  it('is not derived for an unknown backend or an oversized source, and says what a source lacks', async () => {
    await expect(derive('dll', '')).rejects.toThrow('no backend dll');
    await expect(derive('rhai', 'x'.repeat(MAX_SOURCE + 1))).rejects.toThrow('over 32768 bytes');
    await expect(derive('rhai', src('s: "a"', '', 'fn run(i) { #{ y: 1 } }'))).rejects.toThrow('field s (string) has no port');
  });
});

describe('a run', () => {
  it('computes from what is connected, keeps the axis and reuses an unchanged block', async () => {
    // a sampled signal's time axis comes out of the block as it went in
    const wired = (await new Runtime(REGISTRY).run(graph([instance(REGISTRY, 'signal', 'signal'), fn('f')], [e('signal', 'signal', 'f', 'x')])))!;
    const env = wired.nodes.get('f')!.outputs.y;
    expect(env.kind === 'series' && [env.values.length, env.index]).toEqual([512, { unit: 's', start: 0, step: 1 / 512 }]);
    const two = graph([fn('a'), fn('b')], [e('a', 'y', 'b', 'x')]);
    const rt = new Runtime(REGISTRY);
    const x = (await rt.run(two))!;
    expect([...x.nodes.values()].map((t) => [t.status, t.reason])).toEqual([['done', ''], ['done', '']]);
    const y = x.nodes.get('a')!.outputs.y;
    expect(y.kind === 'series' && Array.from(y.values)).toEqual([0, 1, 0.8, expect.closeTo(0.64), 1, 0.8]);
    expect(x.nodes.get('a')!.outputs.last).toEqual({ kind: 'scalar', value: 0.8, unit: '1', label: 'Last' });
    expect(x.nodes.get('b')!.outputs.readouts).toEqual({ kind: 'record', rows: [{ label: 'last', value: 0.8, unit: '1' }] });
    expect((await rt.run(two))!.nodes.get('b')!.cached).toBe(true);
    const turned = { ...two, nodes: two.nodes.map((n) => (n.id === 'b' ? { ...n, params: { decay: 0 } } : n)) };
    const z = (await rt.run(turned))!;
    expect([z.nodes.get('a')!.cached, z.nodes.get('b')!.cached]).toEqual([true, false]);
  });

  it('wires a number into a number, with its unit', async () => {
    const volts = await made(src('g: 2.0', 'params: #{ g: #{ unit: "V" } }, outputs: #{ h: #{ unit: "V" } }', 'fn run(i) { #{ h: i.g * 2.0 } }'));
    const hertz = await made(src('g: 2.0', 'params: #{ g: #{ unit: "Hz" } }', 'fn run(i) { #{ h: i.g } }'));
    const doc = graph([fn('a', volts), fn('b', volts), fn('c', hertz)], [e('a', 'h', 'b', 'g')]);
    expect((await new Runtime(REGISTRY).run(doc))!.nodes.get('b')!.outputs.h).toMatchObject({ value: 8, unit: 'V' });
    expect(canConnect(doc, e('a', 'h', 'c', 'g'), REGISTRY)).toMatchObject({ ok: false, reason: expect.stringContaining('value in V where Hz is expected') });
  });

  it('waits for the reader before foreign code, asking the lab nothing', async () => {
    const source = src('n: 1.0', '', 'fn run(i) { #{ m: i.n } }', 'Foreign');
    const contract = await derive('rhai', source);
    asked.length = 0;
    const state = { backend: 'rhai', source, contract };
    const rt = new Runtime(REGISTRY);
    const t = (await rt.run(graph([fn('f', state)])))!.nodes.get('f')!;
    expect([t.status, isTrusted(state), asked.length]).toEqual(['waiting', false, 0]);
    expect(t.reason).toMatch(/allow it to run/);
    trust(trustKey(state));
    expect((await rt.run(graph([fn('f', state)])))!.nodes.get('f')!.status).toBe('done');
    expect(isTrusted({ ...state, source: `${source} ` })).toBe(false);
  });

  it('refuses a contract the source does not have, and a result that breaks the function\'s own check', async () => {
    const lie = structuredClone(EXAMPLE);
    lie.contract.outputs[2].unit = 'V';
    const t = (await new Runtime(REGISTRY).run(graph([fn('f', lie)])))!.nodes.get('f')!;
    expect([t.status, t.reason]).toEqual(['error', expect.stringContaining('is not the one the source has')]);
    const bad = await made(src('n: 1.0', '', 'fn run(i) { #{ m: i.n } } fn check(i, o) { o.m < 2.0 }'));
    const two = await made(src('n: 3.0', '', 'fn run(i) { #{ m: i.n } }'));
    const r = (await new Runtime(REGISTRY).run(graph([fn('a', two), fn('b', bad)], [e('a', 'm', 'b', 'n')])))!.nodes.get('b')!;
    expect(r.reason).toMatch(/own check\(input, output\) refuses/);
  });

  it('hands values over as plain numbers, and refuses a kind that has no wire', () => {
    expect(toWire({ kind: 'series', values: Float64Array.of(1, 2), unit: 'V', index: { unit: 's', start: 3, step: 4 }, label: '' })).toEqual({ values: [1, 2], start: 3, step: 4 });
    expect(() => toWire({ kind: 'record', rows: [] })).toThrow('a record has no wire');
    const [, , y] = EXAMPLE.contract.outputs;
    expect(fromWire(EXAMPLE.contract, y, { values: [1], start: 5, step: 2 })).toMatchObject({ kind: 'series', index: { start: 5, step: 2, unit: 's' }, label: 'Envelope: Envelope' });
  });
});

describe('a changed contract', () => {
  it('keeps the settings it still has, drops what no longer fits, and undo restores it', async () => {
    const store = new FlowStore(REGISTRY, graph([fn('a'), fn('b'), instance(REGISTRY, 'chart', 'chart')], [e('a', 'y', 'b', 'x'), e('b', 'y', 'chart', 'a')]));
    const o = { origin: 'editor' as const, txn: 'code' };
    expect(store.dispatch({ type: 'param.set', node: 'a', key: 'decay', value: 0.5 }, o).ok).toBe(true);
    const next = await made(EXAMPLE.source.replace('label: "Envelope", index', 'unit: "V", index'));
    expect(store.dispatch({ type: 'node.redefine', id: 'a', state: next }, { origin: 'editor' })).toMatchObject({ ok: true, dropped: ['a.y>b.x'] });
    expect(store.graph.nodes[0].params).toEqual({ decay: 0.5 });
    expect(store.graph.edges.map(edgeKey)).toEqual(['b.y>chart.a']);
    store.undo();
    expect(store.graph.edges.length).toBe(2);
    const narrow = await made(EXAMPLE.source.replace('max: 1.0', 'max: 0.4').replace('decay: 0.8', 'decay: 0.1'));
    expect(store.dispatch({ type: 'node.redefine', id: 'a', state: narrow }, { origin: 'editor' })).toEqual({ ok: true, revision: expect.any(Number) });
    expect(store.graph.nodes[0].params).toEqual({ decay: 0.1 });
  });

  it('is refused for a node that has none, an unknown node and a malformed state, changing nothing', () => {
    const store = new FlowStore(REGISTRY, graph([fn('a'), instance(REGISTRY, 'keys', 'keys')]));
    const go = (id: string, state: unknown) => store.dispatch({ type: 'node.redefine', id, state }, { origin: 'editor' });
    expect(go('keys', EXAMPLE)).toMatchObject({ ok: false, reason: expect.stringContaining('no contract of its own') });
    expect(go('zz', EXAMPLE)).toEqual({ ok: false, reason: 'no node zz' });
    expect(go('a', { ...EXAMPLE, contract: 1 })).toEqual({ ok: false, reason: 'the block carries no contract' });
    expect(store.revision).toBe(0);
    const alien = new FlowStore(new Map(REGISTRY), graph([fn('a')]));
    (alien.reg as Map<string, unknown>).delete('function');
    expect(alien.dispatch({ type: 'node.redefine', id: 'a', state: EXAMPLE }, { origin: 'editor' })).toMatchObject({ ok: false, reason: 'a has no contract of its own' });
  });

  it('leaves a valid graph with no connection of its own making, whatever the graph was (the Lean theorems)', () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const port = (id: string, unit: string) => ({ id, label: id, type: { kind: 'scalar' as const, unit } });
    const node = (type: string, a: string, b: string): NodeDef => ({ type, title: type, category: 'processor', summary: '', params: [], inputs: [port('p', a), port('q', b)], outputs: [port('r', a), port('s', b)], run: () => ({}) });
    const reg = registry([node('u', 'V', 's'), node('v', 's', 'V'), node('w', '$U', '$U')]);
    for (let i = 0; i < 200; i++) {
      const nodes = Array.from({ length: 5 }, (_, k) => ({ id: `n${k}`, type: 'uvw'[rnd(3)], params: {}, at: [0, 0] as [number, number] }));
      const doc = graph(nodes, Array.from({ length: 8 }, () => e(`n${rnd(5)}`, 'rs'[rnd(2)], `n${rnd(5)}`, 'pq'[rnd(2)])));
      const out = connectable(doc, reg);
      expect(check(out, reg).errors).toEqual([]);
      let at = -1;
      for (const x of out.edges) { at = doc.edges.indexOf(x, at + 1); expect(at).toBeGreaterThanOrEqual(0); }
      expect(connectable(out, reg).edges).toEqual(out.edges);
      for (const x of doc.edges) if (!out.edges.includes(x)) expect(canConnect(out, x, reg).ok).toBe(false);
    }
  });

  it('keeps every connection of a graph that is still valid, in any order, and tries again one that a later one lets in', () => {
    const port = (id: string, unit: string) => ({ id, label: id, type: { kind: 'scalar' as const, unit } });
    const plain = (type: string, more: Partial<NodeDef>): NodeDef => ({ type, title: type, category: 'processor', summary: '', params: [], inputs: [], outputs: [], run: () => ({}), ...more });
    // the relay gives volts until something feeds it, and then what feeds it
    const reg = registry([
      plain('second', { outputs: [port('r', 's')] }),
      plain('relay', { inputs: [port('p', 's')], outputs: [port('r', 'V')], infer: ({ inputs }): Record<string, PortType> => (inputs.p ? { r: inputs.p } : {}) }),
      plain('takes', { inputs: [port('x', 's'), port('y', 'V')] }),
    ]);
    const nodes = [['a', 'second'], ['b', 'relay'], ['c', 'takes']].map(([id, type]) => ({ id, type, params: {}, at: [0, 0] as [number, number] }));
    const [first, later, never] = [e('b', 'r', 'c', 'x'), e('a', 'r', 'b', 'p'), e('a', 'r', 'c', 'y')];
    expect(canConnect(graph(nodes), first, reg).ok).toBe(false);
    for (const edges of [[first, later], [later, first]]) expect(connectable(graph(nodes, edges), reg).edges).toEqual(edges);
    // one that no graph accepts beside them: the others stay, in the document's order
    expect(connectable(graph(nodes, [never, first, later]), reg).edges).toEqual([first, later]);
  });

  it('keeps what fits beside a node that is wrong by itself', () => {
    const nodes = [fn('a'), fn('b'), { ...fn('zz'), type: 'gone' }];
    const doc = graph(nodes, [e('a', 'y', 'b', 'x'), e('b', 'y', 'b', 'x')]);
    expect(connectable(doc, REGISTRY).edges.map(edgeKey)).toEqual(['a.y>b.x']);
  });
});

describe('a block travels', () => {
  const doc = () => graph([{ ...fn('a'), params: { decay: 0.25 } }, fn('b')], [e('a', 'y', 'b', 'x')]);

  it('in a file and in a link of either form, whole', () => {
    const file = parseGraph(serialiseGraph(doc()), REGISTRY);
    expect(file).toMatchObject({ ok: true, doc: { nodes: [{ params: { decay: 0.25 }, state: EXAMPLE }, {}] } });
    for (const defaults of ['explicit', 'pinned'] as const) {
      const r = decodeLink(encodeLink(doc(), REGISTRY, { defaults }).query, REGISTRY);
      expect(r.ok && [r.doc.nodes.map((n) => n.params), r.doc.edges.length, executionHash(r.doc, REGISTRY)]).toEqual([[{ decay: 0.25 }, { decay: 0.8 }], 1, executionHash(doc(), REGISTRY)]);
    }
    const r = decodeLink(`${encodeLink(doc(), REGISTRY).query}&set.a.decay=0.75`, REGISTRY);
    expect(r.ok && r.doc.nodes[0].params).toEqual({ decay: 0.75 });
  });

  it('and is refused with a state, a parameter or a port its contract does not have', () => {
    const with_ = (f: (d: any) => void) => { const d = JSON.parse(serialiseGraph(doc())); f(d); const r = parseGraph(JSON.stringify(d), REGISTRY); return r.ok ? '' : r.errors.join('; '); };
    expect(with_((d) => { d.nodes[0].state.backend = 'dll'; })).toContain('a: this build has no backend dll');
    expect(with_((d) => { d.nodes[0].params.gain = 1; })).toContain('has no parameter gain');
    expect(with_((d) => { d.nodes[0].params.decay = 5; })).toContain('outside 0');
    expect(with_((d) => { d.edges[0].from.port = 'z'; })).toContain('has no output z');
    expect(with_((d) => { delete d.nodes[0].state; })).toBe('');
  });
});

describe('a link of the first release', () => {
  it('still runs: its contract is the one its source is derived to today', async () => {
    const { links } = JSON.parse(readFileSync('test/fixtures/flow/v2-links.json', 'utf8')) as { links: { preset: string; query: string }[] };
    const r = decodeLink(links.find((l) => l.preset === 'function')!.query, REGISTRY);
    if (!r.ok) throw new Error(r.errors.join('; '));
    const state = r.doc.nodes.find((n) => n.type === 'function')!.state as FunctionState;
    trust(trustKey(state));
    const x = (await new Runtime(REGISTRY).run(r.doc))!;
    expect([...x.nodes.values()].map((t) => t.status)).toEqual(['done', 'done', 'done', 'done']);
  });
});

describe('any backend', () => {
  it('is a block by its two functions alone', async () => {
    const contract: Contract = { ...EXAMPLE.contract, title: 'Remote', params: [] };
    BACKENDS.set('fake', { id: 'fake', title: 'Fake', describe: async () => contract, run: async (_s, _p, inputs) => ({ readouts: [], last: Object.keys(inputs).length, y: inputs.x ?? 0 }) });
    try {
      const state = { backend: 'fake', source: 'https://example.org/f', contract: await derive('fake', 'https://example.org/f') };
      const doc = graph([fn('a'), fn('f', state)], [e('a', 'y', 'f', 'x')]);
      expect((await new Runtime(REGISTRY).run(doc))!.nodes.get('f')!.status).toBe('waiting');
      trust(trustKey(state));
      const t = (await new Runtime(REGISTRY).run(doc))!.nodes.get('f')!;
      expect([t.status, t.outputs.last]).toEqual(['done', { kind: 'scalar', value: 1, unit: '1', label: 'Last' }]);
      expect(isTrusted({ ...state, backend: 'rhai' })).toBe(false);
    } finally { BACKENDS.delete('fake'); }
  });
});

describe('the lanes', () => {
  type Answer = (env: Envelope<unknown>) => void;
  const cancelled: Envelope<unknown> = { ok: false, error: { code: 'cancelled', reason: 'cancelled', field: null, message: 'cancelled' } };
  function scripted() {
    const waiting: Answer[] = [];
    let cancels = 0;
    const client: LabClient = {
      ask: () => new Promise((r) => { waiting.push(r); }), ready: async () => cancelled, asked: 0, close() {},
      cancel() { cancels++; for (const r of waiting.splice(0)) r(cancelled); },
    };
    useLab(() => client);
    return { waiting, get cancels() { return cancels; } };
  }
  const settle = () => vi.advanceTimersByTimeAsync(0);

  it('end a superseded run after its grace, and ask again what was queued behind it', async () => {
    vi.useFakeTimers();
    const s = scripted();
    const old = new AbortController();
    const first = ask('functions', { op: 'views', value: 1 }, old.signal).catch((x: Error) => x.message);
    const second = ask('functions', { op: 'views', value: 2 });
    await settle();
    old.abort();
    await vi.advanceTimersByTimeAsync(GRACE - 1);
    expect(s.cancels).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect([s.cancels, await first, s.waiting.length]).toEqual([1, 'cancelled', 1]);
    s.waiting[0]({ ok: true, result: 'again' });
    expect(await second).toBe('again');
    await expect(ask('functions', { op: 'manifest' }, old.signal)).rejects.toThrow('superseded');
    vi.useRealTimers();
  });

  it('let a run that answers within its grace be, name a refused field, and give up after a few cancellations', async () => {
    vi.useFakeTimers();
    const s = scripted();
    const c = new AbortController();
    const quick = ask('packages', { op: 'manifest' }, c.signal);
    await settle();
    c.abort();
    s.waiting.splice(0)[0]({ ok: true, result: 1 });
    expect(await quick).toBe(1);
    await vi.advanceTimersByTimeAsync(GRACE * 2);
    expect(s.cancels).toBe(0);
    const named = ask('packages', { op: 'manifest' }).catch((x: Error) => x.message);
    s.waiting.splice(0)[0]({ ok: false, error: { code: 'invalid_input', reason: 'r', field: 'n', message: 'no' } });
    expect(await named).toBe('n: no');
    const lost = ask('packages', { op: 'manifest' }).catch((x: Error) => x.message);
    for (let i = 0; i < 4; i++) { await settle(); s.waiting.splice(0)[0](cancelled); }
    expect(await lost).toBe('cancelled');
    const raw = envelope('packages', { op: 'manifest' });
    s.waiting.splice(0)[0](cancelled);
    expect(await raw).toEqual(cancelled);
    vi.useRealTimers();
  });

  it('say so where there is no worker', async () => {
    vi.resetModules();
    const fresh = await import('../src/flow/lab');
    await expect(fresh.ask('functions', { op: 'manifest' })).rejects.toThrow('this environment has none');
    expect(() => fresh.envelope('functions', { op: 'manifest' })).toThrow('this environment has none');
    useLab(local);
    await expect(envelope('functions', { op: 'views', value: 1 })).resolves.toMatchObject({ ok: true });
  });
});
