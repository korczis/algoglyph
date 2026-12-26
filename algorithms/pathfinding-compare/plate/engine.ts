// The capability algoglyph.pathfinding.compare as the browser runs it: the Rust kernel compiled
// to wasm32 (crates/algoglyph-kernels/src/pathfinding), called through src/core/capability.ts.
// There is no search in TypeScript: the page replays the trace the kernel returns. The types below are the fields this
// page reads; algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts holds them to the output schema the runtime derives
// (public/capabilities.json).
import { contractVersion, respond as ask, type Envelope as Answer } from '../../../src/core/capability';
import type { Cell, CompareRequest, Heuristic } from './scenario';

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

export type Envelope = Answer<CompareResult>;

/** The contract version the loaded module implements. */
export const CONTRACT_VERSION = contractVersion('path');

/** Run one request in the kernel and return its envelope, text for text as natives get it. */
export const respond = (text: string): string => ask('path', text);

export function compare(req: CompareRequest): Envelope {
  return JSON.parse(respond(JSON.stringify(req))) as Envelope;
}
