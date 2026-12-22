export const MAX_KEYS: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const knuthGaps: (n: number) => number[];
export interface Pass { gap: number; comparisons: number; shifts: number; writes: number }
export const passOf: (a: readonly number[], h: number) => { comparisons: number; shifts: number; writes: number; after: number[] };
export const predictWith: (keys: readonly number[], gaps: readonly number[]) => { n: number; gaps: readonly number[]; comparisons: number; shifts: number; writes: number; passes: Pass[] };
export const predict: (keys: readonly number[]) => { n: number; gaps: readonly number[]; comparisons: number; shifts: number; writes: number; passes: Pass[] };
export const shellsortEntries: (id: string, gapsOf: (n: number) => number[], named: string, max?: number) => Record<string, Record<string, unknown>>;
