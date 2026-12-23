export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface FlowgraphInput { vertices: number; root: number; edges: number[][] }
/** Semidominators by their definition, as vertices; -1 for the root and what it does not reach. */
export function semiByDefinition(input: FlowgraphInput, number: number[], order: number[]): number[];
/** The documented run: the search, the definitions and its events. */
export function documentedRun(input: FlowgraphInput): {
  order: number[]; number: number[]; parent: number[]; examined: number;
  semi: number[]; idom: number[]; depth: number[]; events: Record<string, string | number>[];
};
