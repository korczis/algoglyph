export interface SvfInput { samples: number[]; pulls: number[]; damping: number }
export interface SvfStep { n: number; share: number; low: number; band: number; high: number; energy: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const loop: (input: SvfInput) => { low: number; band: number; high: number; energy: number; size: number }[];
