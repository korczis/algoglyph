export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface DigraphInput { vertices: number; edges: number[][] }
/** One frame of the search-events adapter: a vertex entered (place −1), or finished in its place. */
export interface SearchFrame { step: number; event: 'enter' | 'finish'; vertex: number; depth: number; place: number }
export const kahn: (input: DigraphInput) => { order: number[]; left: number[] };
export const documentedSearch: (input: DigraphInput) => { events: Omit<SearchFrame, 'step'>[]; searches: number; examined: number };
