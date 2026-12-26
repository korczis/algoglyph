export interface FlangerInput { samples: number[]; delay: number; sweep: number; period: number; mix: number; feedback: number }
export interface FlangerStep { n: number; late: number; copy: number; fed: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const lateAt: (input: Pick<FlangerInput, 'delay' | 'sweep' | 'period'>, n: number) => number;
export const copied: (input: FlangerInput) => number[];
