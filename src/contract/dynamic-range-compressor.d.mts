export interface CompressorInput { samples: number[]; threshold: number; ratio: number; attack: number; release: number }
export interface CompressorStep { n: number; level: number; asked: number; held: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const levelOf: (x: number) => number;
export const askedOf: (level: number, curve: { threshold: number; ratio: number }) => number;
export const reductions: (input: CompressorInput) => { asked: number[]; held: number[] };
