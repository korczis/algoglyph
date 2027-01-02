/** A checker's verdict: accepted, or the reasons it refused the answer. */
export interface Verdict { ok: boolean; reasons: string[] }

/** One tool whose answers are certified (ADR 0026). Requests and answers are the tool's JSON. */
export interface CertifiedTool {
  gen(seed: number): any;
  certify(req: any, answer: any): Verdict;
  predict(req: any, answer: any): boolean;
  mutants(answer: any, req: any): Record<string, any>;
  /** Fewer seeded requests than the default, for a tool whose own answer is slow; needs `seedsReason`. */
  seeds?: number;
  seedsReason?: string;
}

export const CERTIFIED: Record<string, CertifiedTool>;
/** Every other served tool: a certificate candidate, or why its answers cannot be certified. */
export const UNCERTIFIED: Record<string, { status: 'candidate'; certificate: string } | { status: 'none'; reason: string }>;
export function classify(served: string[]): string[];
/** The certificate every served sorting tool shares (derived from the manifest's summaries). */
export const SORT_CERTIFICATE: string;
export function sortingCandidates(capabilities: { id: string; summary: string }[]): Record<string, { status: 'candidate'; certificate: string }>;
export function rng(seed: number): () => number;
export function shuffle<T>(xs: readonly T[], r: () => number): T[];
export function vertices(edges: { from: string; to: string }[]): string[];
export function bellmanFord(edges: { from: string; to: string; cost: number }[], start: string): Map<string, number>;
/** The graph tool's request shape from either served shape; throws on a request that is neither. */
export function asGraphRequest(req: any): { input: { kind?: string; graph: { edges: { from: string; to: string; cost: number }[] } }; params: { start: string; target: string } };
export function certifyShortestPath(req: any, answer: any): Verdict;
export function estimateIsExact(req: any): boolean;
export function certifyAstar(req: any, answer: any): Verdict;
export function randomAstar(seed: number): any;
export function predictDijkstra(req: any, h?: (v: string) => number): { expansions: number; pushed: number; stale_skipped: number };
export function randomShortestPath(seed: number): any;
export function certifyTopologicalSort(req: any, answer: any): Verdict;
export function predictTopologicalSort(req: any): { acyclic: boolean; cycle: number[]; order: number[] };
export function randomDigraph(seed: number): { edges: [number, number][]; vertices: number };
/** reach[u][v]: v can be reached from u along the edges, u itself included. */
export function mutualClasses(req: { vertices: number; edges: number[][] }): boolean[][];
export function certifyStrongComponents(req: any, answer: any): Verdict;
export function predictStrongComponents(req: any): number[];
/** The most edges on a chain that ends at each vertex; -1 on a cycle or behind one. */
export function longestChains(req: { vertices: number; edges: number[][] }): number[];
export function certifyWaves(req: any, answer: any): Verdict;
export interface Flowgraph { vertices: number; root: number; edges: [number, number][] }
/** What the root still reaches with the vertex `gone` taken out (-1: nothing taken out). */
export function reachAvoiding(req: Flowgraph, gone: number): boolean[];
/** Dominance by taking each vertex out: what the root reaches, each vertex's strict dominators and its immediate one (-1 for none). */
export function dominatorsByRemoval(req: Flowgraph): { reach: boolean[]; strict: number[][]; idom: number[] };
export function certifyDominatorTree(req: any, answer: any): Verdict;
/** The documented depth-first search from the root, each vertex's edges in input order. */
export function predictDominatorSearch(req: Flowgraph): { order: number[]; number: number[]; parent: number[]; examined: number };
export function randomFlowgraph(seed: number): Flowgraph;
export interface LinkGraph { links: number[][]; source: number; alpha: number; beta: number }
export interface BfsLevel { level: number; direction: 'down' | 'up'; frontier: number; examined: number; found: number }
/** Fewest links from the source by relaxation, -1 where none lead. */
export function hopsByRelaxation(req: Pick<LinkGraph, 'links' | 'source'>): number[];
export function certifyDirectionBfs(req: any, answer: any): Verdict;
/** The documented direction-optimizing run, read off the distances: sides, costs, parents and events. */
export function predictDirectionBfs(req: LinkGraph): {
  distance: number[]; parent: number[]; events: Record<string, string | number>[]; levels: BfsLevel[];
  farthest: number; reachable: number; plain: number; examined: number; ups: number;
};
export function randomLinkGraph(seed: number): LinkGraph;
export interface LabelledGraph { vertices: number; source: number; edges: [number, number, number][] }
/** One-sided, local: the paths by labels each vertex's incoming edges bring, on an acyclic answer; a named cycle made of reached edges. */
export function certifyPathLabels(req: LabelledGraph, a: unknown): { ok: boolean; reasons: string[] };
/** The documented search from the source: the reverse finishing order, or the first cycle met, and the edges examined. */
export function predictPathSearch(req: LabelledGraph): { order: number[]; cycle: number[]; examined: number };
export function randomLabelledGraph(seed: number): LabelledGraph;
export function certifyGcd(req: any, answer: any): Verdict & { bezout?: [bigint, bigint] };
export function lame(req: { a: number; b: number }, answer: { divisions: number }): boolean;
export function randomPair(seed: number): { a: number; b: number };
