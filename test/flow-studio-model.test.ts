// What the flow studio's panes show (src/flow/studio-model.ts), checked against the registry and
// the runtime they are derived from: the library is the registry, grouped and searched; a field
// is its parameter's declaration; a port row is the graph's edge; a log line is the runtime's trace.
import { describe, expect, it } from 'vitest';
import { entry } from '../src/core/catalogue';
import type { ParamDef } from '../src/core/plate';
import { check, type GraphDoc } from '../src/flow/graph';
import { registry, type AnyNodeDef } from '../src/flow/node';
import { REGISTRY } from '../src/flow/nodes';
import { PRESETS } from '../src/flow/presets';
import { KINDS, show, type PortType } from '../src/flow/types';
import { Runtime, type Execution, type NodeTrace } from '../src/flow/runtime';
import {
  counts, docSummary, entryOf, field, fields, glyphOf, GROUPS, isUnit, library, linkQuery, minimapBox, ports, runLines, signature, subtitle, timeline,
  typeSystem,
} from '../src/flow/studio-model';

const titleOf = (id: string) => entry(id)?.title;
const preset = (id: string) => PRESETS.find((p) => p.id === id)!.build(REGISTRY);
const def = (over: Partial<AnyNodeDef>): AnyNodeDef => ({
  type: 'x', title: 'X', summary: '', category: 'processor', inputs: [], outputs: [], params: [], run: () => ({}), ...over,
} as AnyNodeDef);
const derived = [...REGISTRY.values()].find((d) => d.origin)!;

describe('the library is the registry', () => {
  it('lists every node once, in a group per category, in the registry order', () => {
    const lib = library(REGISTRY, '', [], titleOf);
    expect(lib.total).toBe(REGISTRY.size);
    expect(lib.shown).toBe(REGISTRY.size);
    expect(lib.groups.map((g) => g.category)).toEqual(GROUPS.map((g) => g.category));
    for (const g of lib.groups) {
      expect(g.items.map((i) => i.type)).toEqual([...REGISTRY.values()].filter((d) => d.category === g.category).map((d) => d.type));
    }
    expect(new Set([...REGISTRY.values()].map((d) => d.category))).toEqual(new Set(GROUPS.map((g) => g.category)));
    expect(lib.favorites).toEqual([]);
  });

  it('counts the kernels a derived node runs and none for a declared one', () => {
    const items = library(REGISTRY).groups.flatMap((g) => g.items);
    for (const it of items) expect(it.kernels).toBe(REGISTRY.get(it.type)!.origin?.entries.length ?? 0);
    expect(items.some((i) => i.kernels > 0)).toBe(true);
  });

  it('keeps every word of a search, accents and case aside', () => {
    const lib = library(REGISTRY, 'POLYNÓMIAL   squares', [], titleOf);
    expect(lib.groups.flatMap((g) => g.items).map((i) => i.type)).toEqual(['fit']);
    expect(lib.shown).toBe(1);
    expect(library(REGISTRY, 'no such block anywhere').shown).toBe(0);
  });

  it('finds a derived node by the title of a kernel it runs, and says which', () => {
    const kernel = derived.origin!.entries.map((id) => titleOf(id) ?? id).find((t) => !`${derived.title} ${derived.summary} ${derived.type}`.toLowerCase().includes(t.toLowerCase()))!;
    const hit = library(REGISTRY, kernel, [], titleOf).groups.flatMap((g) => g.items).find((i) => i.type === derived.type)!;
    expect(hit.match).toBe(kernel);
    // without titles, a kernel is found by its id
    const id = derived.origin!.entries[0];
    expect(library(REGISTRY, id).groups.flatMap((g) => g.items).find((i) => i.type === derived.type)?.match).toBe(id);
  });

  it('lists favourites first, in the reader\'s order, and drops a type the registry lacks', () => {
    const lib = library(REGISTRY, '', ['fit', 'gone', 'keys']);
    expect(lib.favorites.map((i) => i.type)).toEqual(['fit', 'keys']);
    expect(lib.groups.flatMap((g) => g.items).filter((i) => i.favorite).map((i) => i.type).sort()).toEqual(['fit', 'keys']);
    expect(lib.shown).toBe(REGISTRY.size);
  });
});

describe('a tile\'s glyph', () => {
  it('is a view\'s kind, else its first output\'s kind, else a plain node', () => {
    expect(glyphOf(def({ view: 'scatter' }))).toBe('scatter');
    expect(glyphOf(def({ outputs: [{ id: 'o', label: 'O', type: { kind: 'record' } }] }))).toBe('record');
    expect(glyphOf(def({}))).toBe('node');
    for (const d of REGISTRY.values()) expect(glyphOf(d)).toBe(d.view ?? d.outputs[0]?.type.kind ?? 'node');
  });
});

describe('a field is its parameter\'s declaration', () => {
  const range: ParamDef = { kind: 'range', key: 'f', label: 'Frequency', min: 1, max: 100, step: 0.5, value: 10, hint: 'Hz' };

  it('reads a unit from a one-word hint and a sentence as prose', () => {
    expect(isUnit('Hz')).toBe(true);
    expect(isUnit('%')).toBe(true);
    expect(isUnit('the window length')).toBe(false);
    expect(isUnit(undefined)).toBe(false);
    expect(field(range, {})).toEqual({ key: 'f', label: 'Frequency', kind: 'number', value: 10, unit: 'Hz', hint: '', min: 1, max: 100, step: 0.5, shown: true });
    const prose = field({ ...range, hint: 'how often it turns', log: true }, { f: 25 });
    expect(prose).toMatchObject({ unit: '', hint: 'how often it turns', value: 25, log: true });
  });

  it('copies a select\'s options and a toggle\'s value, and hides what the mode does not use', () => {
    const sel: ParamDef = { kind: 'select', key: 'm', label: 'Mode', value: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], hint: 'Hz' };
    const f = field(sel, { m: 'b' });
    expect(f).toMatchObject({ kind: 'select', value: 'b', unit: '', hint: 'Hz', options: sel.options });
    expect(f.options).not.toBe(sel.options);
    const tog: ParamDef = { kind: 'toggle', key: 't', label: 'On', value: false, when: { key: 'm', values: ['b'] } };
    expect(field(tog, { m: 'a' })).toMatchObject({ kind: 'toggle', value: false, shown: false });
    expect(field(tog, { m: 'b', t: true })).toMatchObject({ value: true, shown: true });
  });

  it('gives every node of the registry one field per parameter, in its order', () => {
    for (const d of REGISTRY.values()) {
      const params = Object.fromEntries(d.params.map((p) => [p.key, p.value]));
      expect(fields(d, params).map((f) => [f.key, f.kind])).toEqual(d.params.map((p) => [p.key, p.kind === 'range' ? 'number' : p.kind]));
    }
  });
});

describe('the inspector\'s I/O rows are the graph\'s edges', () => {
  it('names each port\'s peers and its resolved type', () => {
    const doc = preset('fit');
    const types = check(doc, REGISTRY).types;
    for (const n of doc.nodes) {
      const d = REGISTRY.get(n.type)!;
      const rows = ports(doc, d, n.id, types.get(n.id));
      expect(rows.length).toBe(d.inputs.length + d.outputs.length);
      for (const r of rows) {
        const edges = doc.edges.filter((e) => (r.dir === 'in' ? e.to.node === n.id && e.to.port === r.id : e.from.node === n.id && e.from.port === r.id));
        expect(r.peers).toEqual(edges.map((e) => (r.dir === 'in' ? `${e.from.node}.${e.from.port}` : `${e.to.node}.${e.to.port}`)));
      }
    }
    const d = REGISTRY.get('fit')!;
    expect(ports({ ...doc, edges: [] }, d, 'missing').every((r) => r.peers.length === 0)).toBe(true);
  });
});

describe('a card\'s subtitle and its entry', () => {
  it('is the kernel a derived node runs', () => {
    const k = derived.origin!.entries[0];
    const params = { [derived.origin!.param]: k };
    expect(subtitle(derived, params, titleOf)).toBe(titleOf(k));
    expect(subtitle(derived, params)).toBe(k);
    expect(entryOf(derived, params)).toBe(k);
  });

  it('is the entry a declared node runs, else the type it carries', () => {
    const fit = REGISTRY.get('fit')!;
    expect(subtitle(fit, {}, titleOf)).toBe(titleOf('least-squares'));
    expect(subtitle(fit, {})).toBe('least-squares');
    expect(entryOf(fit, {})).toBe('least-squares');
    const sink = def({ inputs: [{ id: 'in', label: 'In', type: { kind: 'record' } }] });
    expect(subtitle(sink, {})).toBe(show({ kind: 'record' }));
    expect(subtitle(def({ outputs: [{ id: 'o', label: 'O', type: { kind: 'record' } }] }), {})).toBe(show({ kind: 'record' }));
    expect(subtitle(def({ type: 'bare' }), {})).toBe('bare');
    expect(entryOf(def({}), {})).toBeUndefined();
  });
});

describe('the log is the runtime\'s trace', () => {
  it('says each node of a real run in execution order, then the counts', async () => {
    const doc = preset('fit');
    const rt = new Runtime(REGISTRY);
    const x = (await rt.run(doc))!;
    const lines = runLines(x, 3, 12.345);
    expect(lines[0]).toEqual({ level: 'info', text: `Revision 3: ${x.nodes.size} node(s) in order ${x.order.join(' → ')}` });
    expect(lines.slice(1, -1).map((l) => l.node)).toEqual(x.order);
    for (const l of lines.slice(1, -1)) expect(l.text).toMatch(new RegExp(`^${l.node} ran in \\d+\\.\\d+ ms`));
    const c = counts(x);
    expect(c).toEqual({ ran: x.nodes.size, reused: 0, waiting: 0, failed: 0, total: x.nodes.size });
    expect(lines.at(-1)).toEqual({ level: 'ok', text: `Run of revision 3: ${c.ran} ran, 0 reused in 12.3 ms` });
    // a second run with nothing changed reuses every node
    const again = runLines((await rt.run(doc))!, 4, 1.5);
    expect(again.slice(1, -1).every((l) => l.level === 'reused' && / reused: nothing it reads changed$/.test(l.text))).toBe(true);
    expect(again.at(-1)!.text).toBe(`Run of revision 4: 0 ran, ${x.nodes.size} reused in 1.50 ms`);
  });

  it('says a waiting, blocked or failed node with its reason, and a refused graph with its errors', () => {
    const t = (id: string, status: NodeTrace['status'], reason = '', ms = 0): NodeTrace => ({ id, status, reason, cached: false, ms, outputs: {}, fingerprint: '' });
    const x: Execution = {
      ok: true, errors: [], order: ['a', 'b', 'c', 'd'],
      nodes: new Map([['a', t('a', 'done', 'ran without its optional input', 2)], ['b', t('b', 'waiting', 'no table attached')], ['c', t('c', 'blocked', 'a fails')], ['d', t('d', 'error', 'singular')]]),
    };
    const lines = runLines(x, 7, 0.5);
    expect(lines.map((l) => [l.level, l.text])).toEqual([
      ['info', 'Revision 7: 4 node(s) in order a → b → c → d'],
      ['ok', 'a ran in 2.00 ms (ran without its optional input)'],
      ['wait', 'b waiting: no table attached'],
      ['wait', 'c blocked: a fails'],
      ['error', 'd failed: singular'],
      ['error', 'Run of revision 7: 1 ran, 0 reused, 2 waiting, 1 failed in 0.50 ms'],
    ]);
    const waitOnly: Execution = { ...x, order: ['b'], nodes: new Map([['b', t('b', 'waiting', 'later')]]) };
    expect(runLines(waitOnly, 8, 0).at(-1)).toEqual({ level: 'wait', text: 'Run of revision 8: 0 ran, 0 reused, 1 waiting in 0.00 ms' });
    const refused: Execution = { ok: false, errors: [{ code: 'cycle', message: 'a cycle', node: 'a' }, { code: 'cycle', message: 'no node' }] as Execution['errors'], order: [], nodes: new Map() };
    expect(runLines(refused, 9, 0)).toEqual([
      { level: 'error', text: 'Revision 9 refused by the validator' },
      { level: 'error', text: 'a cycle', node: 'a' },
      { level: 'error', text: 'no node' },
    ]);
  });
});

describe('the runtime\'s Run', () => {
  it('forgets every reused result, so every node executes again', async () => {
    const doc: GraphDoc = preset('fit');
    const rt = new Runtime(REGISTRY);
    await rt.run(doc);
    expect(counts((await rt.run(doc))!).reused).toBe(doc.nodes.length);
    rt.clear();
    const c = counts((await rt.run(doc))!);
    expect(c.ran).toBe(doc.nodes.length);
    expect(c.reused).toBe(0);
  });
});

describe('the minimap frame', () => {
  it('holds every card and the visible part of the canvas', () => {
    expect(minimapBox([{ at: [100, 50], w: 200, h: 100 }, { at: [400, 300], w: 200, h: 100 }], { x: 0, y: 0, w: 300, h: 200 }))
      .toEqual({ x: 0, y: 0, w: 600, h: 400 });
    expect(minimapBox([], { x: 5, y: 5, w: 0, h: 0 })).toEqual({ x: 5, y: 5, w: 1, h: 1 });
  });

  it('a registry of one node is a library of one', () => {
    const one = registry([def({ type: 'solo', category: 'sink', view: 'readout' })]);
    const lib = library(one);
    expect(lib.groups.map((g) => g.items.length)).toEqual([0, 0, 1]);
    expect(lib.groups[2].items[0]).toMatchObject({ type: 'solo', glyph: 'readout', kernels: 0, favorite: false });
  });
});

describe('a restored link, previewed', () => {
  it('reads the query of a link pasted whole or as its query, and nothing else', () => {
    expect(linkQuery('  https://example.org/algoglyph/#/flow?g=ag2.j.x&seed=1 ')).toBe('g=ag2.j.x&seed=1');
    expect(linkQuery('?g=ag2.j.x')).toBe('g=ag2.j.x');
    expect(linkQuery('g=ag1.abc')).toBe('g=ag1.abc');
    expect(linkQuery('https://example.org/#/p/quicksort')).toBeNull();
    expect(linkQuery('')).toBeNull();
  });

  it('counts the nodes, edges, ports and parameters the registry gives the document', () => {
    const doc = preset('fit');
    const s = docSummary(doc, REGISTRY);
    const defs = doc.nodes.map((n) => REGISTRY.get(n.type)!);
    expect(s).toEqual({
      nodes: doc.nodes.length, edges: doc.edges.length,
      ports: defs.reduce((a, d) => a + d.inputs.length + d.outputs.length, 0),
      params: defs.reduce((a, d) => a + d.params.length, 0),
      titles: doc.nodes.map((n, i) => `${defs[i].title} (${n.id})`),
    });
    const odd = docSummary({ ...doc, nodes: [{ ...doc.nodes[0], type: 'gone' }] }, REGISTRY);
    expect(odd).toMatchObject({ nodes: 1, ports: 0, params: 0, titles: [`gone (${doc.nodes[0].id})`] });
  });
});

describe('the run timeline', () => {
  it('lays each node after the ones before it, a reused node taking no time', () => {
    const t = (id: string, ms: number, cached = false, status: NodeTrace['status'] = 'done', reason = ''): NodeTrace => ({ id, status, reason, cached, ms, outputs: {}, fingerprint: '' });
    const x: Execution = { ok: true, errors: [], order: ['a', 'b', 'gone', 'c'], nodes: new Map([['a', t('a', 2)], ['b', t('b', 5, true)], ['c', t('c', 3, false, 'error', 'singular')]]) };
    expect(timeline(x)).toEqual({
      total: 5,
      rows: [
        { id: 'a', status: 'done', cached: false, ms: 2, start: 0, reason: '' },
        { id: 'b', status: 'done', cached: true, ms: 0, start: 2, reason: '' },
        { id: 'c', status: 'error', cached: false, ms: 3, start: 2, reason: 'singular' },
      ],
    });
  });

  it('follows a real run in its execution order', async () => {
    const x = (await new Runtime(REGISTRY).run(preset('fit')))!;
    const tl = timeline(x);
    expect(tl.rows.map((r) => r.id)).toEqual(x.order);
    expect(tl.total).toBeCloseTo([...x.nodes.values()].reduce((a, n) => a + n.ms, 0), 9);
  });
});

describe('flow studio model: types and components (ref-06)', () => {
  it('lists every kind a port carries, with the blocks that make it and take it', () => {
    const rows = typeSystem(REGISTRY);
    expect(rows.map((r) => r.kind)).toEqual(Object.keys(KINDS));
    const defs = [...REGISTRY.values()];
    for (const r of rows) {
      expect(r.title).toBe(KINDS[r.kind].title);
      expect(r.makes).toEqual(defs.filter((d) => d.outputs.some((p) => p.type.kind === r.kind)).map((d) => d.type));
      expect(r.takes).toEqual(defs.filter((d) => d.inputs.some((p) => p.type.kind === r.kind)).map((d) => d.type));
    }
    // every port of every block is listed under its kind
    const listed = rows.reduce((a, r) => a + r.makes.length + r.takes.length, 0);
    expect(listed).toBeGreaterThan(0);
    // a search narrows the blocks, not the kinds
    const fit = typeSystem(REGISTRY, 'fit');
    expect(fit.map((r) => r.kind)).toEqual(Object.keys(KINDS));
    expect(fit.flatMap((r) => [...r.makes, ...r.takes]).every((t) => t.includes('fit') || REGISTRY.get(t)!.title.toLowerCase().includes('fit'))).toBe(true);
  });

  it('names each kind by the title show() writes for its ports', () => {
    const sample: Record<PortType['kind'], PortType> = {
      series: { kind: 'series', unit: 'm', index: 's' }, points: { kind: 'points', x: 'm', y: 'm' }, table: { kind: 'table' }, record: { kind: 'record' }, scalar: { kind: 'scalar', unit: 'V' },
    };
    for (const [kind, t] of Object.entries(sample)) expect(show(t).startsWith(KINDS[kind as PortType['kind']].title)).toBe(true);
  });

  it('prints a block\'s type schema, with the types the graph resolved', () => {
    const fit = REGISTRY.get('fit')!;
    const lines = signature(fit);
    expect(lines[0]).toBe('fit');
    expect(lines[1]).toBe(`  inputs : (${fit.inputs.map((p) => `${p.id}: ${show(p.type)}`).join(', ')})`);
    expect(lines[2]).toBe(`  outputs: (${fit.outputs.map((p) => `${p.id}: ${show(p.type)}`).join(', ')})`);
    expect(lines[3]).toBe(`  params : ${fit.params.map((p) => p.key).join(', ')}`);
    const doc = preset('fit');
    const types = check(doc, REGISTRY).types.get('fit')!;
    expect(signature(fit, types)[2]).toBe(`  outputs: (${fit.outputs.map((p) => `${p.id}: ${show(types[p.id] ?? p.type)}`).join(', ')})`);
    expect(signature(def({ type: 'bare' }))).toEqual(['bare', '  inputs : ()', '  outputs: ()']);
  });
});
