// Run an algorithm package against its contract (ADR 0031): the edited Rhai runs in the lab module
// (the Rust runtime compiled to wasm, in a worker in the IDE); the request is judged against the
// contract's preconditions first; the output is judged by the independent oracle, which lives in
// src/contract/registry.mjs and not in the script, so a rewritten `check()` cannot vouch for it.
// The package's own check is reported beside the verdict, labelled as untrusted. The trace the
// script itself emits becomes frames through the contract's adapter; nothing is synthesised.
import type { LabClient } from '../livebook/client';
import { packageSource } from './load';
import { ADAPTERS, ORACLES, preconditionFailures, type Frame, type Judgement } from './registry.mjs';

/** The part of algorithms/<id>/contract.json the browser reads. */
export interface Contract {
  schema: string;
  id: string;
  version: number;
  digest: string;
  declarations: {
    contract: {
      version: number;
      runtime: { mode: 'live' | 'run-only' };
      preconditions: { id: string; statement: string }[];
      oracle: string;
      properties: string[];
      trace: { path: string; adapter: string };
      formal: { lean?: string; relation_to_rhai: 'none' | 'model-only' | 'bridged'; scope?: string; case_theorems?: { file: string } };
      cases: string;
      walk?: { edit: { find: string; replace: string }; editViolates: string; editLabel: string; stepWord: string; lieViolates: string[] };
    };
    pedagogy: {
      objectives: string[];
      misconceptions: string[];
      exercises: { id: string; prompt: string; input?: unknown; mutations?: { find: string; replace: string }[]; violates?: string[] }[];
    };
    complexity: string | null;
  };
  sources: Record<string, string | null>;
  versions: { runtime_crate: string | null; entry_schema: string; contract_schema: string };
  registry: { validators: string[]; oracle: string; properties: string[]; adapter: string };
  evidence: { lean: { file: string; sorry_free: boolean; checked_by: string } | null; tests: string[]; e2e: string; gate: string };
  epistemics: { relation_to_rhai: string; statement: string; lean_level?: { level: number; name: string; domain?: string; evidence: string } };
  history: { version: number; digest: string }[];
}

export type Status = 'ok' | 'precondition' | 'error';

export interface Evaluation {
  status: Status;
  /** Why it did not run: the refusal of a precondition or the runtime's own error. */
  message: string | null;
  failures: { validator: string; message: string }[];
  output: Record<string, unknown> | null;
  /** The package's own check(): editable, therefore never trusted. */
  ownCheck: boolean | null;
  verdict: Judgement | null;
  frames: Frame[];
  frameError: string | null;
  ms: number;
  /** What this result was computed from, to tell a fresh result from a stale one. */
  stamp: string;
  /** The request it was computed from: a picture of its frames is drawn with this one, not with an edited one. */
  input: unknown;
}

/** A short, stable stamp of the text a result was computed from (not a security digest). */
export function stamp(source: string, input: string): string {
  let h = 5381;
  const s = `${input}\u0000${source}`;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return `${h.toString(16).padStart(8, '0')}:${s.length}`;
}

/** The lines appended to the package to run it and apply its own check. */
export const driver = [
  'let ide_output = run(input);',
  '#{ output: ide_output, check: if is_def_fn("check", 2) { check(input, ide_output) } else { () } }',
].join('\n');

/** Apply an exercise's broken-variant mutations to a source (each `find` occurs once). */
export function mutate(source: string, mutations: { find: string; replace: string }[]): string {
  let out = source;
  for (const m of mutations) {
    if (out.split(m.find).length !== 2) throw new Error(`${JSON.stringify(m.find)} does not occur exactly once in the source`);
    out = out.replace(m.find, () => m.replace);
  }
  return out;
}

/** Call another algorithm package's `run` in the same lab runtime: its own source, no edits. */
export async function invokeCapability(lab: LabClient, capability: string, request: unknown): Promise<Record<string, unknown>> {
  const id = capability.replace(/^algoglyph\./, '');
  const source = await packageSource(id);
  if (!source) throw new Error(`no package ${id}`);
  const env = await lab.ask({ op: 'eval', script: `${source}\n${driver}`, scope: { input: request } });
  if (!env.ok) throw new Error(`${capability}: ${env.error.reason}: ${env.error.message}`);
  return (env.result as { value: { output: Record<string, unknown> } }).value.output;
}

/** Run `source` on `input` under `contract`; never throws. */
export async function evaluate(lab: LabClient, contract: Contract, source: string, input: unknown, inputText = JSON.stringify(input)): Promise<Evaluation> {
  const started = performance.now();
  const base = { failures: [], output: null, ownCheck: null, verdict: null, frames: [], frameError: null, stamp: stamp(source, inputText), input } as const;
  const done = (e: Partial<Evaluation> & { status: Status }): Evaluation =>
    ({ ...base, failures: [], frames: [], message: null, ms: performance.now() - started, ...e });
  const c = contract.declarations.contract;
  const failures = preconditionFailures(c.preconditions.map((p) => p.id), input);
  if (failures.length) return done({ status: 'precondition', failures, message: failures.map((f) => f.message).join('; ') });
  const env = await lab.ask({ op: 'eval', script: `${source}\n${driver}`, scope: { input } });
  if (!env.ok) return done({ status: 'error', message: `${env.error.reason}: ${env.error.message}` });
  const value = (env.result as { value: { output: Record<string, unknown>; check: unknown } }).value;
  const output = value.output;
  const oracle = ORACLES[c.oracle];
  // an oracle may call another package through the same lab runtime (a second, independent judge)
  const verdict = oracle.judgeAsync
    ? await oracle.judgeAsync(input, output, c.properties, { invoke: (capability, request) => invokeCapability(lab, capability, request) })
    : oracle.judge(input, output, c.properties);
  let frames: Frame[] = [];
  let frameError: string | null = null;
  try { frames = ADAPTERS[c.trace.adapter].frames((output as Record<string, unknown>)[c.trace.path]); } catch (e) { frameError = e instanceof Error ? e.message : String(e); }
  return done({ status: 'ok', output, ownCheck: value.check === true ? true : value.check === false ? false : null, verdict, frames, frameError });
}
