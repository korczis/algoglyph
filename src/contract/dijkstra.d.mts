import type { Judgement } from './registry.mjs';

export const MAX_EDGES: number;
export const MAX_COST: number;
export const EVENT_KINDS: string[];
export interface Edge { from: string; to: string; cost: number }
export interface DijkstraInput { edges: Edge[]; start: string; target: string }
/** One frame of the graph-events adapter: a frontier push or stale drop, a visit, a relaxation. */
export interface GraphFrame {
  step: number;
  kind: 'frontier' | 'visit' | 'relaxation';
  op?: 'push' | 'stale' | null;
  vertex?: string;
  from?: string;
  to?: string;
  cost: number;
  via?: number;
  before?: number | null;
  improved?: boolean;
  size?: number;
}
export const certificateRequest: (input: DijkstraInput) => { input: { kind: 'graph'; graph: { edges: Edge[] } }; params: { start: string; target: string } };
export const replayError: (input: DijkstraInput, out: any) => string | null;
export const VALIDATORS: Record<string, { title: string; check(input: any): string | null }>;
export const PROPERTIES: Record<string, { title: string; check(input: any, output: any): string | null }>;
export const ORACLES: Record<string, { title: string; judge(input: any, output: any, properties: string[]): Judgement; caseError(c: any): string | null; contradict(c: any): any; matchesCase(c: any, out: any): string | null }>;
export const ADAPTERS: Record<string, { title: string; frames(trace: unknown): GraphFrame[] }>;
