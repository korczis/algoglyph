import type { DigraphInput } from './topological-sort.mjs';

export const EVENTS: Record<string, Record<string, string | unknown[]>>;
/** One frame of the wave-events adapter: a vertex freed into `wave`, or taken in it. */
export interface WaveFrame { step: number; event: 'free' | 'take'; vertex: number; wave: number }
export const documentedWaves: (input: DigraphInput) => { events: Omit<WaveFrame, 'step'>[]; examined: number; left: number[] };
export const documentedCycle: (input: DigraphInput, left: number[]) => number[];
export const longestChains: (input: DigraphInput) => number[];
