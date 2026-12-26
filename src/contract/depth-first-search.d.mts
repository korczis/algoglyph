export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface DfsInput { vertices: number; edges: number[][]; start: number; directed: boolean }
/** One frame: a vertex entered or finished (`other` its parent, −1 at a root), or a back edge met (`other` its open end). */
export interface DfsFrame { step: number; event: 'enter' | 'back' | 'finish'; vertex: number; other: number; depth: number }
export const reference: (input: DfsInput) => { pre: number[]; post: number[]; parent: number[]; back: number; trees: number; scans: number; events: Omit<DfsFrame, 'step'>[] };
