export interface DitherInput { samples: number[]; step: number; kind: string; uniforms: number[] }
export interface DitherStep { n: number; dither: number; level: number; value: number; error: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const noiseOf: (input: { kind: string; uniforms: number[] }, n: number) => number;
export const means: (input: { samples: number[]; step: number }, levels: number[]) => { mean: number; power: number };
export const expected: (kind: string, place: number) => { mean: number; power: number };
