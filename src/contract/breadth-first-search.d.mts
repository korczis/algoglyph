export const MAX_SIDE: number;
export const MAX_WALLS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface GridInput { grid: { width: number; height: number; walls: number[][] }; start: number[]; goal: number[] }
/** One frame: a cell reached and queued, or taken; `queue` cells wait after it. */
export interface QueueFrame { step: number; event: 'reach' | 'take'; x: number; y: number; distance: number; queue: number }
export const fewestMoves: (input: GridInput) => number[][];
export const reference: (input: GridInput) => { status: string; cost: number; processed: number; path: number[][]; distances: number[][]; events: Omit<QueueFrame, 'step'>[] };
