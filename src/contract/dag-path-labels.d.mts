export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const MAX_LABEL: number;
export const CAP: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface LabelledInput { vertices: number; source: number; edges: number[][] }
/** The vertices the source reaches, by a breadth-first search. */
export function reached(input: LabelledInput): boolean[];
/** Whether a cycle is reached from the source, by peeling. */
export function reachesACycle(input: LabelledInput): boolean;
/** Exact paths by labels, pulled backwards: [labels, count] per vertex in increasing labels. */
export function exactPaths(input: LabelledInput): [number, bigint][][];
/** Every path walked one by one, for small graphs; throws past the budget. */
export function walkedPaths(input: LabelledInput, budget?: number): [number, bigint][][];
/** The documented search: the reverse finishing order, or the first cycle met. */
export function documentedSearch(input: LabelledInput): { order: number[]; cycle: number[]; examined: number };
/** The documented run: the search, the capped counts, the carries and the events. */
export function documentedRun(input: LabelledInput): {
  acyclic: boolean; order: number[]; cycle: number[]; examined: number;
  paths: [number, number][][]; total: number[]; saturated: boolean; carried: number;
  events: Record<string, string | number>[];
};
