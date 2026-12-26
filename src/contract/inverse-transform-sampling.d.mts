export interface InverseInput { edges: number[]; weights: number[]; uniforms: number[] }
export interface InverseStep { u: number; bar: number; within: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const massUpTo: (bars: { edges: number[]; weights: number[] }, x: number) => number;
