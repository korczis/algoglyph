export interface MedianInput { samples: number[]; width: number }
export interface MedianStep { n: number; left: number; came: number; low: number; high: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const sortedWindow: (input: MedianInput, n: number) => number[];
