export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const inversions: (keys: readonly number[]) => number;
export const probes: (size: number, rank: number) => number;
export const predict: (keys: readonly number[]) => { n: number; comparisons: number; shifts: number; writes: number };
