export interface RejectionInput { heights: number[]; bound: number; low: number; high: number; uniforms: number[] }
export interface RejectionStep { x: number; y: number; top: number; kept: boolean }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const turnUnder: (box: { heights: number[]; bound: number }, s: number, v: number) => number;
export const shareUnder: (box: { heights: number[]; bound: number }) => number;
