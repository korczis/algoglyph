// Hooks: Rhai a reader writes against a package's own events, run in the browser with nothing
// compiled (ADR 0041). A hook file is a set of functions; the driver calls the ones it finds and no
// other, so every one is optional:
//
//   fn before(input)            the request the package gets; return it, changed or not
//   fn start()                  the state the other hooks share as `this` (an empty map without it)
//   fn on_event(event)          every row of the trace the package emitted, in order
//   fn on_<kind>(event)         only the rows whose `event` is <kind>, e.g. fn on_enter(event); a
//                               package whose rows carry no `event` has none, and on_event sees all
//   fn after(input, output)     the report; without it the report is the state itself
//
// The state is `this`, bound by reference: `this.count += 1` costs the same however large it is.
// A hook cannot change what is judged: `after` gets a copy of the output, and the package's own
// answer is what the independent oracle reads. Hooks run in the lab module's worker under its
// limits, with no clock, no network and no storage.
import { invokeCapability, type Contract } from '../contract/run';
import { ADAPTERS, ORACLES, preconditionFailures, type Frame, type Judgement } from '../contract/registry.mjs';
import type { LabClient } from '../livebook/client';

export interface HookRun {
  ok: boolean;
  message: string | null;
  /** The request the package ran on: the reader's, or what `before` made of it. */
  input: unknown;
  output: Record<string, unknown> | null;
  frames: Frame[];
  report: unknown;
  /** What the hooks printed. */
  prints: string[];
  /** The hook functions that were there to be called. */
  called: string[];
  /** Hooks for an event this run never had, with the events it did have: a misspelt name shows here. */
  notes: string[];
  verdict: Judgement | null;
}

/** The functions a hook file defines, by name and number of parameters. */
export function definitions(source: string): { name: string; arity: number }[] {
  const code = source.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...code.matchAll(/\bfn\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g)]
    .map(([, name, params]) => ({ name, arity: params.trim() ? params.split(',').length : 0 }));
}

const FIXED: Record<string, number> = { before: 1, start: 0, on_event: 1, after: 2 };

/** Why a hook file cannot do what it says: a hook with the wrong parameters, or one that would replace the algorithm. */
export function hookErrors(source: string, algorithm = ''): string[] {
  const taken = new Set(definitions(algorithm).map((d) => `${d.name}/${d.arity}`));
  return definitions(source).flatMap(({ name, arity }) => {
    // Rhai keeps the last definition of a name: a hook would replace the algorithm's own function
    if (taken.has(`${name}/${arity}`)) return [`fn ${name} with ${arity} parameter${arity === 1 ? '' : 's'} is the algorithm's own; give the hook file's helper another name`];
    const want = FIXED[name] ?? (name.startsWith('on_') ? 1 : undefined);
    if (want === undefined) return [];
    if (arity !== want) return [`fn ${name} takes ${want} parameter${want === 1 ? '' : 's'}, not ${arity}`];
    return [];
  });
}

/** The lines that call the hooks around one run. `trace` is the output field the contract names. */
export const hookDriver = (trace: string, hooks: readonly string[]): string => {
  const has = (f: string) => hooks.includes(f);
  const named = hooks.filter((f) => f.startsWith('on_') && f !== 'on_event');
  return [
    'let ag_output = run(input);',
    `let ag_state = ${has('start') ? 'start()' : '#{}'};`,
    ...(has('on_event') || named.length ? [
      `for ag_event in ag_output[${JSON.stringify(trace)}] {`,
      ...(has('on_event') ? ['    ag_state.on_event(ag_event);'] : []),
      ...named.map((f) => `    if type_of(ag_event) == "map" && ag_event.event == ${JSON.stringify(f.slice(3))} { ag_state.${f}(ag_event); }`),
      '}',
    ] : []),
    `let ag_report = ${has('after') ? 'ag_state.after(input, ag_output)' : 'ag_state'};`,
    '#{ output: ag_output, report: ag_report }',
  ].join('\n');
};

/** The names of the events a package's trace can hold, read from the rows it emitted. */
export const kindsOf = (rows: unknown): string[] => (Array.isArray(rows)
  ? [...new Set(rows.map((r) => (r as { event?: unknown })?.event).filter((e): e is string => typeof e === 'string'))].sort() : []);

/** Run `source` on `input` with the hooks of `hooks`; the answer is judged as it is without them. Never throws. */
export async function runHooked(lab: LabClient, contract: Contract, source: string, hooks: string, input: unknown): Promise<HookRun> {
  const { preconditions, trace, oracle, properties } = contract.declarations.contract;
  const refused = (message: string, more: Partial<HookRun> = {}): HookRun => ({ ok: false, message, input, output: null, frames: [], report: null, prints: [], called: [], notes: [], verdict: null, ...more });
  const errors = hookErrors(hooks, source);
  if (errors.length) return refused(errors.join('; '));
  const called = definitions(hooks).map((d) => d.name).filter((n) => n in FIXED || n.startsWith('on_'));
  const ask = (script: string, request: unknown) => lab.ask({ op: 'eval', script: `${source}\n${hooks}\n${script}`, scope: { input: request } });
  const prints: string[] = [];
  // the request is made first and judged by the package's own preconditions, so the algorithm never
  // runs on one it does not promise to answer
  let request = input;
  if (called.includes('before')) {
    const made = await ask('before(input)', input);
    if (!made.ok) return refused(`${made.error.reason}: ${made.error.message}`, { called });
    const r = made.result as { value: unknown; prints: string[] };
    request = r.value;
    prints.push(...r.prints);
  }
  const bad = preconditionFailures(preconditions.map((p) => p.id), request);
  if (bad.length) return refused(`${called.includes('before') ? 'before() made a request the package refuses' : 'the package refuses the request'}: ${bad.map((b) => b.message).join('; ')}`, { called, input: request, prints });
  const env = await ask(hookDriver(trace.path, called), request);
  if (!env.ok) return refused(`${env.error.reason}: ${env.error.message}`, { called, input: request, prints });
  const { value, prints: said } = env.result as { value: { output: Record<string, unknown>; report: unknown }; prints: string[] };
  prints.push(...said);
  const kinds = kindsOf(value.output[trace.path]);
  const notes = called.filter((n) => !(n in FIXED) && !kinds.includes(n.slice(3)))
    .map((n) => `${n} was never called: this run has ${kinds.length ? `the events ${kinds.join(', ')}` : 'no named events, so use on_event'}`);
  const o = ORACLES[oracle];
  try {
    return {
      ok: true, message: null, input: request, ...value, prints, called, notes,
      frames: ADAPTERS[trace.adapter].frames(value.output[trace.path]),
      verdict: o.judgeAsync
        ? await o.judgeAsync(request, value.output, properties, { invoke: (capability, request) => invokeCapability(lab, capability, request) })
        : o.judge(request, value.output, properties),
    };
  } catch (e) {
    return refused(e instanceof Error ? e.message : String(e), { called, input: request, prints });
  }
}

/** A hook file the repository ships: dropped into hooks/ (any package) or algorithms/<id>/hooks/ (one). */
export interface HookFile { name: string; title: string; path: string; source: () => Promise<string> }

const files = import.meta.glob(['../../hooks/*.rhai', '../../algorithms/*/hooks/*.rhai'], { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

/** The hook files that fit package `id`: its own first, then the general ones. Nothing lists them. */
export const hookFiles = (id: string): HookFile[] => Object.entries(files)
  .filter(([p]) => p.startsWith('../../hooks/') || p.startsWith(`../../algorithms/${id}/hooks/`))
  .sort(([a], [b]) => Number(a.startsWith('../../hooks/')) - Number(b.startsWith('../../hooks/')) || (a < b ? -1 : 1))
  .map(([p, source]) => {
    const name = p.split('/').at(-1)!.replace(/\.rhai$/, '');
    return { name, title: name.replace(/-/g, ' '), path: p.replace('../../', ''), source };
  });
