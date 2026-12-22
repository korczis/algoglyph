export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const mostHeight: (m: number) => number;
export const replay: (keys: readonly number[]) => { comparisons: number; rotations: number; height: number }[];
export const predict: (keys: readonly number[]) => { n: number; comparisons: number; rotations: number; height: number; writes: number; aux_writes: number };
