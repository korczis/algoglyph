export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface PairRow { step: number; at: number; big: number; small: number; comparisons: number; writes: number; single: boolean }
export const insertions: (keys: readonly number[]) => PairRow[];
export const predict: (keys: readonly number[]) => { n: number; pairs: number; comparisons: number; writes: number };
