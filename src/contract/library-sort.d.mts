export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const rebalancesFor: (n: number) => number;
export interface ShelfRow { step: number; key: number; cell: number; comparisons: number; moved: number; rebalanced: boolean }
export const replay: (keys: readonly number[]) => {
  n: number; rows: ShelfRow[]; orders: number[][]; comparisons: number; aux: number; rebalances: number; writes: number;
};
export const predict: (keys: readonly number[]) => { n: number; rebalances: number; comparisons: number; writes: number; aux_writes: number };
