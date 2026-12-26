export interface CfarInput { powers: number[]; guard: number; train: number; false_alarm: number }
export interface CfarStep { n: number; noise: number; cells: number; threshold: number; hit: boolean }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const neighbourhood: (input: CfarInput) => { noise: number; cells: number; threshold: number }[];
