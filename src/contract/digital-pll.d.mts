export interface LoopInput { i: number[]; q: number[]; sample_rate: number; kp: number; ki: number; start: number }
export interface LoopStep { phase: number; error: number; frequency: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const wrap: (turns: number) => number;
export const follow: (input: LoopInput) => { steps: LoopStep[]; frequency: number };
