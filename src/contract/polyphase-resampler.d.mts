export interface ResampleInput { samples: number[]; up: number; down: number; filter: number[] }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const throughZeros: (input: ResampleInput) => { values: number[]; met: number };
