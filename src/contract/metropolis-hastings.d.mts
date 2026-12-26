export interface MetropolisInput { weights: number[]; right: number; start: number; uniforms: number[] }
export interface MetropolisStep { from: number; to: number; chance: number; taken: boolean }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const logChance: (ring: { weights: number[]; right: number }, from: number, to: number, ahead: boolean) => number;
