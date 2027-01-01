export interface MatchedInput { samples: number[]; pulse: number[] }
export interface MatchedStep { at: number; score: number; best: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const energyOf: (v: number[]) => number;
export const byQuarterSquares: (input: MatchedInput) => { score: number; size: number }[];
export const leftAt: (input: MatchedInput, at: number, strength: number) => number;
