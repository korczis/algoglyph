export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const probes: (size: number, rank: number) => number;
export const rankOf: (keys: readonly number[], i: number) => number;
export const insertion: (keys: readonly number[], i: number) => { step: number; key: number; slot: number; comparisons: number; side: 'left' | 'right'; shifted: number };
export const predict: (keys: readonly number[]) => { n: number; comparisons: number; left_shifts: number; right_shifts: number; writes: number; aux_writes: number };
