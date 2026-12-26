import type { DigraphInput } from './topological-sort.mjs';

export const EVENTS: Record<string, Record<string, string | unknown[]>>;
/** One frame of the low-link-events adapter; `value` is a discovery number, a low link or a component. */
export interface LowLinkFrame { step: number; event: 'enter' | 'lower' | 'take'; vertex: number; depth: number; value: number }
export const documentedComponents: (input: DigraphInput) => {
  component: number[]; events: Omit<LowLinkFrame, 'step'>[]; count: number; searches: number; examined: number; most: number;
};
export const mutualClasses: (input: DigraphInput) => boolean[][];
