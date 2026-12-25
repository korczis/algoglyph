export const LIMITS: Record<'seed' | 'stream' | 'skip' | 'bound' | 'count', [number, number]>;
export const TRACED: number;
export interface PcgRequest { seed: number; stream: number; skip: number; bound: number; count: number }
export const stateAfter: (seed: number, stream: number, n: bigint) => bigint;
export const wordOf: (state: bigint) => { folded: number; turn: number; word: number };
export const thresholdOf: (bound: number) => number;
export const expected: (input: PcgRequest) => {
  values: number[]; words: { state: bigint; folded: number; turn: number; word: number; kept: boolean }[]; below: number; end: bigint;
};
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const VALIDATORS: Record<string, { title: string; check(input: unknown): string | null }>;
export const PROPERTIES: Record<string, { title: string; check(input: PcgRequest, out: Record<string, unknown>): string | null }>;
