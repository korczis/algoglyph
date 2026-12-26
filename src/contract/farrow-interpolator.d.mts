export interface FarrowInput { samples: number[]; delays: number[] }
export interface FarrowStep { n: number; from: number; part: number; c0: number; c1: number; c2: number; c3: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const around: (input: FarrowInput, n: number) => { from: number; part: number; four: number[] };
export const weights: (part: number) => number[];
export const readAt: (input: FarrowInput, n: number) => number;
