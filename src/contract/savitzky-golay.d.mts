export interface SavgolInput { samples: number[]; half: number; degree: number }
export interface SavgolStep { n: number; start: number; value: number; moved: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const fit: (window: number[], degree: number) => number[];
export const fitted: (input: SavgolInput) => number[];
export const weightsOf: (half: number, degree: number) => number[];
