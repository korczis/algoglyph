export type Kind = 'lp-dual' | 'order-or-cycle' | 'division-trace';
export interface LabPreset { id: string; label: string; refused: string | null; seed?: number; request?: any }
export interface Lab {
  id: string; tool: string; kind: Kind; title: string; claim: string; lie: string;
  capability: string; capabilityTitle: string;
  chart: { x: string; y: string; xlog: boolean; ylog: boolean; series: string | null; title: string; bounds: string[] };
  plate: string; algorithm: string | null; presets: LabPreset[];
}
export interface ToolEvidence {
  tool: string; seeds: number; answered: number; refused: number; certified: number; predicted: number;
  mutants: { tried: number; refused: number }; bytes: number; sha256: string; points: number[][] | (number | string)[][];
  presets: Record<string, { certified?: boolean; refused?: string }>;
}
export interface Evidence { version: 1; seeds: number; tools: Record<string, ToolEvidence> }
export interface TraceEvent { op: 'push' | 'expand' | 'stale'; v: string; d: number; via: string | null }
export const KINDS: Kind[];
export const RESTS_ON: Record<string, string>;
export const SEEDS: number;
export const MEASURES: Record<string, (req: any, answer: any) => number | string>;
export const BOUNDS: Record<string, { label: string; at(x: number): number; step: boolean }>;
export function boundPoints(name: string, lo: number, hi: number, log: boolean, n?: number): [number, number][];
export const plateOf: (capabilityId: string) => string;
export const toolOf: (capabilityId: string) => string;
export function checkSpec(spec: any, capabilities: any[], live?: Set<string> | null): string[];
export function resolveLabs(spec: any, capabilities: any[], opts?: { live?: Set<string>; algorithms?: Set<string> }): Lab[];
export function presetRequest(lab: Lab, preset: LabPreset, seed?: number): any;
export function forge(lab: Lab, req: any, answer: any, kind?: string): { name: string; answer: any; names: string[] } | null;
/** A shortest-path request in either served shape, as edges, start and target. */
export function shortestPath(req: any): { edges: { from: string; to: string; cost: number }[] | null; start: string; target: string };
export function traceDijkstra(req: any): { events: TraceEvent[]; expansions: number; pushed: number; stale_skipped: number };
export function traceState(events: TraceEvent[], step: number): { settled: Set<string>; frontier: Set<string>; current: string | null; k: number };
export function reasonOf(text: string): string;
export type CallResult = { text: string; isError: boolean };
export function toolEvidence(lab: Lab, call: (tool: string, req: any) => CallResult | Promise<CallResult>, sha256: (s: string) => string | Promise<string>, seeds?: number, onSeed?: ((seed: number) => void) | null): Promise<Omit<ToolEvidence, 'presets'>>;
export function presetEvidence(lab: Lab, call: (tool: string, req: any) => CallResult | Promise<CallResult>): Promise<ToolEvidence['presets']>;
export function buildEvidence(labs: Lab[], call: (tool: string, req: any) => CallResult | Promise<CallResult>, sha256: (s: string) => string | Promise<string>, seeds?: number): Promise<Evidence>;
export function checkEvidence(committed: Evidence | null, fresh: Evidence, labs?: Lab[]): string[];
export function evidenceSvg(labs: Lab[], evidence: Evidence): string;
