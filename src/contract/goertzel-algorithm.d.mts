export const SLACK: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface ToneQuestion { samples: number[]; sample_rate: number; frequency: number }
export const omega: (input: ToneQuestion) => number;
export const energy: (samples: readonly number[]) => number;
/** |Σ x[n]·e^(−jωn)|² by its definition, at w radians a sample. */
export const direct: (samples: readonly number[], w: number) => number;
