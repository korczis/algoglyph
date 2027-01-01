export interface Swing { start: number[]; omega0: number; omega_z: number; h: number; steps: number }
/** The number m · 2^e, exactly. */
export interface Dyadic { m: bigint; e: number }
export const LIMITS: { place: number; speed: number; omega0: [number, number]; omega_z: [number, number]; h: [number, number]; steps: number };
/** The most roundings on any way from a number of one state to the next state. */
export const ROUNDINGS: number;
/** 24 times one exact Runge–Kutta step from a state, and 24 times the same sum over absolute values. */
export function exactStep(state: Dyadic[], input: Swing): { value: Dyadic[]; sizes: Dyadic[] };
/** The exact run without rounding: the last state times `scale`. */
export function exactRun(input: Swing): { state: Dyadic[]; scale: Dyadic };
