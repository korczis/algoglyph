export interface WienerInput { samples: number[]; wanted: number[]; taps: number }
export interface WienerStep { n: number; own: number; cross: number; weights: number[]; left: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const missing: (input: Pick<WienerInput, 'samples' | 'wanted'>, weights: number[]) => number[];
export const inCommon: (samples: ArrayLike<number>, signal: ArrayLike<number>, lag: number) => number;
export const closest: (input: Pick<WienerInput, 'samples' | 'wanted'>, weights: number[]) => { place: number; most: number; allowed: number; error: number; room: number };
