export interface SynthesisInput { accumulator_bits: number; table_bits: number; output_bits: number; tuning_word: number; sample_rate: number; samples: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const phaseAt: (input: SynthesisInput, n: number) => number;
export const periodOf: (input: SynthesisInput) => number;
export const entryAt: (input: SynthesisInput, address: number) => number;
