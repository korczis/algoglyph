export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface CutInput { vertices: number; edges: number[][]; start: number }
/** One frame: `block` is the block a finished vertex closes under its parent, −1 for none. */
export interface CutFrame { step: number; event: 'enter' | 'back' | 'finish'; vertex: number; other: number; low: number; block: number }
export const cutsByDeletion: (input: CutInput) => boolean[];
export const blocksByDeletion: (input: CutInput) => number[];
export const reference: (input: CutInput) => { cut: boolean[]; points: number[]; count: number; block: number[]; blocks: number; on_cycle: number; scans: number; events: Omit<CutFrame, 'step'>[] };
