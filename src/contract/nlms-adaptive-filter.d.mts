export interface NlmsInput { samples: number[]; wanted: number[]; taps: number; rate: number; small: number }
export interface NlmsStep { n: number; guess: number; error: number; after: number; power: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const moves: (input: NlmsInput, errors: number[]) => { power: number; by: number; share: number }[];
export const unexplained: (input: NlmsInput, errors: number[]) => { n: number; told: number; error: number; size: number[] } | null;
