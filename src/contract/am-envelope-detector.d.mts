export interface EnvelopeInput { i: number[]; q: number[]; average: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const envelopeOf: (input: EnvelopeInput) => number[];
export const carrierAt: (envelope: number[], average: number, n: number) => number;
