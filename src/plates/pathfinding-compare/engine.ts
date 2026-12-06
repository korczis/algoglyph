// The capability algoglyph.pathfinding.compare as the browser runs it: the Rust kernel compiled
// to wasm32 (crates/algoglyph-kernels/src/pathfinding), called through its C ABI with the request
// as JSON and answered with the same envelope every native client gets. There is no search in
// TypeScript: the page replays the trace the kernel returns. The types below are the fields this
// page reads; test/pathfinding-compare.test.ts holds them to the output schema the runtime derives
// (public/capabilities.json).
import init from '../../wasm/algoglyph_kernels.wasm?init';
import type { Cell, CompareRequest, Heuristic } from './scenario';

interface PathAbi {
  memory: WebAssembly.Memory;
  ag_path_input(len: number): number;
  ag_path_run(len: number): number;
  ag_path_output(): number;
  ag_path_contract(): number;
}

export type Event =
  | { type: 'open'; cell: Cell; g: number; priority: number }
  | { type: 'process'; cell: Cell; g: number; priority: number }
  | { type: 'skip'; cell: Cell; priority: number };

export interface Run {
  algorithm: 'dijkstra' | 'astar';
  status: 'found' | 'no_path';
  cost: number | null;
  path: Cell[];
  processed: number;
  stale_skipped: number;
  pushed: number;
  trace?: Event[];
}

export interface CompareResult {
  capability: string;
  contract_version: number;
  heuristic: Heuristic;
  detail: 'summary' | 'trace';
  dijkstra: Run;
  astar: Run;
  findings: {
    both_found: boolean;
    same_cost: boolean | null;
    fewer_processed: 'dijkstra' | 'astar' | 'equal';
    processed_difference: number;
  };
}

export interface ContractError {
  code: string;
  reason: string;
  field: string | null;
  message: string;
}

export type Envelope = { ok: true; result: CompareResult } | { ok: false; error: ContractError };

const wasm = (await init({})).exports as unknown as PathAbi;

/** The contract version the loaded module implements. */
export const CONTRACT_VERSION = wasm.ag_path_contract();

/** Run one request in the kernel and return its envelope, text for text as natives get it. */
export function respond(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const at = wasm.ag_path_input(bytes.length);
  // past the kernel's request cap the module gives no buffer, and ag_path_run refuses the length
  // as request_too_large, the code every native client gives; nothing is written out of bounds
  if (at) new Uint8Array(wasm.memory.buffer, at, bytes.length).set(bytes);
  const len = wasm.ag_path_run(bytes.length);
  // a fresh view: the module's memory may have grown and moved during the run
  return new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm.ag_path_output(), len));
}

export function compare(req: CompareRequest): Envelope {
  return JSON.parse(respond(JSON.stringify(req))) as Envelope;
}
