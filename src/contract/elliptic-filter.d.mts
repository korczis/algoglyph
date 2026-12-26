export interface EllipticInput { samples: number[]; sample_rate: number; cutoff: number; order: number; ripple: number; loss: number; highpass: boolean }
export interface Section { b0: number; b1: number; b2: number; a1: number; a2: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const places: (input: Pick<EllipticInput, 'order' | 'ripple' | 'loss'>) => { e: number; narrow: number; poles: [number, number][]; zeros: number[] };
export const wholeFilter: (input: Omit<EllipticInput, 'samples'>) => { k: number; e: number; narrow: number; top: number[]; low: number[] };
export const sectionPower: (section: Section, angle: number) => number;
