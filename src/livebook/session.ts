// A notebook session (ADR 0015): the local execution state of one document. The document says
// what should run; the session holds what did, per cell, and why each cell is in the state it is
// in; the evidence is the record of what ran, with which inputs, on which build. A shared document
// never carries a session: results stay in this browser (IndexedDB, keyed by fingerprint).
//
// Cell states:
//   not_evaluated  no result, and something it reads has none either
//   ready          no result, and everything it reads has one: it can run now
//   running        in its lane's worker now
//   evaluated      its result is for its current fingerprint (computed now, or from the cache)
//   stale          it has a result, for another fingerprint: shown, labelled, never evidence
//   blocked        it cannot run: a cell it reads failed, a diagnostic, a pin, an untrusted import
//   failed         it ran and was refused, threw, or an assertion did not hold
//   cancelled      it was running when the run was cancelled
//
// Evaluating a cell evaluates what it reads first; a cell whose fingerprint has a result is not run
// again unless forced (Re-evaluate). Each lane (the main line, each branch) has its own worker, so
// a branch runs beside the main line and a failed or cancelled branch touches nothing outside it.
import { sha256Hex } from '../core/data';
import { BUILD } from '../flow/build';
import { flowRef, type FlowRef } from './flow';
import { cells, type Cell, type Doc, type Lock, serialize } from './format';
import { closure, downstream, FORBIDDEN_KEYS, fingerprints, graph, safePath, type Graph } from './graph';
import type { LabClient } from './client';
import type { ContractError, Envelope } from './lab';

export type Status = 'not_evaluated' | 'ready' | 'running' | 'evaluated' | 'stale' | 'blocked' | 'failed' | 'cancelled';

export interface View { kind: string; key?: string; keys?: string[]; of?: string[]; fields?: string[]; columns?: string[] }

export interface Param {
  path: string; label: string; type: 'integer' | 'number' | 'boolean' | 'string' | 'point' | 'json';
  default: unknown; min?: number; max?: number; step?: number; unit?: string; help?: string; options?: unknown[]; max_items?: number;
}

export interface CapabilityCard {
  id: string; contract_version: number; title: string; summary: string; catalogue: string[];
  input_schema: unknown; output_schema: unknown; examples: { name: string; input: unknown }[];
  cell: {
    origin: { kind: 'rust' | 'rhai'; digest?: string; entry?: string | null; package?: string; check?: boolean; version?: string };
    contract_digest: string; params: Param[]; views: View[];
  };
}

export interface Manifest { schema: string; capabilities: CapabilityCard[] }

/** What a run was, for the evidence. */
export interface Ran {
  at: string; ms: number; lab: string;
  capability?: string; version?: number; contract_digest?: string; origin_digest?: string; input_digest?: string;
}

export interface Assertion { name: string; ok: boolean }

export interface Result {
  fp: string; value: unknown; views: View[]; prints: string[];
  /** The capability's own invariant on this run: true, false, or null when it has none. */
  check: boolean | null;
  assertions?: Assertion[];
  input?: unknown;
  output_digest: string; ran: Ran;
  /** A notebook cell's sub-run evidence. */
  evidence?: Evidence;
}

export interface CellState {
  status: Status;
  result?: Result;
  /** Where the result shown came from. */
  origin?: 'computed' | 'cache';
  error?: ContractError;
  reason?: string;
  /** The fingerprint the outcome (a failure, a cancellation) is for; a failure of an earlier
   * definition is not the cell's state now. */
  fp?: string;
}

export interface Cache {
  get(fp: string): Promise<Result | undefined>;
  put(fp: string, r: Result): Promise<void>;
}

export interface Evidence {
  schema: 'algoglyph.evidence/v1';
  document: { id: string; kind: string; title: string; digest: string };
  lab: string; at: string;
  cells: {
    id: string; section: string; kind: string; status: Status; origin?: string; fp: string;
    capability?: string; version?: number; contract_digest?: string; origin_digest?: string;
    input_digest?: string; output_digest?: string; check?: boolean | null; assertions?: Assertion[];
    ms?: number; ran_at?: string; error?: ContractError; reason?: string;
  }[];
  summary: { cells: number; evaluated: number; computed: number; cached: number; stale: number; failed: number; blocked: number; assertions_passed: number; assertions_failed: number; checks_passed: number; checks_failed: number };
}

export interface SessionOptions {
  /** A fresh client for a lane. */
  lab: () => LabClient;
  manifest: Manifest;
  /** The lab module's digest: the execution environment. */
  labDigest: string;
  cache?: Cache;
  /** An imported document is not trusted until the reader says so. */
  trusted: boolean;
  /** The livebooks a notebook cell may run: their text, by id (shipped ones only). */
  books?: (id: string) => string | undefined;
  /** Digests of the function blocks' code this reader wrote or allowed in the flow studio. */
  flowAllowed?: () => string[];
  now?: () => string;
}

const stable = (v: unknown): string => JSON.stringify(v ?? null, (_, x) => (
  x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Record<string, unknown>)[k]])) : x));

export const digestOf = (v: unknown): string => `sha256:${sha256Hex(stable(v))}`;

/** The value at a dotted path (`grid.width`, `path.0`). */
export function at(v: unknown, path: string): unknown {
  if (!path) return v;
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' && !FORBIDDEN_KEYS.has(k) && Object.hasOwn(o, k)
    ? (o as Record<string, unknown>)[k] : undefined), v);
}

/** A copy of a map with the value at a dotted path set. */
export function setAt(v: unknown, path: string, x: unknown): Record<string, unknown> {
  if (!safePath(path)) throw Object.assign(new Error(`'${path}' is not a path a request may set`), { reason: 'unsafe_path' });
  const root = structuredClone((v && typeof v === 'object' ? v : {}) as Record<string, unknown>);
  const keys = path.split('.');
  let o: Record<string, unknown> = root;
  for (const k of keys.slice(0, -1)) {
    if (!Object.hasOwn(o, k) || !o[k] || typeof o[k] !== 'object') o[k] = {};
    o = o[k] as Record<string, unknown>;
  }
  o[keys[keys.length - 1]] = x;
  return root;
}

/** The assertions an assert cell's value states: a boolean, or a map of booleans. */
export function assertionsOf(v: unknown): Assertion[] | string {
  if (typeof v === 'boolean') return [{ name: 'holds', ok: v }];
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'an assert cell returns a boolean or a map of booleans';
  const out: Assertion[] = [];
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (typeof x !== 'boolean') return `'${k}' is not a boolean`;
    out.push({ name: k, ok: x });
  }
  return out.length ? out : 'an assert cell states at least one assertion';
}

/** The lock a document's cells need now: every capability they name, pinned, and the lab module
 * when given (an exported copy records it; a shipped document does not, as every build has its own). */
export function lockOf(doc: Doc, manifest: Manifest, lab?: string): Lock {
  const caps: Lock['capabilities'] = {};
  for (const { cell } of cells(doc)) {
    if (cell.kind !== 'smart' || !cell.capability || cell.capability.startsWith('user.')) continue;
    const c = manifest.capabilities.find((x) => x.id === cell.capability);
    if (!c) continue;
    caps[c.id] = { version: c.contract_version, contract_digest: c.cell.contract_digest, ...(c.cell.origin.digest ? { digest: c.cell.origin.digest } : {}) };
  }
  return { ...(lab ? { lab } : {}), capabilities: caps };
}

/** Both lab builds of a document written against another one than this, or null when its lock
 * names this build or none. Such a document runs; it is said, not refused (ADR 0036). */
export function otherLab(lock: Lock, labDigest: string): { locked: string; build: string } | null {
  return lock.lab && lock.lab !== labDigest ? { locked: String(lock.lab), build: labDigest } : null;
}

type Listener = (id: string | null) => void;

export class Session {
  doc!: Doc;
  g!: Graph;
  fps = new Map<string, string>();
  readonly states = new Map<string, CellState>();
  private lanes = new Map<string, { client: LabClient; chain: Promise<unknown>; installed: Set<string> }>();
  /** The sessions notebook cells are running now. */
  private subs = new Set<Session>();
  /** The workflows flow cells are running now (src/flow/runtime.ts). */
  private flows = new Set<{ cancel(): void }>();
  private gen = 0;
  private listeners = new Set<Listener>();
  trusted: boolean;
  /** Sections a reader approved in this tab (a runbook's approval gates); never in a document. */
  readonly approved = new Set<string>();

  constructor(doc: Doc, private opts: SessionOptions) {
    this.trusted = opts.trusted;
    this.setDoc(doc);
  }

  get manifest(): Manifest {
    return this.opts.manifest;
  }

  get labDigest(): string {
    return this.opts.labDigest;
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(id: string | null) {
    for (const fn of this.listeners) fn(id);
  }

  card(id: string): CapabilityCard | undefined {
    return this.opts.manifest.capabilities.find((c) => c.id === id);
  }

  private pin = (capability: string): string => {
    // an installed package is a cell this one reads: its source is already in the fingerprint
    if (capability.startsWith('user.')) return 'package';
    const c = this.card(capability);
    return c ? `${c.contract_version}|${c.cell.contract_digest}|${c.cell.origin.digest ?? c.cell.origin.version ?? ''}` : 'missing';
  };

  /** Take a new version of the document: what changed, and only that, goes stale. */
  setDoc(doc: Doc): void {
    this.doc = doc;
    this.g = graph(doc);
    // a notebook cell's result is the run of a livebook: that livebook's text is part of it
    // a flow cell runs the page's own nodes, which the lab's digest does not cover: the build does
    this.fps = fingerprints(this.g, this.pin, this.opts.labDigest, (c) => (c.kind === 'notebook'
      ? `sha256:${sha256Hex(this.opts.books?.(c.source.trim()) ?? '')}` : c.kind === 'flow' ? BUILD : ''));
    for (const id of [...this.states.keys()]) if (!this.g.nodes.has(id)) this.states.delete(id);
    this.refresh();
    this.emit(null);
  }

  /** Recompute the derived states: stale, blocked, ready, not evaluated. A cell that ran keeps
   * its outcome; one that has none is blocked when it cannot run (a diagnostic, a pin, trust, an
   * approval, a cell it reads that failed or is blocked), ready when all it reads is evaluated. */
  private refresh(): void {
    for (const id of this.g.order) {
      const st = this.states.get(id) ?? { status: 'not_evaluated' as Status };
      const fp = this.fps.get(id)!;
      if (st.status === 'running') continue;
      const current = st.result?.fp === fp;
      if (st.status === 'evaluated' && current) continue;
      if ((st.status === 'failed' || st.status === 'cancelled') && (st.fp ?? st.result?.fp) === fp) continue;
      if (st.status === 'stale' && current) {
        // the edit was undone: the result is for this definition again
        this.states.set(id, { status: 'evaluated', result: st.result, origin: st.origin });
        continue;
      }
      if (st.result && !current && ['evaluated', 'stale', 'failed', 'cancelled'].includes(st.status)) {
        this.states.set(id, { status: 'stale', result: st.result, origin: st.origin, reason: 'its definition, or something it reads, changed since this result' });
        continue;
      }
      // no outcome for this definition (a failure of an earlier one included): derive it
      const kept = { ...(st.result ? { result: st.result, origin: st.origin } : {}) };
      const why = this.blockedBecause(id);
      if (why) {
        this.states.set(id, { status: 'blocked', ...kept, reason: why });
        continue;
      }
      const deps = this.g.nodes.get(id)!.deps;
      const dead = deps.filter((d) => ['failed', 'blocked'].includes(this.states.get(d)?.status ?? ''));
      if (dead.length) {
        this.states.set(id, { status: 'blocked', ...kept, reason: `it reads ${dead.join(', ')}, which did not evaluate` });
        continue;
      }
      const ok = deps.every((d) => this.states.get(d)?.status === 'evaluated');
      this.states.set(id, { status: ok ? 'ready' : 'not_evaluated', ...kept });
    }
  }


  /** Why a cell cannot run, before it is tried; '' when it can. */
  blockedBecause(id: string): string {
    const node = this.g.nodes.get(id);
    if (!node) return 'no such cell';
    const diag = this.g.diags.find((d) => d.cell === id || (d.section !== undefined && d.section === node.section.id));
    if (diag) return diag.message;
    if (!this.trusted) return 'an imported document: preview only until you trust it';
    const c = node.cell;
    if (c.kind === 'foreign') return 'an Elixir cell: it runs in Elixir Livebook, not here';
    if (c.kind === 'smart' && c.capability && !c.capability.startsWith('user.')) {
      const card = this.card(c.capability);
      if (!card) return `this build has no capability ${c.capability}`;
      const unknown = Object.keys(c.bind ?? {}).filter((b) => !card.cell.params.some((p) => p.path === b || p.path.startsWith(`${b}.`)));
      if (unknown.length) return `binds ${unknown.join(', ')}, which ${unknown.length > 1 ? 'are no parameters' : 'is no parameter'} of ${c.capability}`;
      if (card.contract_version !== c.version) return `${c.capability} is version ${card.contract_version} here; the cell asks for ${c.version}`;
      const pin = this.doc.lock.capabilities[c.capability];
      if (pin && pin.contract_digest !== card.cell.contract_digest) {
        return `pinned to contract ${pin.contract_digest.slice(7, 19)}, this build has ${card.cell.contract_digest.slice(7, 19)}: update the lock to accept it`;
      }
      if (pin && pin.digest && card.cell.origin.digest && pin.digest !== card.cell.origin.digest) {
        return `pinned to source ${pin.digest.slice(7, 19)}, this build has ${card.cell.origin.digest.slice(7, 19)}: update the lock to accept it`;
      }
    }
    if (this.doc.kind === 'runbook' && node.section.step?.approval && !this.approved.has(node.section.id)) {
      return `its step waits for approval: ${node.section.step.approval}`;
    }
    return '';
  }

  /** Accept what this build has as the document's pins. */
  updateLock(): void {
    this.setDoc({ ...this.doc, lock: lockOf(this.doc, this.opts.manifest, this.opts.labDigest) });
  }

  trust(): void {
    this.trusted = true;
    this.refresh();
    this.emit(null);
  }

  approve(sectionId: string): void {
    this.approved.add(sectionId);
    this.refresh();
    this.emit(null);
  }

  /** Results this browser kept for the cells' current fingerprints, shown as cached. */
  async restore(): Promise<number> {
    // an untrusted preview shows nothing as evaluated, not even what this browser computed before
    if (!this.opts.cache || !this.trusted) return 0;
    let n = 0;
    for (const id of this.g.order) {
      if (this.states.get(id)?.status === 'evaluated') continue;
      const r = await this.opts.cache.get(this.fps.get(id)!);
      if (r) {
        this.states.set(id, { status: 'evaluated', result: r, origin: 'cache' });
        n++;
      }
    }
    this.refresh();
    this.emit(null);
    return n;
  }

  private lane(id: string) {
    let l = this.lanes.get(id);
    if (!l) {
      l = { client: this.opts.lab(), chain: Promise.resolve(), installed: new Set() };
      this.lanes.set(id, l);
    }
    return l;
  }

  /** Evaluate cells and what they read. `force` runs the named cells again even with a result. */
  async evaluate(ids: string[], force = false): Promise<void> {
    const gen = this.gen;
    const forced = new Set(force ? ids : []);
    const plan = closure(this.g, ids);
    const done = new Map<string, Promise<boolean>>();
    const run = (id: string): Promise<boolean> => {
      let p = done.get(id);
      if (!p) {
        p = this.step(id, run, forced.has(id), gen);
        done.set(id, p);
      }
      return p;
    };
    await Promise.all(plan.map(run));
    if (gen === this.gen) this.refresh();
    this.emit(null);
  }

  private async step(id: string, run: (id: string) => Promise<boolean>, force: boolean, gen: number): Promise<boolean> {
    const node = this.g.nodes.get(id)!;
    const deps = await Promise.all(node.deps.map(run));
    if (gen !== this.gen) return false;
    const fp = this.fps.get(id)!;
    const prev = this.states.get(id);
    if (deps.some((ok) => !ok)) {
      const which = node.deps.filter((_, i) => !deps[i]);
      this.states.set(id, { status: 'blocked', result: prev?.result, origin: prev?.origin, reason: `it reads ${which.join(', ')}, which did not evaluate` });
      this.emit(id);
      return false;
    }
    if (!force && prev?.status === 'evaluated' && prev.result?.fp === fp) return true;
    const why = this.blockedBecause(id);
    if (why) {
      this.states.set(id, { status: 'blocked', result: prev?.result, origin: prev?.origin, reason: why });
      this.emit(id);
      return false;
    }
    if (!force && this.opts.cache) {
      const r = await this.opts.cache.get(fp);
      if (gen !== this.gen) return false;
      if (r) {
        this.states.set(id, { status: 'evaluated', result: r, origin: 'cache' });
        this.emit(id);
        return true;
      }
    }
    const lane = this.lane(node.lane);
    const job = lane.chain.then(() => (gen === this.gen ? this.runCell(id, gen) : false));
    lane.chain = job.catch(() => undefined);
    return job;
  }

  private value(id: string): unknown {
    return this.states.get(id)?.result?.value;
  }

  private async runCell(id: string, gen: number): Promise<boolean> {
    const node = this.g.nodes.get(id)!;
    const c = node.cell;
    const fp = this.fps.get(id)!;
    const prev = this.states.get(id);
    this.states.set(id, { status: 'running', result: prev?.result, origin: prev?.origin });
    this.emit(id);
    const lane = this.lane(node.lane);
    // a cell's time is its own: the lab's start is waited for before the clock
    const up = await lane.client.ready();
    const t0 = performance.now();
    const ran: Ran = { at: (this.opts.now ?? (() => new Date().toISOString()))(), lab: this.opts.labDigest, ms: 0 };
    let out: { value: unknown; views: View[]; prints: string[]; check: boolean | null; input?: unknown; evidence?: Evidence } | null = null;
    let error: ContractError | undefined;
    const ask = async (req: Parameters<LabClient['ask']>[0]): Promise<Envelope<unknown>> => lane.client.ask(req);
    const fail = (e: ContractError) => { error = e; };
    try {
      if (!up.ok) fail(up.error);
      else if (c.kind === 'input') {
        const value = JSON.parse(c.source);
        const env = await ask({ op: 'views', value });
        if (env.ok) out = { value, views: env.result as View[], prints: [], check: null };
        else fail(env.error);
      } else if (c.kind === 'smart') {
        let input: unknown = JSON.parse(c.source);
        for (const [path, ref] of Object.entries(c.bind ?? {})) {
          const [cell, ...rest] = ref.split('.');
          const x = at(this.value(cell), rest.join('.'));
          if (x === undefined) throw Object.assign(new Error(`${ref} has no value`), { reason: 'unbound' });
          input = setAt(input, path, x);
        }
        const cap = c.capability!;
        if (cap.startsWith('user.')) await this.ensureInstalled(node.lane, cap.slice(5));
        const card = this.card(cap);
        ran.capability = cap;
        ran.version = c.version;
        ran.contract_digest = card?.cell.contract_digest;
        ran.origin_digest = card?.cell.origin.digest;
        ran.input_digest = digestOf(input);
        const env = await ask({ op: 'invoke', id: cap, input });
        if (env.ok) {
          const r = env.result as { output: unknown; check: boolean | null | { error: string } };
          const views = await ask({ op: 'views', value: r.output });
          out = {
            value: r.output, input, views: views.ok ? (views.result as View[]) : (card?.cell.views ?? []), prints: [],
            check: typeof r.check === 'boolean' ? r.check : null,
          };
          if (r.check === false) fail({ code: 'check_failed', reason: 'check_failed', field: null, message: `the result fails ${cap}'s own check` });
          // a check that could not run is no evidence either way: the result is not shown as checked
          else if (r.check && typeof r.check === 'object') fail({ code: 'check_failed', reason: 'check_error', field: null, message: `${cap}'s own check did not complete: ${r.check.error}` });
        } else fail(env.error);
      } else if (c.kind === 'rhai' || c.kind === 'assert') {
        const scope: Record<string, unknown> = {};
        for (const d of node.deps) {
          // a package it calls is installed into this lane's worker first (a fresh worker has none)
          if (this.g.nodes.get(d)?.cell.kind === 'package') await this.ensureInstalled(node.lane, d);
          scope[d] = this.value(d) ?? null;
        }
        ran.input_digest = digestOf(scope);
        const env = await ask({ op: 'eval', script: c.source, scope });
        if (env.ok) {
          const r = env.result as { value: unknown; prints: string[]; views: View[] };
          out = { value: r.value, views: r.views, prints: r.prints, check: null };
        } else fail(env.error);
      } else if (c.kind === 'package') {
        const env = await ask({ op: 'install', name: c.id, source: c.source });
        if (env.ok) {
          const r = env.result as { descriptor: { id: string; title: string; summary: string; contract_version: number }; cell: CapabilityCard['cell'] };
          lane.installed.add(c.id);
          ran.origin_digest = r.cell.origin.digest;
          this.opts.manifest.capabilities = [
            ...this.opts.manifest.capabilities.filter((x) => x.id !== r.descriptor.id),
            { ...(r.descriptor as unknown as CapabilityCard), cell: r.cell },
          ];
          out = {
            value: { id: r.descriptor.id, title: r.descriptor.title, summary: r.descriptor.summary, version: r.descriptor.contract_version, digest: r.cell.origin.digest, params: r.cell.params.map((p) => p.path) },
            views: [{ kind: 'readouts', keys: ['id', 'title', 'version', 'digest'] }], prints: [], check: null,
          };
        } else fail(env.error);
      } else if (c.kind === 'notebook') {
        const text = this.opts.books?.(c.source.trim());
        if (!text) {
          fail({ code: 'invalid_input', reason: 'unknown_livebook', field: null, message: `no shipped livebook '${c.source.trim()}'` });
        } else {
          const { parse } = await import('./format');
          const sub = new Session(parse(text), { ...this.opts, trusted: true, cache: this.opts.cache });
          // cancelled or closed with this session: its workers end with ours
          this.subs.add(sub);
          await sub.evaluate(sub.g.order);
          const ev = sub.evidence();
          sub.close();
          this.subs.delete(sub);
          // cancelled while the livebook ran: nothing more is asked, the state says cancelled
          if (gen !== this.gen) throw Object.assign(new Error('cancelled'), { reason: 'cancelled' });
          out = { value: { livebook: ev.document.id, title: ev.document.title, digest: ev.document.digest, evidence: digestOf(ev), ...ev.summary }, views: [], prints: [], check: null, evidence: ev };
          const v = await ask({ op: 'views', value: out.value });
          if (v.ok) out.views = v.result as View[];
        }
      } else if (c.kind === 'flow') {
        const bound: Record<string, unknown> = {};
        for (const [path, ref] of Object.entries(c.bind ?? {})) {
          const [cell, ...rest] = ref.split('.');
          bound[path] = at(this.value(cell), rest.join('.'));
        }
        ran.input_digest = digestOf(bound);
        const { flowRuntime, runFlow } = await import('./flow-run');
        const runtime = flowRuntime(this.opts.flowAllowed?.());
        this.flows.add(runtime);
        // a source that is no reference is a diagnostic of the graph: this cell never got here with one
        const r = await runFlow(flowRef(c.source) as FlowRef, this.doc.flows, bound, runtime).finally(() => this.flows.delete(runtime));
        if (!r) fail({ code: 'cancelled', reason: 'cancelled', field: null, message: 'cancelled while running' });
        else if (!r.ok) fail({ code: 'invalid_input', reason: r.reason, field: null, message: r.message });
        else {
          ran.origin_digest = r.value.digest;
          const v = await ask({ op: 'views', value: r.value });
          out = { value: r.value, input: r.input, views: v.ok ? v.result as View[] : [], prints: [], check: null };
        }
      } else {
        fail({ code: 'invalid_input', reason: 'not_executable', field: null, message: 'this cell does not run here' });
      }
    } catch (e) {
      fail({ code: 'invalid_input', reason: (e as { reason?: string }).reason ?? 'bad_source', field: null, message: (e as Error).message });
    }
    // the worker trapped or ran out of memory: a fresh one has none of the packages installed
    if (error && (error as ContractError).reason === 'lab_failed') lane.installed.clear();
    if (gen !== this.gen) {
      this.states.set(id, { status: 'cancelled', result: prev?.result, origin: prev?.origin, reason: 'cancelled while running', fp });
      this.emit(id);
      return false;
    }
    ran.ms = Math.round(performance.now() - t0);
    let assertions: Assertion[] | undefined;
    if (out && c.kind === 'assert') {
      const a = assertionsOf(out.value);
      if (typeof a === 'string') fail({ code: 'invalid_input', reason: 'not_an_assertion', field: null, message: a });
      else {
        assertions = a;
        const bad = a.filter((x) => !x.ok).map((x) => x.name);
        if (bad.length) fail({ code: 'assertion_failed', reason: 'assertion_failed', field: null, message: `does not hold: ${bad.join(', ')}` });
      }
    }
    if (error && (error as ContractError).code === 'cancelled') {
      this.states.set(id, { status: 'cancelled', result: prev?.result, origin: prev?.origin, reason: (error as ContractError).message, fp });
      lane.installed.clear();
      this.emit(id);
      return false;
    }
    const result: Result | undefined = out ? {
      fp, value: out.value, views: out.views, prints: out.prints, check: out.check,
      ...(assertions ? { assertions } : {}), ...(out.input !== undefined ? { input: out.input } : {}),
      ...(out.evidence ? { evidence: out.evidence } : {}), output_digest: digestOf(out.value), ran,
    } : undefined;
    if (error) {
      this.states.set(id, { status: 'failed', result, origin: 'computed', error, fp });
      this.emit(id);
      return false;
    }
    this.states.set(id, { status: 'evaluated', result, origin: 'computed' });
    if (this.opts.cache && result) await this.opts.cache.put(fp, result);
    this.emit(id);
    return true;
  }

  /** Install a document's package into a lane's worker again (a fresh worker has none). */
  private async ensureInstalled(laneId: string, name: string): Promise<void> {
    const lane = this.lane(laneId);
    if (lane.installed.has(name)) return;
    const pkg = this.g.nodes.get(name)?.cell;
    if (!pkg || pkg.kind !== 'package') throw Object.assign(new Error(`no package cell '${name}' in this document`), { reason: 'unknown_package' });
    const env = await lane.client.ask({ op: 'install', name, source: pkg.source });
    if (!env.ok) throw Object.assign(new Error(env.error.message), { reason: env.error.reason });
    lane.installed.add(name);
  }

  evaluateAll(): Promise<void> {
    return this.evaluate(this.g.order);
  }

  evaluateSection(sectionId: string): Promise<void> {
    return this.evaluate(this.g.order.filter((id) => this.g.nodes.get(id)!.section.id === sectionId));
  }

  /** Every stale cell and what it reads, again. */
  evaluateStale(): Promise<void> {
    return this.evaluate(this.g.order.filter((id) => this.states.get(id)?.status === 'stale'));
  }

  /** Only what a cell reads, not the cell. */
  evaluateDeps(id: string): Promise<void> {
    return this.evaluate(this.g.nodes.get(id)?.deps ?? []);
  }

  /** Stop every lane (or one): running cells end cancelled, their workers end. */
  cancel(laneId?: string): void {
    if (laneId === undefined) this.gen++;
    for (const sub of this.subs) sub.cancel();
    // a workflow runs on the page's thread, in no lane: every cancel stops it between two nodes
    for (const f of this.flows) f.cancel();
    for (const [id, l] of this.lanes) {
      if (laneId !== undefined && id !== laneId) continue;
      l.client.cancel();
      l.installed.clear();
      l.chain = Promise.resolve();
    }
    for (const [id, st] of this.states) {
      if (st.status === 'running' && (laneId === undefined || this.g.nodes.get(id)?.lane === laneId)) {
        this.states.set(id, { ...st, status: 'cancelled', reason: 'cancelled while running', fp: this.fps.get(id) });
      }
    }
    this.emit(null);
  }

  /** Forget every result of this session (the cache is kept) and every worker. */
  reset(): void {
    this.cancel();
    this.states.clear();
    for (const l of this.lanes.values()) l.client.close();
    this.lanes.clear();
    this.refresh();
    this.emit(null);
  }

  close(): void {
    this.gen++;
    for (const f of this.flows) f.cancel();
    for (const sub of this.subs) sub.close();
    this.subs.clear();
    for (const l of this.lanes.values()) l.client.close();
    this.lanes.clear();
    this.listeners.clear();
  }

  /** The cells a change to one cell made stale (for the page to say). */
  affected(id: string): string[] {
    return downstream(this.g, id);
  }

  /** The record of what ran: every cell, its pins, digests and outcome. Stale and blocked cells
   * are listed with their state, never as evidence of a result. */
  evidence(): Evidence {
    const out: Evidence['cells'] = [];
    const s = { cells: 0, evaluated: 0, computed: 0, cached: 0, stale: 0, failed: 0, blocked: 0, assertions_passed: 0, assertions_failed: 0, checks_passed: 0, checks_failed: 0 };
    for (const id of this.g.order) {
      const node = this.g.nodes.get(id)!;
      const st = this.states.get(id) ?? { status: 'not_evaluated' as Status };
      const current = st.status === 'evaluated' || st.status === 'failed';
      const r = current ? st.result : undefined;
      s.cells++;
      if (st.status === 'evaluated') {
        s.evaluated++;
        if (st.origin === 'cache') s.cached++;
        else s.computed++;
      }
      if (st.status === 'stale') s.stale++;
      if (st.status === 'failed') s.failed++;
      if (st.status === 'blocked') s.blocked++;
      for (const a of r?.assertions ?? []) {
        if (a.ok) s.assertions_passed++;
        else s.assertions_failed++;
      }
      if (r?.check === true) s.checks_passed++;
      if (r?.check === false) s.checks_failed++;
      out.push({
        id, section: node.section.id, kind: node.cell.kind, status: st.status, fp: this.fps.get(id)!,
        ...(st.origin && current ? { origin: st.origin } : {}),
        ...(r ? {
          capability: r.ran.capability, version: r.ran.version, contract_digest: r.ran.contract_digest, origin_digest: r.ran.origin_digest,
          input_digest: r.ran.input_digest, output_digest: r.output_digest, check: r.check, assertions: r.assertions, ms: r.ran.ms, ran_at: r.ran.at,
        } : {}),
        ...(st.error ? { error: st.error } : {}), ...(st.reason ? { reason: st.reason } : {}),
      });
    }
    return {
      schema: 'algoglyph.evidence/v1',
      document: { id: this.doc.id, kind: this.doc.kind, title: this.doc.title, digest: `sha256:${sha256Hex(serialize(this.doc))}` },
      lab: this.opts.labDigest, at: (this.opts.now ?? (() => new Date().toISOString()))(), cells: out, summary: s,
    };
  }
}

/** A cell's state as words, for badges and screen readers. */
export const STATUS_WORDS: Record<Status, string> = {
  not_evaluated: 'Not evaluated', ready: 'Ready', running: 'Running', evaluated: 'Evaluated', stale: 'Stale',
  blocked: 'Blocked', failed: 'Failed', cancelled: 'Cancelled',
};

export type { Cell };
