export interface PulseInput { per_symbol: number; reach: number; rolloff: number }
export interface ShapingInput extends PulseInput { symbols: number[] }
export interface ShapingStep { symbol: number; at: number; before: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const fromSpectrum: (t: number, rolloff: number) => number;
export const pulseTaps: (input: PulseInput) => number[];
