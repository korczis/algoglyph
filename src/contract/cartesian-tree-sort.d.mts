export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const cartesianTree: (keys: readonly number[]) => { root: number; parent: number[]; children: number[][] };
export const buildComparisons: (keys: readonly number[]) => number;
export const heapReplay: (keys: readonly number[]) => { rows: { node: number; comparisons: number; queue: number }[]; aux: number };
export const predict: (keys: readonly number[]) => { n: number; comparisons: number; widest_queue: number; writes: number; aux_writes: number };
