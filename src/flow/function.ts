// A block that is a function (ADR 0045): what computes it is a backend (Rhai written in the studio
// today), what the graph sees of it is a contract, and the two meet nowhere else. Deriving the
// contract from the function and running it under that contract are Rust, in the lab's wasm module
// (crates/algoglyph-runtime/src/block.rs). Here is only what the page must do itself: read a
// contract from a document before any module is loaded, ask the reader about foreign code, and hand
// values over.
//
// The contract travels in the node's state beside the source, so a link or a file carries the
// block whole. One that came with a document is a claim: the lab derives it again before every run
// and refuses the run when they differ. Code from a link runs only after the reader allowed it
// (owner decision, ADR 0045), by digest, so any change of the source is asked about again.
import type { ParamDef, Params } from '../core/plate';
import { sha256Hex, utf8Length } from '../core/data';
import { ask } from './lab';
import { Wait, type NodeDef, type PortDecl, type Surface } from './node';
import type { PortType, Value } from './types';

/** One end of a block, as block.rs derives it (`Port`). */
export interface ContractPort {
  id: string;
  /** The field of the request or the result, when the id could not be its name. */
  from?: string;
  label: string;
  kind: 'series' | 'scalar' | 'record';
  unit?: string;
  index?: string;
  fields?: string[];
}

/** A setting that is not wired (block.rs `Param`). */
export type ContractParam =
  | { kind: 'range'; key: string; label: string; min: number; max: number; step: number; value: number }
  | { kind: 'toggle'; key: string; label: string; value: boolean }
  | { kind: 'select'; key: string; label: string; options: string[]; value: string };

/** What the graph sees of a function (block.rs `Contract`): derived, never written by hand. */
export interface Contract {
  title: string;
  summary: string;
  inputs: ContractPort[];
  outputs: ContractPort[];
  params: ContractParam[];
}

export interface FunctionState {
  backend: string;
  /** What the backend runs: the Rhai source; for a remote backend, its address. */
  source: string;
  contract: Contract;
}

/** What a run hands to a port and gets from one, as block.rs reads and writes it. */
export type Wire = number | { values: number[]; start: number; step: number };
export type Given = Wire | { label: string; value: number; unit: string }[];

/**
 * One way to compute a function. A backend derives the contract of a source and runs it under that
 * contract; ports, types, trust and caching are the block's and the same for all.
 */
export interface Backend {
  id: string;
  title: string;
  describe(source: string, signal?: AbortSignal): Promise<Contract>;
  run(s: FunctionState, params: Params, inputs: Record<string, Wire>, signal?: AbortSignal): Promise<Record<string, Given>>;
}

/** Longest source a block keeps, in UTF-8 bytes: a document holds 64 KiB in all. */
export const MAX_SOURCE = 32 * 1024;
const MAX_PORTS = 16;
const MAX_TEXT = 400;

export const RHAI: Backend = {
  id: 'rhai',
  title: 'Rhai',
  describe: async (source, signal) => (await ask<{ contract: Contract }>('functions', { op: 'block', source }, signal)).contract,
  run: async ({ source, contract }, params, inputs, signal) =>
    (await ask<{ outputs: Record<string, Given> }>('functions', { op: 'run_block', source, contract, params, inputs }, signal)).outputs,
};

/** Every backend this build has, by id. Adding one adds nothing anywhere else. */
export const BACKENDS = new Map<string, Backend>([RHAI].map((b) => [b.id, b]));

// ---- the contract, read from a document nobody vouches for -------------------------------------

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max = MAX_TEXT): v is string => typeof v === 'string' && v.length <= max;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const extra = (o: Raw, keys: string) => Object.keys(o).find((k) => !keys.split(' ').includes(k));
/** A unit is a word of its own: one that starts with `$` would be a variable of the validator. */
const unitOk = (v: unknown) => text(v, 24) && v !== '' && !v.startsWith('$');

function portError(p: unknown, kinds: readonly string[]): string {
  if (!isObject(p)) return 'a port is not an object';
  const { id } = p;
  if (!text(id) || !/^[a-z][a-z0-9]{0,15}$/.test(id)) return 'a port has no valid id';
  const more = extra(p, 'id from label kind unit index fields');
  if (more) return `port ${p.id} carries ${more}`;
  if (!text(p.label) || (p.from !== undefined && !text(p.from))) return `port ${p.id} has no label`;
  if (typeof p.kind !== 'string' || !kinds.includes(p.kind)) return `port ${p.id} is of no known kind`;
  if (p.kind !== 'record' && !unitOk(p.unit)) return `port ${p.id} has no valid unit`;
  if (p.kind === 'series' && !unitOk(p.index)) return `port ${p.id} has no valid axis unit`;
  if (p.kind === 'record' && !(Array.isArray(p.fields) && p.fields.length <= 64 && p.fields.every((f) => text(f)))) return `port ${p.id} lists no fields`;
  return '';
}

function paramError(p: unknown): string {
  if (!isObject(p) || !text(p.key) || p.key === '' || !text(p.label)) return 'a parameter has no key or label';
  const { value } = p;
  switch (p.kind) {
    case 'range': {
      const { min, max, step } = p;
      const sound = finite(min) && finite(max) && finite(step) && finite(value) && min <= value && value <= max && step > 0;
      return sound && !extra(p, 'key label kind min max step value') ? '' : `parameter ${p.key} has no valid range`;
    }
    case 'toggle':
      return typeof value === 'boolean' && !extra(p, 'key label kind value') ? '' : `parameter ${p.key} is not a switch`;
    case 'select': {
      const o = p.options;
      const sound = Array.isArray(o) && o.length > 0 && o.length <= 64 && o.every((x) => text(x)) && text(value) && o.includes(value);
      return sound && !extra(p, 'key label kind options value') ? '' : `parameter ${p.key} is not a choice`;
    }
    default: return `parameter ${p.key} is of no known kind`;
  }
}

/** Why `c` is not a contract, or '' when it is one. */
export function contractError(c: unknown): string {
  if (!isObject(c)) return 'the block carries no contract';
  const more = extra(c, 'title summary inputs outputs params');
  if (more) return `the contract carries ${more}`;
  if (!text(c.title) || c.title === '' || !text(c.summary)) return `the title and the summary are at most ${MAX_TEXT} characters`;
  for (const [list, what] of [[c.inputs, 'inputs'], [c.outputs, 'outputs'], [c.params, 'params']] as const) {
    if (!Array.isArray(list) || list.length > MAX_PORTS) return `the contract has no list of at most ${MAX_PORTS} ${what}`;
  }
  const { inputs, outputs, params } = c as { inputs: unknown[]; outputs: unknown[]; params: unknown[] };
  const why = inputs.map((p) => portError(p, ['series', 'scalar'])).find(Boolean)
    ?? outputs.map((p) => portError(p, ['series', 'scalar', 'record'])).find(Boolean)
    ?? params.map(paramError).find(Boolean);
  if (why) return why;
  const ids = [...inputs, ...outputs].map((p) => (p as ContractPort).id);
  const keys = params.map((p) => (p as ContractParam).key);
  if (new Set(ids).size !== ids.length || new Set(keys).size !== keys.length) return 'the contract names a port or a parameter twice';
  return '';
}

/** A block's state from an untrusted document, or why it is refused. */
export function parseState(raw: unknown): FunctionState | string {
  if (!isObject(raw)) return 'a function block carries its source and contract';
  const more = extra(raw, 'backend source contract');
  if (more) return `the block's state carries ${more}`;
  const { backend } = raw;
  if (!text(backend) || !BACKENDS.has(backend)) return `this build has no backend ${String(backend)}`;
  if (typeof raw.source !== 'string') return 'the block has no source';
  if (utf8Length(raw.source) > MAX_SOURCE) return `the source is over ${MAX_SOURCE} bytes`;
  const why = contractError(raw.contract);
  return why || (raw as unknown as FunctionState);
}

// ---- trust ---------------------------------------------------------------------------------------

/** What is allowed to run: the digest of a backend and its source, never a name. */
export const trustKey = (s: Pick<FunctionState, 'backend' | 'source'>): string => sha256Hex(`${s.backend}\n${s.source}`);
const trusted = new Set<string>();
export const isTrusted = (s: Pick<FunctionState, 'backend' | 'source'>): boolean => trusted.has(trustKey(s));
/** Allow these digests to run in this page. */
export function trust(...keys: string[]): void {
  for (const k of keys) trusted.add(k);
}

// ---- values ----------------------------------------------------------------------------------------

const portType = (p: ContractPort): PortType => {
  switch (p.kind) {
    case 'series': return { kind: 'series', unit: p.unit!, index: p.index! };
    case 'scalar': return { kind: 'scalar', unit: p.unit! };
    case 'record': return { kind: 'record' };
  }
};
const decl = (p: ContractPort): PortDecl => ({ id: p.id, label: p.label, type: portType(p) });
const control = (p: ContractParam): ParamDef => (p.kind === 'select'
  ? { kind: 'select', key: p.key, label: p.label, value: p.value, options: p.options.map((o) => ({ value: o, label: o })) } : p);

/** What is connected, as the lab reads it: plain numbers. */
export function toWire(v: Value): Wire {
  if (v.kind === 'series') return { values: Array.from(v.values), start: v.index.start, step: v.index.step };
  if (v.kind === 'scalar') return v.value;
  throw new Error(`a ${v.kind} has no wire`);
}

/** A port's value from the lab's answer, in the port's own units. */
export function fromWire(c: Contract, p: ContractPort, v: Given): Value {
  if (Array.isArray(v)) return { kind: 'record', rows: v };
  if (typeof v === 'number') return { kind: 'scalar', value: v, unit: p.unit!, label: p.label };
  return { kind: 'series', values: Float64Array.from(v.values), unit: p.unit!, index: { unit: p.index!, start: v.start, step: v.step }, label: `${c.title}: ${p.label}` };
}

// ---- the block --------------------------------------------------------------------------------------

/** The contract of a source, from its backend. */
export async function describe(backend: string, source: string, signal?: AbortSignal): Promise<Contract> {
  const b = BACKENDS.get(backend);
  if (!b) throw new Error(`this build has no backend ${backend}`);
  if (utf8Length(source) > MAX_SOURCE) throw new Error(`the source is over ${MAX_SOURCE} bytes`);
  return b.describe(source, signal);
}

/** The function a new block starts from; its contract is what the backend derives (tested). */
export const EXAMPLE: FunctionState = {
  backend: 'rhai',
  source: `//! # Envelope
//!
//! Follows the size of a signal: up at once, down slowly.

// The request a run takes: its fields become inputs and controls.
fn example() {
    #{ x: [0.0, 1.0, -0.5, 0.25, -1.0, 0.5], decay: 0.8 }
}

fn meta() {
    #{
        params: #{ x: #{ index: "s" }, decay: #{ min: 0.0, max: 1.0, step: 0.01 } },
        outputs: #{ y: #{ label: "Envelope", index: "s" } },
    }
}

fn run(input) {
    let level = 0.0;
    let y = [];
    for v in input.x {
        level = max(abs(v), level * input.decay);
        y.push(level);
    }
    #{ y: y, last: level }
}

// What must hold of every result; a run that breaks it is refused.
fn check(input, output) {
    output.y.len() == input.x.len() && output.y.all(|v| v >= 0.0)
}
`,
  contract: {
    title: 'Envelope',
    summary: 'Follows the size of a signal: up at once, down slowly.',
    inputs: [{ id: 'x', label: 'X', kind: 'series', unit: '1', index: 's' }],
    outputs: [
      { id: 'readouts', label: 'Readouts', kind: 'record', fields: ['last'] },
      { id: 'last', label: 'Last', kind: 'scalar', unit: '1' },
      { id: 'y', label: 'Envelope', kind: 'series', unit: '1', index: 's' },
    ],
    params: [{ kind: 'range', key: 'decay', label: 'Decay', min: 0, max: 1, step: 0.01, value: 0.8 }],
  },
};
trust(trustKey(EXAMPLE));

export const functionNode: NodeDef<FunctionState> = {
  type: 'function',
  title: 'Function',
  category: 'processor',
  summary: 'A function you write here: its fields become typed inputs, outputs and controls as you type.',
  params: [],
  inputs: [],
  outputs: [],
  state: { initial: () => EXAMPLE, parse: parseState },
  surface: ({ contract: c }): Surface => ({
    title: c.title, summary: c.summary, params: c.params.map(control), inputs: c.inputs.map(decl), outputs: c.outputs.map(decl),
  }),
  run: async ({ state, params, inputs, signal }) => {
    if (!isTrusted(state)) throw new Wait('this code came with the document: read it in the Code tab and allow it to run');
    const wires = Object.fromEntries(Object.entries(inputs).flatMap(([id, v]) => (v ? [[id, toWire(v)] as const] : [])));
    const given = await BACKENDS.get(state.backend)!.run(state, params, wires, signal);
    return Object.fromEntries(state.contract.outputs.map((p) => [p.id, fromWire(state.contract, p, given[p.id])]));
  },
};
