export interface ChebyshevInput { samples: number[]; sample_rate: number; cutoff: number; order: number; ripple: number; highpass: boolean }
export interface Section { b0: number; b1: number; b2: number; a1: number; a2: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const wholeFilter: (input: Omit<ChebyshevInput, 'samples'>) => { k: number; width: number; e: number; top: number[]; low: number[] };
export const sectionPower: (section: Section, angle: number) => number;
export const chebyshev: (order: number, w: number) => number;
