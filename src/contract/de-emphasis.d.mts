export interface EmphasisInput { samples: number[]; sample_rate: number; tau: number; boost: boolean }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const constantOf: (input: Pick<EmphasisInput, 'sample_rate' | 'tau'>) => number;
export const received: (x: number[], d: number) => number[];
