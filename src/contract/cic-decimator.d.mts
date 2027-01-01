export interface CicInput { samples: number[]; down: number; stages: number; delay: number; bits: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const weights: (length: number, stages: number) => bigint[];
export const weighted: (input: CicInput) => bigint[];
