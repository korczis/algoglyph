export interface PhaserInput { samples: number[]; stages: number; low: number; high: number; period: number; mix: number }
export interface PhaserStep { n: number; gain: number; chain: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const gainAt: (input: Pick<PhaserInput, 'low' | 'high' | 'period'>, n: number) => number;
export const chained: (input: PhaserInput) => { chain: number[]; kept: number[] };
