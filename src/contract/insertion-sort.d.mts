export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const inversions: (keys: readonly number[]) => number;
export const predict: (keys: readonly number[]) => { n: number; shifts: number; comparisons: number; writes: number };
