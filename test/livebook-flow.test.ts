// Flow cells and the package preview (ADR 0043): a cell names a workflow by id and digest, runs it in
// the studio's own runtime, refuses any other workflow in its place, and an exported document
// carries what its cells name.
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { labFrom } from '../src/flow/cli';
import { trustKey, type FunctionState } from '../src/flow/function';
import { REGISTRY } from '../src/flow/nodes';
import { encodeLink } from '../src/flow/link';
import { instance, layout, preset } from '../src/flow/presets';
import { book } from '../src/livebook/books';
import { addFlow, flowRef, flowRefs, type FlowRef } from '../src/livebook/flow';
import { digestOfFlow, flowRuntime, linkedFlow, resolveFlow, runFlow, startingFlows, studioHref, withFlows, type FlowValue } from '../src/livebook/flow-run';
import { cells, parse, serialize, type Doc } from '../src/livebook/format';
import { graph } from '../src/livebook/graph';
import { Session, type Manifest } from '../src/livebook/session';
import { memoryCache } from '../src/livebook/store';
import { LAB_DIGEST, manifest, testClient } from './support/lab';

const M: Manifest = await manifest();
const BOOK = book('count-a-sort')!;
const start = (id: string): FlowRef => { const f = startingFlows().find((x) => x.flow === id)!; return { flow: f.flow, digest: f.digest }; };
const SORT = start('sorting');
const other = `sha256:${'0'.repeat(64)}`;
/** A workflow of the reader's own: the sorting graph with 16 keys through heapsort. */
const own = (() => {
  const d = structuredClone(preset('sorting')!.build(REGISTRY));
  d.nodes.find((n) => n.id === 'keys')!.params.n = 16;
  d.nodes.find((n) => n.id === 'sort')!.params.kernel = 'heapsort';
  return d;
})();
const session = (doc: Doc, more: object = {}) => new Session(doc, {
  lab: () => testClient(), manifest: structuredClone(M), labDigest: LAB_DIGEST, trusted: true, ...more,
});
const doc = (source: string, bind = ''): Doc => parse(`<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"t","kind":"livebook"} -->\n\n# T\n\n## S\n\n`
  + `<!-- algoglyph:{"cell":"n","kind":"input"} -->\n\n\`\`\`json\n{"n": 24}\n\`\`\`\n\n<!-- algoglyph:{"cell":"f","kind":"flow"${bind}} -->\n\n\`\`\`json\n${source}\n\`\`\`\n`);

describe('a flow reference', () => {
  it('is an id and a digest, and anything else says why not', () => {
    expect(flowRef(JSON.stringify(SORT))).toEqual(SORT);
    expect(flowRef('{')).toMatch(/not JSON/);
    expect(flowRef('null')).toMatch(/names no workflow/);
    expect(flowRef('{"flow":"No Id"}')).toMatch(/names no workflow/);
    expect(flowRef('{"flow":"a","digest":"sha256:12"}')).toMatch(/names no digest/);
  });

  it('is a diagnostic of the graph when it is none, and so is a binding that names no parameter path', () => {
    expect(graph(doc('{"flow":"sorting"}')).diags).toEqual([{ cell: 'f', message: expect.stringMatching(/names no digest/) }]);
    expect(graph(doc(JSON.stringify(SORT), ',"bind":{"keys":"n.n"}')).diags[0].message).toMatch(/identifier paths only/);
    const g = graph(doc(JSON.stringify(SORT), ',"bind":{"keys.n":"n.n"}'));
    expect(g.diags).toEqual([]);
    expect(g.nodes.get('f')!.deps).toEqual(['n']);
  });

  it('is found by its digest in the document, then by its id among the starting graphs', () => {
    expect(resolveFlow(SORT, undefined).ok).toBe(true);
    expect(resolveFlow({ ...SORT, digest: other }, undefined)).toMatchObject({ ok: false, reason: 'flow_digest' });
    expect(resolveFlow({ flow: 'mine', digest: other }, {})).toMatchObject({ ok: false, reason: 'unknown_flow' });
    const mine = { flow: 'mine', digest: digestOfFlow(own) };
    const link = encodeLink(own, REGISTRY).query;
    expect(resolveFlow(mine, { [mine.digest]: link }).ok).toBe(true);
    // another workflow under this one's digest, and a damaged link
    expect(resolveFlow(SORT, { [SORT.digest]: link })).toMatchObject({ ok: false, reason: 'flow_digest' });
    expect(resolveFlow(SORT, { [SORT.digest]: 'g=ag2.j.!!' })).toMatchObject({ ok: false, reason: 'bad_flow' });
    expect(studioHref(mine, { [mine.digest]: link })).toBe(`#/flow?${link}`);
    expect(studioHref(mine, {})).toBeNull();
  });

  it('comes from a studio link, whole or as its query, and other text is refused', () => {
    const { query } = encodeLink(own, REGISTRY);
    expect(linkedFlow(` https://example.org/#/flow?${query} `)).toEqual({ ok: true, digest: digestOfFlow(own), link: query });
    expect(linkedFlow('https://example.org/')).toMatchObject({ ok: false, message: expect.stringMatching(/not a link/) });
    expect(linkedFlow('g=ag2.j.!!').ok).toBe(false);
  });
});

describe('a document with flow cells', () => {
  it('gets a cell in its last ordinary section, a free id, and the workflow of a link', () => {
    const a = addFlow(BOOK.doc, SORT);
    expect(a.id).toBe('sorting_2');
    expect(a.doc.sections.at(-1)!.blocks.at(-1)).toMatchObject({ kind: 'flow', id: 'sorting_2' });
    expect(a.doc.flows).toBeUndefined();
    const empty = { ...BOOK.doc, sections: [] };
    const b = addFlow(empty, { flow: '3-way', digest: other }, 'g=x');
    expect(b.id).toBe('flow_3_way');
    expect(b.doc.sections.map((s) => s.title)).toEqual(['Workflow']);
    expect(b.doc.flows).toEqual({ [other]: 'g=x' });
    expect(empty.sections).toEqual([]);
  });

  it('exports the workflows its cells name and no other, and reads them back', () => {
    const mine = { flow: 'mine', digest: digestOfFlow(own) };
    const { doc: d } = addFlow(addFlow(BOOK.doc, mine, encodeLink(own, REGISTRY).query).doc, { flow: 'gone', digest: other });
    const out = withFlows({ ...d, flows: { ...d.flows, [`sha256:${'1'.repeat(64)}`]: 'g=unused' } });
    expect(Object.keys(out.flows!).sort()).toEqual([SORT.digest, mine.digest].sort());
    const text = serialize(out);
    expect(text).toContain('<!-- algoglyph:flows');
    expect(parse(text)).toEqual(out);
    expect(serialize(parse(text))).toBe(text);
    expect(flowRefs(parse(text)).map((r) => r.flow)).toEqual(['sorting', 'mine', 'gone']);
    expect(withFlows({ ...BOOK.doc, sections: [], flows: { [other]: 'g=x' } })).not.toHaveProperty('flows');
  });

  it('refuses an attachment comment that is no map of links', () => {
    const at = (body: string) => () => parse(`${BOOK.text}\n<!-- algoglyph:flows ${body} -->\n`);
    expect(at('[1]')).toThrow(/the flows are not JSON: it is not a map/);
    expect(at('{"a":1}')).toThrow(/not a map/);
    expect(at('{')).toThrow(/the flows are not JSON/);
    expect(() => parse(`${BOOK.text}\n<!-- algoglyph:flows {`)).toThrow(/the flows comment never closes/);
  });
});

describe('running a flow cell', () => {
  it('runs a function block the reader allowed in the studio, and says where to allow another', async () => {
    labFrom(() => new WebAssembly.Module(readFileSync('src/wasm/algoglyph_lab.wasm')));
    const d = structuredClone(preset('function')!.build(REGISTRY));
    const f = d.nodes.find((n) => n.type === 'function')!;
    const s = f.state as FunctionState;
    f.state = { ...s, source: `${s.source}\n// another reader's\n` };
    const ref = { flow: 'theirs', digest: digestOfFlow(d) };
    const held = doc(JSON.stringify(ref));
    held.flows = { [ref.digest]: encodeLink(d, REGISTRY).query };
    const asked = session(held);
    await asked.evaluateAll();
    expect(asked.states.get('f')).toMatchObject({ status: 'failed', error: { reason: 'flow_failed', message: expect.stringMatching(/function: this code came with the document/) } });
    const allowed = session(held, { flowAllowed: () => [trustKey(f.state as FunctionState)] });
    await allowed.evaluateAll();
    const v = allowed.states.get('f')!.result!.value as FlowValue;
    expect(v.nodes.function.last).toEqual(expect.any(Number));
  });

  it('gives the readouts of the studio\'s run, with its parameter bound from another cell', async () => {
    const s = session(BOOK.doc, { cache: memoryCache() });
    await s.evaluateAll();
    expect(s.evidence().summary).toMatchObject({ cells: 4, evaluated: 4, assertions_passed: 3, assertions_failed: 0 });
    const r = s.states.get('sorting')!.result!;
    const v = r.value as FlowValue;
    expect(v).toMatchObject({ flow: 'sorting', digest: SORT.digest, nodes: { keys: { keys: { values: 32, min: 1, max: 32 } } } });
    expect(r.input).toEqual({ 'keys.n': 32 });
    expect(r.ran.origin_digest).toBe(SORT.digest);
    expect(s.states.get('limits')!.result!.value).toMatchObject({ least_on_the_worst_input: 118, every_pair_once: 496 });
    // another n is another run of the same workflow
    const d = structuredClone(BOOK.doc);
    cells(d)[0].cell.source = '{ "n": 64 }';
    s.setDoc(d);
    expect(s.states.get('sorting')!.status).toBe('stale');
    await s.evaluateAll();
    const w = s.states.get('sorting')!.result!.value as FlowValue;
    expect([w.digest, w.execution === v.execution, w.outputs === v.outputs]).toEqual([SORT.digest, false, false]);
    s.close();
  });

  it('shows points and a table by their extent, and an empty series without one', async () => {
    const fit = await runFlow(start('fit'), undefined, {}, flowRuntime());
    expect(fit).toMatchObject({ ok: true, value: { nodes: { points: { points: { points: 12 } } } } });
    const csv = layout({ ...own, nodes: [instance(REGISTRY, 'csv', 'csv')], edges: [] }, REGISTRY);
    const waits = await runFlow({ flow: 'csv', digest: digestOfFlow(csv) }, { [digestOfFlow(csv)]: encodeLink(csv, REGISTRY).query }, {}, flowRuntime());
    expect(waits).toMatchObject({ ok: false, reason: 'flow_failed', message: expect.stringMatching(/^csv: attach/) });
  });

  it('refuses a parameter the workflow does not have, and a value it does not take', async () => {
    const run = (b: Record<string, unknown>) => runFlow(SORT, undefined, b, flowRuntime());
    expect(await run({ 'keys.size': 8 })).toMatchObject({ ok: false, reason: 'unbound' });
    expect(await run({ 'nobody.n': 8 })).toMatchObject({ ok: false, reason: 'unbound' });
    expect(await run({ 'keys.n': 1e6 })).toMatchObject({ ok: false, reason: 'bad_parameter', message: expect.stringMatching(/^keys: n = 1000000 is outside/) });
  });

  it('fails the cell, with both digests, when the workflow is another one', async () => {
    const s = session(doc(JSON.stringify({ ...SORT, digest: other })));
    await s.evaluateAll();
    expect(s.states.get('f')).toMatchObject({ status: 'failed', error: { reason: 'flow_digest', message: expect.stringMatching(/000000000000.*cafab5e5ae66/) } });
    s.close();
  });

  it('is cancelled with the session, and evaluates again after', async () => {
    for (const end of ['cancel', 'close'] as const) {
      const rt = await import('../src/flow/runtime');
      let entered = () => {};
      const started = new Promise<void>((ok) => { entered = ok; });
      const real = rt.Runtime.prototype.run;
      const spy = vi.spyOn(rt.Runtime.prototype, 'run').mockImplementation(function (this: InstanceType<typeof rt.Runtime>, d) { const p = real.call(this, d); entered(); return p; });
      const s = session(doc(JSON.stringify(SORT)));
      const all = s.evaluateAll();
      await started;
      s[end]();
      await all;
      expect(s.states.get('f')!.status).toBe('cancelled');
      spy.mockRestore();
      if (end === 'cancel') { await s.evaluateAll(); expect(s.states.get('f')!.status).toBe('evaluated'); }
      s.close();
    }
  });

  it('runs nothing of an imported document until its reader trusts it', async () => {
    const s = session(BOOK.doc, { trusted: false });
    await s.evaluateAll();
    expect(s.states.get('sorting')!.status).toBe('blocked');
    s.close();
  });
});
