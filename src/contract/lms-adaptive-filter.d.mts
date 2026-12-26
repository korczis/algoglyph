export interface LmsInput { samples: number[]; wanted: number[]; taps: number; rate: number; normalised: boolean }
export interface LmsStep { n: number; guess: number; error: number; power: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const learnt: (input: LmsInput) => { steps: LmsStep[]; weights: number[] };
