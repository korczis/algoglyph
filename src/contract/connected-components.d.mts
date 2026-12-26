export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface ComponentsInput { vertices: number; edges: number[][] }
/** One frame: a piece met at its first vertex, a vertex taken from the stack, or a neighbour labelled from `other`. */
export interface ComponentFrame { step: number; event: 'seed' | 'take' | 'label'; vertex: number; other: number; label: number }
export const smallestReachable: (input: ComponentsInput) => number[];
export const reference: (input: ComponentsInput) => { comp: number[]; count: number; sizes: number[]; largest: number; scans: number; events: Omit<ComponentFrame, 'step'>[] };
