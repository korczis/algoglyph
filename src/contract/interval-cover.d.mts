export const MAX_END: number;
export const MAX_INTERVALS: number;
export const answersBySegments: (lo: number, hi: number, intervals: number[][]) => boolean[];
export const reachBySweep: (lo: number, intervals: number[][]) => number;
export const coversByPoints: (lo: number, hi: number, intervals: number[][]) => boolean;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const VALIDATORS: Record<string, { title: string; check(input: unknown): string | null }>;
