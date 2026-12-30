export interface FiltfiltInput { samples: number[]; sections: number[][]; settled: boolean }
export interface FiltfiltStep { n: number; forward: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const carried: (sections: number[][], count: number) => { each: number[]; whole: number };
export const onePass: (x: number[], sections: number[][], settled: boolean) => { y: number[]; slack: number };
export const thereAndBack: (input: FiltfiltInput) => { forward: number[]; value: number[]; slack: { forward: number; value: number } };
