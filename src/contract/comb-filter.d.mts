export interface CombInput { samples: number[]; forward: number; back: number; delay: number }
export interface CombStep { n: number; end: number; fed: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const echoed: (input: CombInput) => number[];
