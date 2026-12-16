export const MIN_N: number;
export const MAX_N: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const trialPrimes: (n: number) => number[];
export const crossingRows: (n: number, primes?: readonly number[]) => { prime: number; crossed: number }[];
export const predict: (n: number) => { count: number; crossings: number; primes: number[]; rows: { prime: number; crossed: number }[] };
