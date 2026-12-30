export interface RdsInput { bits: string; repair: number }
export interface RdsStep { at: number; block: 'A' | 'B' | 'C' | 'C2' | 'D'; syndrome: number; data: number; state: 'good' | 'repaired' | 'lost' }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const WORDS: Record<RdsStep['block'], number>;
export const syndromeOf: (word: string) => number;
export const burstTable: (most: number) => Map<number, number[]>;
export const readStream: (input: RdsInput) => { start: number; station: number; name: string; lost: number; steps: RdsStep[] };
