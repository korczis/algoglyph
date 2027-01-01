/** The number m · 2^e, exactly. */
export interface Dyadic { m: bigint; e: number }
export function dyadic(x: number): Dyadic;
export function power(e: number): Dyadic;
export function add(a: Dyadic, b: Dyadic): Dyadic;
export function neg(a: Dyadic): Dyadic;
export function sub(a: Dyadic, b: Dyadic): Dyadic;
export function mul(a: Dyadic, b: Dyadic): Dyadic;
export function abs(a: Dyadic): Dyadic;
export function compare(a: Dyadic, b: Dyadic): -1 | 0 | 1;
export function total(...terms: Dyadic[]): Dyadic;
export function gamma(k: number): Dyadic;
export function approx(a: Dyadic): number;
