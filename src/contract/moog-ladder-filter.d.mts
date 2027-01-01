export interface LadderInput { samples: number[]; sample_rate: number; cutoffs: number[]; resonance: number }
export interface LadderStep { n: number; pull: number; fed: number; first: number; second: number; third: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const pullAt: (input: Pick<LadderInput, 'sample_rate' | 'cutoffs'>, n: number) => number;
export const eliminate: (A: number[][], b: number[]) => number[];
export const ladder: (input: LadderInput) => (Omit<LadderStep, 'n' | 'pull'> & { size: number })[];
