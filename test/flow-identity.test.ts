// FlowLink's second half (docs/rfc/0002-flowlink-v2.md §10 to §12): the DEFLATE codec is
// deterministic, bounded and read by an independent inflater; a link's check refuses a damaged
// link; the content hashes are SHA-256 of the canonical texts (against node:crypto) and move
// exactly when what they name moves; the reproducibility level is derived from the graph, what
// is attached and an actual run; and the command line answers with the same code as the page.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BUILD } from '../src/flow/build';
import { canonicalConfiguration, canonicalExecution, canonicalizeWorkflow, canonicalJson, canonicalPresentation, canonicalTopology } from '../src/flow/canon';
import { benchGraphs, link as linkCommand, linkSizes, sizesMarkdown } from '../src/flow/cli';
import { b64url, LIMITS, parseGraph, serialiseGraph, type GraphDoc } from '../src/flow/graph';
import { capabilities, contractHash, executionHash, identity, outputsHash, short } from '../src/flow/identity';
import { CODEC_DICTIONARY, decodeLink, encodeLink, encodePart, PARAMS_SCHEMA, URL_BUDGET } from '../src/flow/link';
import { REGISTRY } from '../src/flow/nodes';
import { PRESETS } from '../src/flow/presets';
import { assess, LEVELS, referenceOf } from '../src/flow/repro';
import { Runtime } from '../src/flow/runtime';

// the command answers a union by sub-command; the tests read each answer's own fields
const link = async (...a: Parameters<typeof linkCommand>): Promise<any> => linkCommand(...a); // eslint-disable-line @typescript-eslint/no-explicit-any
const whole = (d: GraphDoc) => canonicalJson(canonicalizeWorkflow(d, REGISTRY));
const preset = (id: string): GraphDoc => PRESETS.find((p) => p.id === id)!.build(REGISTRY);
const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const bytesOf = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const withParam = (d: GraphDoc, node: string, key: string, value: string | number | boolean): GraphDoc =>
  ({ ...d, nodes: d.nodes.map((n) => (n.id === node ? { ...n, params: { ...n.params, [key]: value } } : n)) });
const moved = (d: GraphDoc): GraphDoc => ({ ...d, nodes: d.nodes.map((n) => ({ ...n, at: [n.at[0] + 20, n.at[1]] as [number, number] })) });
const open = (query: string) => {
  const r = decodeLink(query, REGISTRY);
  if (!r.ok) throw new Error(`${r.code}: ${r.errors.join('; ')}`);
  return r;
};

interface Fixture {
  written: string;
  parts: { json: string; d: string }[];
  links: { preset: string; document: string; query: string }[];
  run: { preset: string; build: string; query: string };
  long: { name: string; query: string };
}
const V2: Fixture = JSON.parse(readFileSync('test/fixtures/flow/v2-links.json', 'utf8'));

describe('codec d: deterministic, independent, bounded', () => {
  // The frozen tokens are what this codec wrote when it shipped. If one changes, the compressor,
  // its options or the dictionary changed: that is a new codec letter, not a new fixture.
  it.each(V2.parts.map((p, i) => [i, p] as const))('part %i compresses to the frozen bytes', (_i, p) => {
    expect(encodePart(p.json, ['d'])).toBe(p.d);
    expect(encodePart(p.json, ['d'])).toBe(encodePart(p.json, ['d']));
  });

  it.each(V2.parts.map((p, i) => [i, p] as const))('part %i is a raw DEFLATE stream another implementation inflates to the same text', (_i, p) => {
    const text = inflateRawSync(bytesOf(p.d.slice(2)), { dictionary: Buffer.from(CODEC_DICTIONARY) }).toString('utf8');
    expect(text).toBe(p.json);
  });

  it('a stream another implementation wrote is read too: decoding does not depend on who compressed', () => {
    const d = preset('sorting');
    const q = new URLSearchParams(encodeLink(d, REGISTRY, { codecs: ['j'] }).query);
    q.delete('h');
    for (const k of ['p', 'ui']) {
      const json = bytesOf(q.get(k)!.slice(2));
      q.set(k, `d.${b64url(deflateRawSync(json, { dictionary: Buffer.from(CODEC_DICTIONARY), level: 1 }))}`);
    }
    expect(whole(open(q.toString()).doc)).toBe(whole(d));
  });

  it('the encoder writes the shorter token of each part, and j on a tie or when d is longer', () => {
    expect(encodePart('{}')).toBe('j.e30');
    for (const p of V2.parts) {
      const [j, d, best] = [encodePart(p.json, ['j']), encodePart(p.json, ['d']), encodePart(p.json)];
      expect(best).toBe(d.length < j.length ? d : j);
    }
  });

  it('the dictionary holds the wire\'s own words and no node type or parameter of the registry', () => {
    const text = new TextDecoder().decode(CODEC_DICTIONARY);
    const words = new Set(text.match(/[a-z][a-z0-9-]+/g));
    const wire = new Set(['schema', 'algoglyph', 'flowlink-ui', 'flowlink-params', 'flowlink-core', 'v1', 'v2', 'at', 'nodes', 'params', 'state', 'base', 'edges', 'from', 'to', 'id', 'type', 'true', 'false', 'null']);
    expect([...words].filter((w) => !wire.has(w))).toEqual([]);
  });

  const withP = (payload: Uint8Array) => { const q = new URLSearchParams(encodeLink(preset('sorting'), REGISTRY).query); q.delete('h'); q.set('p', `d.${b64url(payload)}`); return q.toString(); };

  it('a decompression bomb is refused at the cap, without inflating it', () => {
    // 32 MiB of one byte deflates to a few KiB; the decoder stops at LIMITS.bytes
    const bomb = deflateRawSync(Buffer.alloc(32 * 1024 * 1024, 0x20), { dictionary: Buffer.from(CODEC_DICTIONARY) });
    expect(bomb.length).toBeLessThan(LIMITS.bytes);
    const r = decodeLink(withP(bomb), REGISTRY);
    expect(r).toMatchObject({ ok: false, code: 'size' });
    if (!r.ok) expect(r.errors[0]).toMatch(/p: the part inflates past \d+ bytes/);
  });

  it('a truncated or corrupt stream is refused as one, never half-read', () => {
    const good = bytesOf(new URLSearchParams(encodeLink(preset('kernels'), REGISTRY, { codecs: ['d'] }).query).get('p')!.slice(2));
    for (const cut of [1, 5, Math.floor(good.length / 2), good.length - 1]) {
      const r = decodeLink(withP(good.slice(0, cut)), REGISTRY);
      expect(r.ok, String(cut)).toBe(false);
      if (!r.ok) expect(['size', 'json', 'encoding', 'graph', 'shape']).toContain(r.code);
    }
    const r = decodeLink(withP(Uint8Array.from([0xff, 0xff, 0xff, 0xff, 0x07])), REGISTRY);
    expect(r).toMatchObject({ ok: false, code: 'size' });
    if (!r.ok) expect(r.errors[0]).toMatch(/not a DEFLATE stream/);
  });
});

describe('frozen version 2 links stay readable', () => {
  it.each(V2.links)('$preset: the frozen link opens to the frozen document', (f) => {
    const r = open(f.query);
    const frozen = parseGraph(f.document, REGISTRY);
    expect(r.version).toBe(2);
    expect(r.checked).toBe(true);
    expect(frozen.ok && whole(frozen.doc)).toBe(whole(r.doc));
  });

  it('covers every preset, and today\'s encoder still writes a link of the same shape', () => {
    expect(V2.links.map((f) => f.preset).sort()).toEqual(PRESETS.map((p) => p.id).sort());
    for (const p of PRESETS) expect([...new URLSearchParams(encodeLink(p.build(REGISTRY), REGISTRY).query).keys()]).toEqual(['g', 'p', 'seed', 'ui', 'h']);
  });
});

describe('the check: a damaged link is refused', () => {
  const q = () => new URLSearchParams(encodeLink(preset('sorting'), REGISTRY, { codecs: ['j'] }).query);

  it('a parameter changed inside p no longer matches h', () => {
    const x = q();
    const p = JSON.parse(new TextDecoder().decode(bytesOf(x.get('p')!.slice(2))));
    p.nodes.keys.params.n = 128;
    x.set('p', `j.${b64url(new TextEncoder().encode(JSON.stringify(p)))}`);
    const r = decodeLink(x.toString(), REGISTRY);
    expect(r).toMatchObject({ ok: false, code: 'digest' });
    if (!r.ok) expect(r.errors[0]).toMatch(/does not match what it carries .*cut short or changed/);
  });

  it('a malformed check is refused; a link without one opens and says it was not checked', () => {
    const x = q(); x.set('h', 'zz');
    expect(decodeLink(x.toString(), REGISTRY)).toMatchObject({ ok: false, code: 'digest' });
    const y = q(); y.delete('h');
    expect(open(y.toString()).checked).toBe(false);
  });

  it('the seed and explicit overrides stay editable by hand: they are outside the check', () => {
    const x = q(); x.set('seed', '100');
    const r = open(`${x.toString()}&set.keys.n=256`);
    expect([r.doc.seed, r.doc.nodes.find((n) => n.id === 'keys')?.params.n, r.checked]).toEqual([100, 256, true]);
  });

  it('the same parts written by another codec or in another key order have the same check', () => {
    const a = new URLSearchParams(encodeLink(preset('table'), REGISTRY, { codecs: ['j'] }).query).get('h');
    const b = new URLSearchParams(encodeLink(preset('table'), REGISTRY, { codecs: ['d'] }).query).get('h');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('content identity', () => {
  it('each hash is SHA-256 of its canonical text, by an independent implementation', () => {
    for (const p of PRESETS) {
      const d = p.build(REGISTRY);
      expect(identity(d, REGISTRY)).toEqual({
        topology: sha(canonicalJson(canonicalTopology(d))),
        configuration: sha(canonicalJson(canonicalConfiguration(d, REGISTRY))),
        workflow: sha(canonicalJson(canonicalExecution(d, REGISTRY))),
        presentation: sha(canonicalJson(canonicalPresentation(d))),
      });
    }
  });

  it('a card moved 20 px changes the presentation hash and no other', () => {
    const d = preset('sorting');
    const [a, b] = [identity(d, REGISTRY), identity(moved(d), REGISTRY)];
    expect({ ...b, presentation: a.presentation }).toEqual(a);
    expect(b.presentation).not.toBe(a.presentation);
    expect(executionHash(moved(d), REGISTRY)).toBe(executionHash(d, REGISTRY));
    expect(contractHash(moved(d), REGISTRY)).toBe(contractHash(d, REGISTRY));
  });

  it('quicksort to merge sort changes configuration, workflow, contract and execution, not topology', () => {
    const d = preset('sorting');
    const m = withParam(d, 'sort', 'kernel', 'mergesort-top-down');
    const [a, b] = [identity(d, REGISTRY), identity(m, REGISTRY)];
    expect(b.topology).toBe(a.topology);
    expect(b.configuration).not.toBe(a.configuration);
    expect(b.workflow).not.toBe(a.workflow);
    expect(contractHash(m, REGISTRY)).not.toBe(contractHash(d, REGISTRY));
    expect(executionHash(m, REGISTRY)).not.toBe(executionHash(d, REGISTRY));
  });

  it('the seed changes the workflow hash only where a node reads it', () => {
    const s = preset('sorting'); const f = preset('fit');
    expect(identity({ ...s, seed: 100 }, REGISTRY).workflow).not.toBe(identity(s, REGISTRY).workflow);
    expect(identity({ ...f, seed: 100 }, REGISTRY)).toEqual(identity(f, REGISTRY));
  });

  it('a parameter that is not the kernel changes the configuration and keeps the contract', () => {
    const d = preset('sorting');
    const n = withParam(d, 'keys', 'n', 256);
    expect(identity(n, REGISTRY).configuration).not.toBe(identity(d, REGISTRY).configuration);
    expect(contractHash(n, REGISTRY)).toBe(contractHash(d, REGISTRY));
  });

  it('an attached input joins the execution hash by its digest, for a node of the graph only', () => {
    const t = preset('table');
    const none = executionHash(t, REGISTRY);
    const one = executionHash(t, REGISTRY, { csv: 'aa' });
    expect(one).not.toBe(none);
    expect(executionHash(t, REGISTRY, { csv: 'bb' })).not.toBe(one);
    expect(executionHash(t, REGISTRY, { ghost: 'aa' })).toBe(none);
  });

  it('every node has a capability read from its definition: level, entries, determinism', () => {
    const caps = capabilities(preset('table'), REGISTRY);
    expect(caps.map((c) => c.node)).toEqual([...caps.map((c) => c.node)].sort());
    const by = Object.fromEntries(caps.map((c) => [c.node, c]));
    expect(by.csv).toMatchObject({ level: 'declared', determinism: 'external-input', entries: [] });
    expect(by.sort).toMatchObject({ level: 'derived', determinism: 'pure', entries: ['quicksort'] });
    expect(capabilities(preset('sorting'), REGISTRY).find((c) => c.node === 'keys')).toMatchObject({ determinism: 'seeded' });
    expect(capabilities(preset('spectrum'), REGISTRY).find((c) => c.node === 'fft')).toMatchObject({ level: 'declared', entries: ['fft-butterfly'] });
    for (const p of PRESETS) for (const c of capabilities(p.build(REGISTRY), REGISTRY)) expect(c.contract).toMatch(/^[0-9a-f]{64}$/);
  });

  it('a kernel going live elsewhere does not change the contract of a graph that does not choose it', () => {
    const d = preset('sorting');
    const sort = REGISTRY.get('sort')!;
    const kernel = sort.params[0];
    if (kernel.kind !== 'select') throw new Error('the sort node chooses its kernel by a select');
    const wider = new Map(REGISTRY);
    wider.set('sort', { ...sort, params: [{ ...kernel, options: [...kernel.options, { value: 'a-new-sort', label: 'A new sort' }] }] });
    expect(contractHash(d, wider)).toBe(contractHash(d, REGISTRY));
    const narrower = new Map(REGISTRY);
    narrower.set('keys', { ...REGISTRY.get('keys')!, outputs: [{ id: 'keys', label: 'Keys', type: { kind: 'series', unit: 'm', index: '1' } }] });
    expect(contractHash(d, narrower)).not.toBe(contractHash(d, REGISTRY));
  });
});

describe('the outputs of a run, bit for bit', () => {
  const run = (d: GraphDoc) => new Runtime(REGISTRY).run(d);

  it('two runs of one workflow give one hash; another kernel, size or seed gives another', async () => {
    const d = preset('sorting');
    const a = outputsHash((await run(d))!);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(outputsHash((await run(moved(d)))!)).toBe(a);
    const others = await Promise.all([withParam(d, 'sort', 'kernel', 'mergesort-top-down'), withParam(d, 'keys', 'n', 256), { ...d, seed: 100 }].map(async (x) => outputsHash((await run(x))!)));
    expect(new Set([a, ...others]).size).toBe(4);
  });

  it('a run that waits for data has no outputs to record', async () => {
    expect(outputsHash((await run(preset('table')))!)).toBeNull();
  });

  it('one flipped bit in one value is another hash', async () => {
    const x = (await run(preset('sorting')))!;
    const a = outputsHash(x);
    const t = x.nodes.get('sort')!;
    const s = t.outputs.sorted;
    if (s.kind !== 'series') throw new Error('sorted is a series');
    const v = Float64Array.from(s.values);
    v[3] = Math.fround(v[3]) === v[3] ? v[3] + Number.EPSILON * Math.max(1, Math.abs(v[3])) : v[3];
    x.nodes.set('sort', { ...t, outputs: { ...t.outputs, sorted: { ...s, values: v } } });
    expect(outputsHash(x)).not.toBe(a);
  });
});

describe('reproducibility levels are derived, never asserted', () => {
  const run = (d: GraphDoc, side?: (id: string) => { text: string; digest: string } | undefined) => new Runtime(REGISTRY, side).run(d);

  it('a graph with every input is deterministic; without a reference it is never called verified', async () => {
    const d = preset('sorting');
    const a = assess({ doc: d, reg: REGISTRY, execution: await run(d), build: BUILD });
    expect(a.level).toBe('deterministic');
    expect(a.checks.map((c) => [c.level, c.ok])).toEqual([['structural', true], ['compatible', true], ['deterministic', true], ['verified', null]]);
    expect(a.checks[3].text).toMatch(/records no reference run/);
    expect(a.checks[2].text).toMatch(/Another build may not/);
    expect(LEVELS).toEqual(['structural', 'compatible', 'deterministic', 'verified']);
  });

  it('a run link is verified only by a run that reproduces its outputs', async () => {
    const d = preset('sorting');
    const x = (await run(d))!;
    const reference = referenceOf(d, REGISTRY, x, BUILD)!;
    const link = open(encodeLink(d, REGISTRY, { run: { reference } }).query);
    expect(link.reference).toEqual({ ...reference, build: BUILD === 'unknown' ? 'unknown' : BUILD.slice(0, 12) });
    // before anything ran here: not verified, and it says there is nothing to compare yet
    const before = assess({ doc: link.doc, reg: REGISTRY, reference: link.reference, build: BUILD });
    expect([before.level, before.checks[3].ok]).toEqual(['deterministic', null]);
    const after = assess({ doc: link.doc, reg: REGISTRY, reference: link.reference, execution: await run(link.doc), build: BUILD });
    expect(after.level).toBe('verified');
    expect(after.checks[3].text).toMatch(/reproduced the recorded outputs bit for bit/);
  });

  it('the frozen run link is reproduced by this build, which says it is another build', async () => {
    // Recorded when codec d shipped. Sorted integer keys and operation counts are exact in
    // every engine, so this reference holds across machines; if it fails, a sorting kernel or
    // the key generator computes something else than it did.
    const link = open(V2.run.query);
    expect(link.reference?.build).toBe(V2.run.build.slice(0, 12));
    const a = assess({ doc: link.doc, reg: REGISTRY, reference: link.reference, execution: await run(link.doc), build: 'f'.repeat(40) });
    expect(a.level).toBe('verified');
    expect(a.checks[3].text).toMatch(new RegExp(`on build fffffff, the reference was made with ${V2.run.build.slice(0, 7)}`));
  });

  it('a reference that does not match is said to differ, with what differs', async () => {
    const d = preset('sorting');
    const reference = referenceOf(d, REGISTRY, (await run(d))!, BUILD)!;
    const other = withParam(d, 'keys', 'n', 256);
    const edited = assess({ doc: other, reg: REGISTRY, reference, execution: await run(other), build: BUILD });
    expect([edited.level, edited.checks[3].ok]).toEqual(['deterministic', false]);
    expect(edited.checks[3].text).toMatch(/reference is of another workflow/);
    const wrong = assess({ doc: d, reg: REGISTRY, reference: { ...reference, outputs: '0'.repeat(16) }, execution: await run(d), build: BUILD });
    expect(wrong.checks[3]).toMatchObject({ ok: false });
    expect(wrong.checks[3].text).toMatch(/the same workflow computes other values here/);
    const contract = assess({ doc: d, reg: REGISTRY, reference: { ...reference, contract: '1'.repeat(16) }, execution: await run(d), build: BUILD });
    expect(contract.level).toBe('structural');
    expect(contract.checks[1].text).toMatch(/a port, a parameter or the kernel a node runs changed/);
  });

  it('a parameter the link left to a default makes the link structural only', () => {
    const a = assess({ doc: preset('sorting'), reg: REGISTRY, defaulted: ['sort.kernel'], build: BUILD });
    expect(a.level).toBe('structural');
    expect(a.checks[1].text).toMatch(/does not name sort\.kernel/);
  });

  it('missing data is said; the same data verifies and other data does not', async () => {
    const d = preset('table');
    const approved: GraphDoc = { ...d, nodes: d.nodes.map((n) => (n.id === 'csv' ? { ...n, state: { columns: [{ key: 'time', unit: 's' }, { key: 'level', unit: 'm' }] } } : n)) };
    const text = 'time,level\n0,4.75\n1,2.5\n2,9.125\n3,1.0625\n';
    const digest = sha(text);
    const side = (t: string, dg: string) => (id: string) => (id === 'csv' ? { text: t, digest: dg } : undefined);
    const x = (await run(approved, side(text, digest)))!;
    const reference = referenceOf(approved, REGISTRY, x, BUILD)!;
    const query = encodeLink(approved, REGISTRY, { run: { reference, inputs: { csv: digest, ghost: digest } } }).query;
    expect(query).toContain(`in.csv=${digest.slice(0, 16)}`);
    expect(query).not.toContain('ghost');
    const carried = [...new URLSearchParams(query)].map(([k, v]) => `${k}=${v}`).join('\n');
    for (const v of ['4.75', '9.125', '1.0625']) expect(carried).not.toContain(v);
    const link = open(query);
    const common = { doc: link.doc, reg: REGISTRY, reference: link.reference, referenceInputs: link.inputs, build: BUILD };
    const absent = assess({ ...common, execution: await run(link.doc) });
    expect(absent.level).toBe('compatible');
    expect(absent.checks[2].text).toMatch(/csv reads data that is not attached here\. A link never carries it/);
    const same = assess({ ...common, inputs: { csv: digest }, execution: await run(link.doc, side(text, digest)) });
    expect(same.level).toBe('verified');
    const otherText = text.replace('2.5', '2.75');
    const other = assess({ ...common, inputs: { csv: sha(otherText) }, execution: await run(link.doc, side(otherText, sha(otherText))) });
    expect(other.checks[3]).toMatchObject({ ok: false });
    expect(other.checks[3].text).toMatch(/data attached to csv is not the data of the recorded run/);
  });

  it.each([
    ['ref=abc', /ref is not <workflow>\.<contract>\.<outputs>\.<build>/],
    ['in.keys=xyz', /in\.keys is not in\.<node>=<16 hex digits>/],
    [`in.ghost=${'a'.repeat(16)}`, /in\.ghost is not/],
  ])('a malformed reference is refused: %s', (extra, why) => {
    const r = decodeLink(`${encodeLink(preset('sorting'), REGISTRY).query}&${extra}`, REGISTRY);
    expect(r).toMatchObject({ ok: false, code: 'syntax' });
    if (!r.ok) expect(r.errors[0]).toMatch(why);
  });
});

describe('the URL budget', () => {
  it('every example and the three synthetic graphs fit; the state-heavy one is the long link the browser gate opens', () => {
    const rows = linkSizes();
    expect(rows.every((r) => r.withinBudget)).toBe(true);
    const state = rows.find((r) => r.preset === 'synthetic: state')!;
    expect(state.v2Url).toBeGreaterThan(URL_BUDGET / 2);
    expect(V2.long.query.length).toBeGreaterThan(URL_BUDGET / 2);
    expect(open(V2.long.query).doc.nodes.length).toBe(benchGraphs().find((g) => g.name === V2.long.name)!.doc.nodes.length);
  });

  it('a graph can exceed the budget and still be a valid link; the size is reported, not hidden', async () => {
    const big = benchGraphs().find((g) => g.name === 'synthetic: state')!.doc;
    const twice: GraphDoc = { ...big, nodes: [...big.nodes, ...big.nodes.map((n) => ({ ...n, id: `more-${n.id}`, state: { pts: (n.state as { pts: [number, number][] }).pts.map(([x, y]) => [-x, -y]) } }))] };
    const r = await link('encode', serialiseGraph(twice));
    expect(r).toMatchObject({ ok: true, withinBudget: false, budget: URL_BUDGET });
    expect(open(r.query).doc.nodes.length).toBe(twice.nodes.length);
  });

  it('every graph of the benchmark round-trips in every form', () => {
    for (const { name, doc } of benchGraphs()) {
      for (const o of [{}, { codecs: ['j'] }, { presentation: false }, { defaults: 'pinned' as const }]) {
        expect(canonicalJson(canonicalExecution(open(encodeLink(doc, REGISTRY, o).query).doc, REGISTRY)), name).toBe(canonicalJson(canonicalExecution(doc, REGISTRY)));
      }
    }
  });

  it('measured: version 2 with codec d is shorter than version 1 for every graph', () => {
    for (const r of linkSizes()) expect(r.v2Url, r.preset).toBeLessThan(r.v1Url);
  });

  it('docs/flowlink-sizes.md is what the encoders measure now', () => {
    expect(readFileSync('docs/flowlink-sizes.md', 'utf8').trimEnd()).toBe(sizesMarkdown().trimEnd());
  });
});

describe('the command line: the page\'s codec and validator, headless', () => {
  const doc = serialiseGraph(preset('sorting'));

  it('encode, decode, hash and inspect agree with each other and with the library', async () => {
    const e = await link('encode', doc, { base: 'https://example.test/' });
    expect(e.url).toBe(`https://example.test/#/flow?${e.query}`);
    expect(e.query).toBe(encodeLink(preset('sorting'), REGISTRY).query);
    expect(e.chars).toBe(e.url.length);
    const d = await link('decode', e.url);
    expect(d).toMatchObject({ ok: true, version: 2, defaulted: [], ignored: [] });
    const back = parseGraph(JSON.stringify(d.document), REGISTRY);
    expect(back.ok && whole(back.doc)).toBe(whole(preset('sorting')));
    const h1 = await link('hash', doc); const h2 = await link('hash', e.query); const h3 = await link('hash', `#/flow?${e.query}`);
    expect(h1).toEqual(h2);
    expect(h3).toEqual(h1);
    expect(h1).toMatchObject({ ok: true, ...identity(preset('sorting'), REGISTRY), contract: contractHash(preset('sorting'), REGISTRY), execution: executionHash(preset('sorting'), REGISTRY) });
    const i = await link('inspect', e.url);
    expect(i).toMatchObject({ ok: true, source: 'link', version: 2, checked: true, nodes: 4, edges: 4, seed: 4242, build: BUILD, reference: null });
    expect(i.reproducibility.level).toBe('deterministic');
    expect(i.capabilities.map((c: { node: string }) => c.node)).toEqual(['chart', 'counts', 'keys', 'sort']);
    expect(i.canonical.withinBudget).toBe(true);
  });

  it('encode options: no positions, pinned defaults, one codec, a reproducible run link', async () => {
    const q = async (o: Parameters<typeof linkCommand>[2]) => (await link('encode', doc, o)).query as string;
    expect(await q({ ui: false })).not.toContain('ui=');
    expect(await q({ codec: 'j' })).toMatch(/g=ag2\.j\./);
    expect(open(await q({ pinned: true })).defaulted).toEqual([]);
    const run = await q({ run: true });
    expect(run).toMatch(/&ref=[0-9a-f]{16}\.[0-9a-f]{16}\.[0-9a-f]{16}\.([0-9a-f]{12}|unknown)$/);
    const v = await link('verify', run);
    expect(v).toMatchObject({ ok: true, level: 'verified' });
  });

  it('verify: a plain link is verified to run; a tampered reference exits with the reason', async () => {
    const plain = await link('verify', encodeLink(preset('sorting'), REGISTRY).query);
    expect(plain).toMatchObject({ ok: true, level: 'deterministic' });
    const e = await link('encode', doc, { run: true });
    const bad = await link('verify', e.query.replace(/ref=([0-9a-f]{16})\.([0-9a-f]{16})\.[0-9a-f]{16}/, `ref=$1.$2.${'0'.repeat(16)}`));
    expect(bad).toMatchObject({ ok: false, code: 'replay', level: 'deterministic' });
    expect(bad.errors.join(' ')).toMatch(/computes other values here/);
    const waits = await link('verify', encodeLink(preset('table'), REGISTRY).query);
    expect(waits).toMatchObject({ ok: false, code: 'replay', level: 'compatible' });
  });

  it('a graph that waits for data has no run to record', async () => {
    expect(await link('encode', serialiseGraph(preset('table')), { run: true })).toMatchObject({ ok: false, code: 'run' });
  });

  it('refusals are machine-readable: the link\'s code, or graph for a document', async () => {
    expect(await link('decode', 'g=ag3.j.e30&seed=1')).toMatchObject({ ok: false, code: 'version' });
    expect(await link('inspect', 'https://korczis.github.io/algoglyph/#/flow?g=ag2.j.e30&seed=1')).toMatchObject({ ok: false, code: 'version' });
    expect(await link('hash', '{"schema":"algoglyph.graph/v1"}')).toMatchObject({ ok: false, code: 'graph' });
    expect(await link('encode', '{nope')).toMatchObject({ ok: false, code: 'graph' });
    expect(await link('frobnicate', doc)).toMatchObject({ ok: false, code: 'usage' });
    expect(await link('decode', `g=${V2.links[0].query.slice(2, 40)}`)).toMatchObject({ ok: false });
  });

  it('a version 1 link and an exported document are inspected like a version 2 link', async () => {
    const v1 = JSON.parse(readFileSync('test/fixtures/flow/v1-links.json', 'utf8')).links.find((l: { preset: string }) => l.preset === 'sorting');
    const a = await link('inspect', `g=${v1.token}`);
    expect(a).toMatchObject({ ok: true, source: 'link', version: 1, checked: false });
    const b = await link('inspect', v1.document);
    expect(b).toMatchObject({ ok: true, source: 'document', version: null, chars: null });
    expect(a.identity).toEqual(b.identity);
    expect(short('abcdef0123456789abcdef')).toBe('abcdef0123456789');
  });

  it('the pinned form is refused by name when the defaults differ', async () => {
    const q = new URLSearchParams(encodeLink(preset('sorting'), REGISTRY, { defaults: 'pinned', codecs: ['j'] }).query);
    q.delete('h');
    q.set('p', `j.${b64url(new TextEncoder().encode(JSON.stringify({ schema: PARAMS_SCHEMA, base: '0123456789abcdef', nodes: {} })))}`);
    expect(await link('decode', q.toString())).toMatchObject({ ok: false, code: 'defaults' });
  });
});

// Each test here starts scripts/flow.mjs as a process, up to four times; on a starved hosted runner
// one such test took 134 s against the global 120 s (Pages run 48588780403) though every
// assertion held. A longer limit is allowed by test/suite-contract.test.ts: time is not judged here.
describe('scripts/flow.mjs: link, sizes and serve', { timeout: 600_000 }, () => {
  const flow = (args: string[], input?: string) => spawnSync('node', ['scripts/flow.mjs', ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
  const doc = serialiseGraph(preset('sorting'));

  it('link encode reads a document from standard input; link decode and verify read a URL argument', () => {
    const e = flow(['link', 'encode', '-', '--run', '--base', 'https://example.test/', '--no-ui'], doc);
    expect(e.status).toBe(0);
    const url = JSON.parse(e.stdout).url as string;
    expect(url).toMatch(/^https:\/\/example\.test\/#\/flow\?g=ag2\./);
    expect(url).not.toContain('ui=');
    const d = flow(['link', 'decode', url]);
    expect(d.status).toBe(0);
    expect(JSON.parse(d.stdout).document.nodes.length).toBe(4);
    const v = flow(['link', 'verify', url]);
    expect([v.status, JSON.parse(v.stdout).level]).toEqual([0, 'verified']);
    const pinned = flow(['link', 'encode', '-', '--pinned', '--codec', 'j'], doc);
    expect(JSON.parse(pinned.stdout).query).toMatch(/^g=ag2\.j\./);
  });

  it('a refused link exits 1 with its code, a missing input exits 2', () => {
    const r = flow(['link', 'decode', 'g=ag3.j.e30&seed=1']);
    expect(r.status).toBe(1);
    expect(JSON.parse(r.stdout)).toMatchObject({ ok: false, code: 'version' });
    const tampered = flow(['link', 'verify', V2.run.query.replace(/(ref=[0-9a-f]{16}\.[0-9a-f]{16}\.)[0-9a-f]{16}/, `$1${'0'.repeat(16)}`)]);
    expect(tampered.status).toBe(1);
    expect(JSON.parse(tampered.stdout)).toMatchObject({ ok: false, code: 'replay' });
    expect(flow(['link', 'encode']).status).toBe(2);
  });

  it('sizes prints the measurements, the document and this machine\'s timings', () => {
    expect(flow(['sizes', '--markdown']).stdout.trimEnd()).toBe(readFileSync('docs/flowlink-sizes.md', 'utf8').trimEnd());
    const rows = JSON.parse(flow(['sizes', '--timings', '--base', 'https://example.test/']).stdout);
    expect(rows.map((r: { preset: string }) => r.preset)).toEqual(linkSizes().map((r) => r.preset));
    for (const r of rows) for (const k of ['encode', 'encodeJson', 'decode', 'decodeV1', 'hash']) expect(r.ms[k]).toBeGreaterThanOrEqual(0);
  });

  it('serve answers link and sizes requests', () => {
    const reqs = [{ id: 1, cmd: 'link', sub: 'hash', input: doc }, { id: 2, cmd: 'link', sub: 'decode', input: 'g=ag3.j.e30&seed=1' }, { id: 3, cmd: 'sizes' }];
    const out = flow(['serve'], reqs.map((r) => JSON.stringify(r)).join('\n')).stdout.trim().split('\n').map((l) => JSON.parse(l));
    expect(out[0]).toMatchObject({ id: 1, ok: true, workflow: identity(preset('sorting'), REGISTRY).workflow });
    expect(out[1]).toMatchObject({ id: 2, ok: false, code: 'version' });
    expect(out[2].sizes.length).toBe(linkSizes().length);
  });
});
