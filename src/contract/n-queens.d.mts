export const KNOWN: number[];
export const MAX_N: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const attackError: (q: unknown, n: number) => string | null;
export const reference: (n: number) => {
  n: number; solutions: number; placements: number; tries: number; backtracks: number; first: number[];
  placed_on: number[][]; placed_by_row: number[];
};
