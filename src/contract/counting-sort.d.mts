export const MAX_KEYS: number;
export const MAX_RANGE: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const tally: (keys: readonly number[], range: number) => number[];
export const prefix: (counts: readonly number[]) => number[];
export const stableSlots: (keys: readonly number[]) => number[];
