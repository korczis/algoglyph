export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const floorLg: (n: number) => number;
export const worstComparisons: (n: number) => number;
export const buildBound: (n: number) => number;
export const reference: (keys: readonly number[]) => {
  n: number; heap: number[]; sorted: number[]; comparisons: number; exchanges: number; writes: number;
  build_comparisons: number; build_exchanges: number;
  rows: { removed: number; heap_size: number; comparisons: number; exchanges: number }[];
};
