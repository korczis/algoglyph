export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const stoogeCalls: (n: number) => number;
export const stoogeDepth: (n: number) => number;
export const inversions: (keys: readonly number[]) => number;
export const reference: (keys: readonly number[]) => {
  n: number; sorted: number[]; comparisons: number; swaps: number; writes: number; max_depth: number;
  rows: { call_no: number; lo: number; hi: number; depth: number; low: number; high: number }[];
};
