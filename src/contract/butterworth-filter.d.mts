export interface ButterworthInput { samples: number[]; sample_rate: number; cutoff: number; order: number; highpass: boolean }
export interface Section { b0: number; b1: number; b2: number; a1: number; a2: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const wholeFilter: (input: Omit<ButterworthInput, 'samples'>) => { k: number; top: number[]; low: number[] };
export const sectionPower: (section: Section, angle: number) => number;
