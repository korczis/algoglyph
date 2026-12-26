export interface AllpassInput { samples: number[]; gain: number; delay: number }
export interface AllpassStep { n: number; end: number; fed: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const folded: (input: AllpassInput) => number[];
