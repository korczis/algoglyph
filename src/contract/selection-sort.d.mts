export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const predict: (keys: readonly number[]) => { n: number; comparisons: number; exchanges: number; writes: number };
