import type { Pass } from './shellsort-knuth.mjs';
export const MAX_KEYS: number;
export const sedgewickGaps: (n: number) => number[];
export const predict: (keys: readonly number[]) => { n: number; gaps: readonly number[]; comparisons: number; shifts: number; writes: number; passes: Pass[] };
