export interface FiltfiltInput { samples: number[]; sections: number[][]; settled: boolean }
export interface FiltfiltStep { n: number; forward: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const onePass: (x: number[], sections: number[][], settled: boolean) => { y: number[]; size: number };
export const thereAndBack: (input: FiltfiltInput) => { forward: number[]; value: number[]; size: number };
