export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const predict: (keys: readonly number[]) => Record<string, unknown> & { n: number; comparisons: number; steps: Record<string, unknown>[] };
export const misplaced: (keys: readonly number[]) => number;
