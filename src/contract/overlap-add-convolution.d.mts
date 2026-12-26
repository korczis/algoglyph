export interface OverlapAddInput { samples: number[]; taps: number[]; size: number }
export interface OverlapAddStep { block: number; from: number; taken: number; tail: number; added: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const convolved: (input: Pick<OverlapAddInput, 'samples' | 'taps'>, n: number, end?: number) => number;
