// The flow from a terminal or an agent (RFC §H step 10): the same registry, validator and
// runtime the editor uses, answering in JSON. Nothing here reads a file, the network or the
// DOM — scripts/flow.mjs hands it text and prints what it returns — so a graph an agent
// proposes is decided by the one parser and checker exactly as an import in the page is.
import { ENTRIES, type Entry } from '../core/catalogue';
import { sha256Hex } from '../core/data';
import type { DataForm } from '../core/solve';
import { build, DIRECTED, type Graph } from '../engines/graph/graph';
import { defaultParams, EVENT_CAP, trace as graphTrace, work as graphWork, type GraphKernel, type Options } from '../engines/graph/trace';
import { trace as gridTrace, type GridKernel } from '../engines/grid/trace';
import { kernelLoader } from '../registry';
import { coverage, tally, type Coverage, type Level } from './derive';
import { BUILD } from './build';
import { check, decodeGraph, encodeGraph, LIMITS, parseGraph, SCHEMA, serialiseGraph, type GraphDoc, type NodeInstance } from './graph';
import { capabilities, contractHash, executionHash, identity } from './identity';
import { decodeLink, encodeLink, URL_BUDGET, type LinkOptions } from './link';
import { assess, referenceOf } from './repro';
import { BACKENDS, describe, trust, trustKey, type FunctionState } from './function';
import { useLab } from './lab';
import { defOf, type Registry } from './node';
import { ADAPTERS, DECLARED, REGISTRY } from './nodes';
import { instance, layout, PRESETS } from './presets';
import { mulberry32 } from '../core/random';
import { labOf } from '../livebook/lab';
import { SITE } from '../core/site';
import { Runtime, type SideData } from './runtime';
import { show, type Value } from './types';

/** Every node type with its category, ports (types written out), parameters and origin. */
export function nodes(reg: Registry = REGISTRY) {
  // a function block is listed with the ports of the function a new one starts from
  return [...reg.values()].map((t) => ({ ...defOf(reg, t)!, title: t.title })).map((d) => ({
    type: d.type,
    title: d.title,
    category: d.category,
    level: d.origin ? 'derived' : 'declared',
    entries: d.origin ? d.origin.entries.length : d.entry ? 1 : 0,
    inputs: d.inputs.map((p) => ({ id: p.id, type: show(p.type), kind: p.type.kind, required: Boolean(p.required) })),
    outputs: d.outputs.map((p) => ({ id: p.id, type: show(p.type), kind: p.type.kind })),
    params: d.params.map((p) => ({
      key: p.key, kind: p.kind, value: p.value,
      ...(p.kind === 'select' ? { options: p.options.map((o) => o.value) } : {}),
      ...(p.kind === 'range' ? { min: p.min, max: p.max } : {}),
    })),
  }));
}

/** Every live entry of the catalogue at its level; with `level`, only those. */
export function entries(level?: Level): { tally: Record<Level, number>; entries: Coverage[] } {
  const all = coverage(DECLARED, ADAPTERS);
  return { tally: tally(all), entries: level ? all.filter((c) => c.level === level) : all };
}

/** A starting graph as canonical text; without an id, the list of ids. */
export function preset(id?: string): string | { id: string; title: string; summary: string }[] {
  if (!id) return PRESETS.map((p) => ({ id: p.id, title: p.title, summary: p.summary }));
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`no preset ${id}; one of ${PRESETS.map((x) => x.id).join(', ')}`);
  return serialiseGraph(p.build(REGISTRY));
}

/** Parse and check a document: its errors, or its execution order and every output's type. */
export function validate(text: string, reg: Registry = REGISTRY) {
  const parsed = parseGraph(text, reg);
  if (!parsed.ok) return { ok: false as const, errors: parsed.errors };
  const c = check(parsed.doc, reg);
  if (!c.ok) return { ok: false as const, errors: c.errors.map((e) => e.message) };
  return {
    ok: true as const,
    order: c.order,
    types: Object.fromEntries([...c.types].map(([node, ports]) => [node, Object.fromEntries(Object.entries(ports).map(([p, t]) => [p, show(t)]))])),
  };
}

/** A value made printable: numbers kept exact, long arrays summarised by their ends and range. */
export function summarise(v: Value, keep = 8) {
  const head = (a: ArrayLike<number>) => Array.from(a).slice(0, keep);
  const range = (a: ArrayLike<number>) => {
    let lo = Infinity; let hi = -Infinity;
    for (let i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
    return a.length ? [lo, hi] : [];
  };
  switch (v.kind) {
    case 'series': return { kind: v.kind, label: v.label, unit: v.unit, axis: v.index.unit, start: v.index.start, step: v.index.step, n: v.values.length, head: head(v.values), range: range(v.values) };
    case 'points': return { kind: v.kind, x: v.x, y: v.y, n: v.xs.length, xs: head(v.xs), ys: head(v.ys) };
    case 'table': return { kind: v.kind, keys: v.keys, units: v.units, rows: v.rows };
    case 'record': return { kind: v.kind, rows: v.rows };
    case 'scalar': return { kind: v.kind, label: v.label, value: v.value, unit: v.unit };
  }
}

/**
 * What a run reads beside the document: each node's attached text (a csv node's table), with the
 * digest the page computes for it. A link never carries it, so `run --side <node>=<file>` does.
 */
export function sideTables(tables: Record<string, string> = {}): SideData {
  const m = new Map(Object.entries(tables).map(([id, text]) => [id, { text, digest: sha256Hex(text) }]));
  return (id) => m.get(id);
}

/** Run a document headless: each node's status, reason, time and summarised outputs. */
export async function run(text: string, side: SideData = () => undefined, reg: Registry = REGISTRY) {
  const v = validate(text, reg);
  if (!v.ok) return v;
  const parsed = parseGraph(text, reg);
  if (!parsed.ok) return { ok: false as const, errors: parsed.errors };
  const x = await new Runtime(reg, side).run(parsed.doc);
  if (!x) return { ok: false as const, errors: ['the run was superseded'] };
  return {
    ok: x.ok && [...x.nodes.values()].every((t) => t.status !== 'error'),
    order: x.order,
    nodes: x.order.map((id) => {
      const t = x.nodes.get(id)!;
      return {
        id, status: t.status, ...(t.reason ? { reason: t.reason } : {}), ms: Math.round(t.ms * 100) / 100,
        outputs: Object.fromEntries(Object.entries(t.outputs).map(([p, val]) => [p, summarise(val)])),
      };
    }),
  };
}

/**
 * Answer blocks that compute in the lab from `open`'s module, instantiated at the first request:
 * a terminal has no worker. A run that must be ended ends with the process.
 */
export function labFrom(open: () => WebAssembly.Module): void {
  useLab(() => {
    const lab = labOf(new WebAssembly.Instance(open(), {}));
    return { ask: async (r) => lab(r), ready: async () => ({ ok: true, result: null }), cancel() {}, close() {}, asked: 0 };
  });
}

/** Allow the code of every function block of a document or a link: the caller read it (`--trust`). */
export function allow(text: string, reg: Registry = REGISTRY): void {
  const o = opened(text, reg);
  if (!o.ok) return;
  for (const n of o.doc.nodes) if (reg.get(n.type)?.surface) trust(trustKey(n.state as FunctionState));
}

/**
 * A source as a function block: the node a graph document holds, with its derived contract. The
 * lab runs the source's own example to derive it.
 */
export async function functionBlock(source: string, backend = 'rhai', reg: Registry = REGISTRY) {
  try {
    const state: FunctionState = { backend, source, contract: await describe(backend, source) };
    const d = defOf(reg, { type: 'function', state })!;
    const node: NodeInstance = { id: 'function', type: 'function', params: Object.fromEntries(d.params.map((p) => [p.key, p.value])), state, at: [24, 24] };
    return { ok: true as const, backend: BACKENDS.get(backend)!.title, node };
  } catch (e) {
    return { ok: false as const, errors: [(e as Error).message] };
  }
}

/** Where the site is served: the base a printed link starts with unless the caller names another. */
export { SITE };

export interface LinkCliOptions {
  /** Leave the card positions out of the link. */
  ui?: boolean;
  /** Leave defaults out and name their digest (link.ts `pinned`). */
  pinned?: boolean;
  /** Restrict the codecs (`j`, `d`); default: the shortest. */
  codec?: string;
  /** Run the graph and write a reproducible run link (repro.ts). */
  run?: boolean;
  /** Run the code of its function blocks, which the caller read. */
  trust?: boolean;
  base?: string;
}

type Opened = { ok: true; doc: GraphDoc; from: 'document' | 'link'; link?: Extract<ReturnType<typeof decodeLink>, { ok: true }>; query?: string }
  | { ok: false; code: string; errors: string[] };

/** A graph from what a caller hands over: an exported document, a whole URL, or a `#/flow` query. */
function opened(text: string, reg: Registry): Opened {
  const t = text.trim();
  if (t.startsWith('{')) {
    const r = parseGraph(t, reg);
    return r.ok ? { ok: true, doc: r.doc, from: 'document' } : { ok: false, code: 'graph', errors: r.errors };
  }
  const at = t.indexOf('#/flow?');
  const query = at >= 0 ? t.slice(at + 7) : t.replace(/^[#?]/, '');
  const r = decodeLink(query, reg);
  return r.ok ? { ok: true, doc: r.doc, from: 'link', link: r, query } : { ok: false, code: r.code, errors: r.errors };
}

const hashes = (doc: GraphDoc, reg: Registry) => ({ ...identity(doc, reg), contract: contractHash(doc, reg), execution: executionHash(doc, reg) });

/**
 * The link commands (docs/rfc/0002-flowlink-v2.md): the browser's canonicalisation, codec and
 * validator, headless. `encode` a document (or re-encode a link) as a version 2 link; `decode` a
 * link to its document; `inspect` either: parts, sizes, identity, each node's capability and the
 * reproducibility level; `hash` either; `verify` a link by running it and, when it carries a
 * reference, comparing the outputs. A refusal answers `{ok: false, code, errors}`.
 */
export async function link(sub: string, text: string, opt: LinkCliOptions = {}, reg: Registry = REGISTRY) {
  if (!['encode', 'decode', 'inspect', 'hash', 'verify'].includes(sub)) {
    return { ok: false as const, code: 'usage', errors: [`unknown link command ${sub}; one of encode, decode, inspect, hash, verify`] };
  }
  const o = opened(text, reg);
  if (!o.ok) return o;
  if (opt.trust) allow(text, reg);
  const { doc } = o;
  const base = opt.base ?? SITE;
  const run = async () => new Runtime(reg).run(doc);
  switch (sub) {
    case 'encode': {
      const options: LinkOptions = {
        presentation: opt.ui !== false, defaults: opt.pinned ? 'pinned' : 'explicit',
        ...(opt.codec ? { codecs: opt.codec.split(',') } : {}),
      };
      if (opt.run) {
        const x = await run();
        const reference = x && referenceOf(doc, reg, x, BUILD);
        if (!reference) return { ok: false as const, code: 'run', errors: ['the graph did not finish a run here, so there is no reference to record (a node waits for data or failed)'] };
        options.run = { reference };
      }
      const e = encodeLink(doc, reg, options);
      const url = `${base}#/flow?${e.query}`;
      return { ok: true as const, url, query: e.query, chars: url.length, budget: URL_BUDGET, withinBudget: url.length <= URL_BUDGET, parts: e.parts, identity: identity(doc, reg) };
    }
    case 'decode':
      return { ok: true as const, version: o.link?.version ?? 0, defaulted: o.link?.defaulted ?? [], ignored: o.link?.ignored ?? [], document: JSON.parse(serialiseGraph(doc)) as unknown };
    case 'hash':
      return { ok: true as const, ...hashes(doc, reg) };
    case 'inspect': {
      const e = encodeLink(doc, reg);
      return {
        ok: true as const,
        source: o.from, version: o.link?.version ?? null, checked: o.link?.checked ?? false,
        nodes: doc.nodes.length, edges: doc.edges.length, seed: doc.seed,
        chars: o.query !== undefined ? base.length + 7 + o.query.length : null,
        canonical: { chars: base.length + 7 + e.query.length, parts: e.parts, withinBudget: base.length + 7 + e.query.length <= URL_BUDGET, budget: URL_BUDGET },
        identity: hashes(doc, reg),
        capabilities: capabilities(doc, reg),
        defaulted: o.link?.defaulted ?? [], ignored: o.link?.ignored ?? [],
        reference: o.link?.reference ?? null, inputs: o.link?.inputs ?? {},
        build: BUILD,
        reproducibility: assess({ doc, reg, reference: o.link?.reference, referenceInputs: o.link?.inputs, defaulted: o.link?.defaulted, build: BUILD }),
      };
    }
    default: {
      const x = await run();
      const a = assess({ doc, reg, execution: x, reference: o.link?.reference, referenceInputs: o.link?.inputs, defaulted: o.link?.defaulted, build: BUILD });
      const failed = x ? [...x.nodes.values()].filter((t) => t.status === 'error').map((t) => `${t.id}: ${t.reason}`) : ['the run was superseded'];
      // a link that records a reference is verified only by reproducing it; one without is verified to run
      const ok = failed.length === 0 && (o.link?.reference ? a.level === 'verified' : a.checks.every((c) => c.ok !== false));
      return { ok, ...(ok ? {} : { code: 'replay', errors: [...failed, ...a.checks.filter((c) => c.ok === false).map((c) => c.text)] }), level: a.level, checks: a.checks, build: BUILD, identity: hashes(doc, reg) };
    }
  }
}

/**
 * Sizes of every example in every format, from the encoders themselves: the version 1 document
 * and token, version 2 with JSON parts, with the shortest codec, without positions, with pinned
 * defaults. Characters of the whole URL at `base`. Nothing here is typed in.
 */
export function linkSizes(base: string = SITE, reg: Registry = REGISTRY, timed = false) {
  const url = (q: string) => base.length + 7 + q.length;
  const median = (f: () => unknown) => {
    const ts = Array.from({ length: 15 }, () => { const t0 = performance.now(); f(); return performance.now() - t0; }).sort((a, b) => a - b);
    return Math.round(ts[7] * 1000) / 1000;
  };
  return [...PRESETS.map((p) => ({ name: p.id, doc: p.build(reg) })), ...benchGraphs(reg)].map(({ name, doc: d }) => {
    const json = serialiseGraph(d);
    const q = (o: LinkOptions) => encodeLink(d, reg, o);
    const best = q({});
    return {
      preset: name, nodes: d.nodes.length, edges: d.edges.length,
      v1Json: new TextEncoder().encode(json).length,
      v1Url: url(`g=${encodeGraph(d)}`),
      v2CanonicalJson: Object.values(q({ codecs: ['j'] }).parts).reduce((n, x) => n + x.bytes, 0),
      v2JsonUrl: url(q({ codecs: ['j'] }).query),
      v2Url: url(best.query),
      v2Codecs: Object.values(best.parts).map((x) => x.codec).join(''),
      v2NoUiUrl: url(q({ presentation: false }).query),
      v2PinnedNoUiUrl: url(q({ presentation: false, defaults: 'pinned' }).query),
      withinBudget: url(best.query) <= URL_BUDGET,
      // wall time on this machine, median of 15: never written into a document
      ...(timed ? { ms: { encode: median(() => q({})), encodeJson: median(() => q({ codecs: ['j'] })), decode: median(() => decodeLink(best.query, reg)), decodeV1: median(() => decodeGraph(encodeGraph(d), reg)), hash: median(() => identity(d, reg)) } } : {}),
    };
  });
}

/**
 * Graphs the examples do not reach, built from the registry with seeded values: one dominated by
 * parameters, one by node-owned state, and one at the document's node limit.
 */
export function benchGraphs(reg: Registry = REGISTRY): { name: string; doc: GraphDoc }[] {
  const rnd = mulberry32(20261208);
  const edge = (from: string, fp: string, to: string, tp: string) => ({ from: { node: from, port: fp }, to: { node: to, port: tp } });
  const graph = (nodes: NodeInstance[], edges: GraphDoc['edges']): GraphDoc => layout({ schema: SCHEMA, seed: 4242, nodes, edges }, reg);
  const params = Array.from({ length: 12 }, (_, i) => [
    instance(reg, `signal-${i + 1}`, 'signal', { f1: 1 + Math.floor(rnd() * 120), f2: 1 + Math.floor(rnd() * 120), a2: Math.round(rnd() * 20) / 20, noise: Math.round(rnd() * 20) / 20 }),
    instance(reg, `wave-${i + 1}`, 'chart'),
  ]);
  const state = Array.from({ length: 12 }, (_, i) => ({
    ...instance(reg, `points-${i + 1}`, 'points'),
    state: { pts: Array.from({ length: 64 }, () => [Math.round((rnd() * 2 - 1) * 1000) / 1000, Math.round((rnd() * 3 - 1.5) * 1000) / 1000]) },
  }));
  const third = Math.floor(LIMITS.nodes / 3);
  const limit = Array.from({ length: third }, (_, i) => [
    instance(reg, `keys-${i + 1}`, 'keys', { n: 8 * (1 + Math.floor(rnd() * 128)) }), instance(reg, `sort-${i + 1}`, 'sort'), instance(reg, `counts-${i + 1}`, 'readout'),
  ]);
  return [
    { name: 'synthetic: parameters', doc: graph(params.flat(), params.map(([a, b]) => edge(a.id, 'signal', b.id, 'a'))) },
    { name: 'synthetic: state', doc: graph(state, []) },
    { name: 'synthetic: node limit', doc: graph(limit.flat(), limit.flatMap(([k, s0, c]) => [edge(k.id, 'keys', s0.id, 'in'), edge(s0.id, 'counts', c.id, 'in')])) },
  ];
}

/** docs/flowlink-sizes.md, whole: `npm run flow -- sizes --markdown`; a test refuses a stale file. */
export function sizesMarkdown(reg: Registry = REGISTRY): string {
  const rows = linkSizes(SITE, reg);
  const pct = (a: number, b: number) => `${Math.round((100 * a) / b)} %`;
  return [
    '# FlowLink sizes',
    '',
    'Generated by `npm run flow -- sizes --markdown` from the encoders in `src/flow/link.ts` and',
    '`src/flow/graph.ts`; `test/flow-identity.test.ts` refuses this file when it is stale. Every',
    'number is the length in characters of the whole URL at',
    `\`${SITE}\`, or a size in bytes where the column says so. The graphs are the`,
    'editor\'s examples (`src/flow/presets.ts`) and three seeded graphs the examples do not reach',
    '(`benchGraphs` in `src/flow/cli.ts`). Design: `docs/rfc/0002-flowlink-v2.md` §10.',
    '',
    '| graph | nodes | edges | v1 JSON bytes | v1 URL | v2 canonical JSON bytes | v2 URL, codec j | v2 URL, shortest codec | codecs chosen (g, p, ui) | v2 against v1 | v2 without positions | v2 without positions, pinned defaults |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |',
    ...rows.map((r) => `| ${r.preset} | ${r.nodes} | ${r.edges} | ${r.v1Json} | ${r.v1Url} | ${r.v2CanonicalJson} | ${r.v2JsonUrl} | ${r.v2Url} | ${r.v2Codecs} | ${pct(r.v2Url, r.v1Url)} | ${r.v2NoUiUrl} | ${r.v2PinnedNoUiUrl} |`),
    '',
    'Reading it: codec `j` alone (JSON as base64url) is about the size of version 1, because the',
    'parts repeat their schema ids and write every parameter. Codec `d` (raw DEFLATE primed with the',
    'wire\'s own words) is what makes a version 2 link shorter; the encoder writes whichever token is',
    'shorter for each part. A version 2 link also carries a sixteen-digit check (`h`), counted above.',
    `The site shares a link of at most ${URL_BUDGET} characters (\`URL_BUDGET\`); past it the editor`,
    'refuses to copy and points to Export JSON.',
    '',
  ].join('\n');
}

/** Bounds on a caller's graph: refused past them, never truncated. */
export const KERNEL_LIMITS = { vertices: 5000, edges: 50000, trace: 200000 } as const;

const isInt = (x: unknown, lo: number, hi: number): x is number => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/**
 * A caller's graph for a graph-engine kernel: `{ n, edges: [{ u, v, w?|len?, cap?, cost? }],
 * directed?, s?, t?, side?, params? }`. Every field is checked; a graph that is not well formed
 * is refused with the field named, never repaired.
 */
export function graphFromInput(raw: unknown, k: GraphKernel): { g: Graph; params: Record<string, unknown> } | string {
  if (!raw || typeof raw !== 'object') return 'the input must be a JSON object';
  const r = raw as Record<string, unknown>;
  if (!isInt(r.n, 1, KERNEL_LIMITS.vertices)) return `n must be an integer from 1 to ${KERNEL_LIMITS.vertices}`;
  const n = r.n;
  if (!Array.isArray(r.edges) || r.edges.length > KERNEL_LIMITS.edges) return `edges must be a list of at most ${KERNEL_LIMITS.edges}`;
  const edges: [number, number, number][] = []; const cap: number[] = []; const cost: number[] = [];
  for (const [i, e] of r.edges.entries()) {
    const x = e as Record<string, unknown>;
    if (!isInt(x?.u, 0, n - 1) || !isInt(x?.v, 0, n - 1)) return `edges[${i}]: u and v must be vertices 0..${n - 1}`;
    const w = x.w ?? x.len ?? 1;
    if (!isNum(w)) return `edges[${i}]: w (or len) must be a finite number`;
    if (x.cap !== undefined && !(isNum(x.cap) && x.cap >= 0)) return `edges[${i}]: cap must be a non-negative number`;
    if (x.cost !== undefined && !isNum(x.cost)) return `edges[${i}]: cost must be a finite number`;
    edges.push([x.u, x.v, w]); cap.push((x.cap as number | undefined) ?? 1); cost.push((x.cost as number | undefined) ?? 1);
  }
  const s = r.s ?? 0; const t = r.t ?? n - 1;
  if (!isInt(s, 0, n - 1) || !isInt(t, 0, n - 1)) return `s and t must be vertices 0..${n - 1}`;
  let truth: number[] | undefined;
  if (r.side !== undefined) {
    if (!Array.isArray(r.side) || r.side.length !== n || !r.side.every((v) => v === 0 || v === 1)) return 'side must list 0 or 1 for every vertex';
    truth = r.side as number[];
  }
  if (r.params !== undefined && (typeof r.params !== 'object' || r.params === null || Array.isArray(r.params))) return 'params must be an object';
  const params = (r.params ?? {}) as Record<string, unknown>;
  const known = new Set((k.params ?? []).map((d) => d.key));
  for (const key of Object.keys(params)) if (!known.has(key)) return `params.${key} is not a parameter of this kernel (it has: ${[...known].join(', ') || 'none'})`;
  // positions only matter to a drawing; a circle keeps every kernel's geometry well defined
  const x = Array.from({ length: n }, (_, i) => 0.5 + 0.45 * Math.cos((2 * Math.PI * i) / n));
  const y = Array.from({ length: n }, (_, i) => 0.5 + 0.45 * Math.sin((2 * Math.PI * i) / n));
  const g = build(k.inputs[0], x, y, edges, r.directed === undefined ? DIRECTED.has(k.inputs[0]) : Boolean(r.directed), { s, t, cap, cost, ...(truth ? { truth } : {}) });
  return { g, params };
}

const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) => (ArrayBuffer.isView(x) ? Array.from(x as unknown as ArrayLike<number>) : x)));

/**
 * Run one catalogue kernel on a caller's data with the engine and the code its plate runs: its
 * result, the engine's counts, its report, and with `trace` the recorded operations
 * ([op, a, b, x, y] per event) for an overlay. A graph kernel reads a graph, a grid kernel its
 * `fromData`, any other kernel the data form it declares (src/core/solve.ts); the rest refuse.
 */
export async function runKernel(id: string, text: string, opt: { trace?: boolean; seed?: number } = {}) {
  const e = ENTRIES.find((x) => x.id === id && x.status === 'live');
  if (!e) return { ok: false as const, errors: [`no live catalogue entry ${id}`] };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (err) { return { ok: false as const, errors: [`the input is not JSON: ${(err as Error).message}`] }; }
  if (e.engine === 'grid') return gridKernel(e, (await kernelLoader(e)()) as GridKernel, raw);
  if (e.engine !== 'graph') return solved(e, await loadOrNull(e), raw);
  const k = (await kernelLoader(e)()) as GraphKernel;
  const parsed = graphFromInput(raw, k);
  if (typeof parsed === 'string') return { ok: false as const, errors: [parsed] };
  const { g, params } = parsed;
  const opts: Options = { s: g.s, t: g.t, p: { ...defaultParams(k), ...(params as Options['p']) } };
  const t = graphTrace(k, g, opts, opt.seed ?? 1, k.cap ?? EVENT_CAP, Boolean(opt.trace));
  if (t.truncated) return { ok: false as const, errors: [`${e.title} stopped at the event cap on this graph`] };
  const events = opt.trace ? Array.from({ length: Math.min(t.length, KERNEL_LIMITS.trace) }, (_, i) => Array.from(t.events.slice(5 * i, 5 * i + 5))) : undefined;
  return {
    ok: true as const,
    kernel: { id: e.id, title: e.title, goal: k.goal, plate: `#/p/${e.id}` },
    graph: { n: g.n, m: g.m, directed: g.directed, s: g.s, t: g.t },
    params: opts.p,
    result: plain(t.result),
    counts: t.counts,
    work: graphWork(t.counts),
    ...(k.report && t.result !== undefined ? { report: k.report(t.result, g, opts) } : {}),
    ...(events ? { trace: { events: events.length, truncated: t.length > KERNEL_LIMITS.trace, format: '[op, a, b, x, y]', ops: events } } : {}),
  };
}

/**
 * The kernels `runKernel` reads caller data for: every graph kernel, every grid kernel with a
 * `fromData`, and every kernel of any other engine that declares a data form (src/core/solve.ts).
 */
export async function runnable() {
  const out: Record<string, unknown>[] = [];
  for (const e of ENTRIES.filter((x) => x.engine !== 'graph' && x.status === 'live').sort((a, b) => a.id.localeCompare(b.id))) {
    const k = await loadOrNull(e);
    if (e.engine === 'grid' && (k as GridKernel | null)?.fromData) out.push({ id: e.id, title: e.title, engine: 'grid', input: 'the kernel\'s data form (see its fromData)' });
    const form = (k as { data?: DataForm } | null)?.data;
    if (form) out.push({ id: e.id, title: e.title, engine: e.engine, input: form.input });
  }
  for (const e of ENTRIES.filter((x) => x.engine === 'graph' && x.status === 'live').sort((a, b) => a.id.localeCompare(b.id))) {
    const k = (await kernelLoader(e)()) as GraphKernel;
    out.push({ id: e.id, title: e.title, engine: 'graph', goal: k.goal, shape: k.inputs[0], params: (k.params ?? []).map((d) => ({ key: d.key, value: d.value })) });
  }
  return out;
}

/** A custom plate's headless data form, next to its plate: algorithms/<id>/plate/data.ts (or src/plates/<id>/data.ts). */
const PLATE_DATA = {
  ...import.meta.glob('../plates/*/data.ts'),
  ...import.meta.glob('../../algorithms/*/plate/data.ts'),
} as Record<string, () => Promise<{ data?: DataForm }>>;

/** An entry's kernel module (a custom plate's data.ts), or null for an entry with neither. */
async function loadOrNull(e: Entry): Promise<unknown> {
  if (e.engine === 'custom') {
    const load = PLATE_DATA[`../../algorithms/${e.id}/plate/data.ts`] ?? PLATE_DATA[`../plates/${e.id}/data.ts`];
    return load ? load() : null;
  }
  try { return await kernelLoader(e)(); } catch { return null; }
}

/** A kernel of any engine on a caller's data, through the data form it declares. */
function solved(e: Entry, k: unknown, raw: unknown) {
  const form = (k as { data?: DataForm } | null)?.data;
  if (!form) return { ok: false as const, errors: [`${e.title} (${e.engine} engine) has no data form yet; it runs on its seeded instance only`] };
  const r = form.solve(raw);
  if (typeof r === 'string') return { ok: false as const, errors: [r] };
  return { ok: true as const, kernel: { id: e.id, title: e.title, engine: e.engine, plate: `#/p/${e.id}` }, input: form.input, result: plain(r) };
}

/** A grid kernel on a caller's data, through the kernel's own `fromData`: result, readouts, work. */
function gridKernel(e: Entry, k: GridKernel, raw: unknown) {
  if (!k.fromData) return { ok: false as const, errors: [`${e.title} has no data form yet; it runs on its seeded instance only`] };
  const inst = k.fromData(raw);
  if (typeof inst === 'string') return { ok: false as const, errors: [inst] };
  const t = gridTrace(inst);
  if (t.truncated) return { ok: false as const, errors: [`${e.title}: the run reached the trace's event cap`] };
  return {
    ok: true as const,
    kernel: { id: e.id, title: e.title, plate: `#/p/${e.id}` },
    input: inst.input,
    result: plain(t.outcome?.result),
    summary: t.outcome?.summary,
    readouts: Object.fromEntries(k.readouts.map((m) => [m.name, m.of(t.tally)])),
    work: t.tally.work,
  };
}
