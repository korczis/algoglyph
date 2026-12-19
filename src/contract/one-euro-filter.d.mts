export interface Recording { min_cutoff: number; beta: number; d_cutoff: number; t_ms: number[]; channels: number[][]; missing: [number, number][] }
export interface Row { action: string; dt: number; speed: number; cutoff: number; alpha: number; y: number }
export const BOUNDS: { cutoff: [number, number]; beta: number; samples: number; channels: number; missing: number; t: number; step: number; value: number };
export const SLACK: number;
export const share: (cutoff: number, dt: number) => number;
export const reference: (input: Recording, channel: number) => Row[];
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const VALIDATORS: Record<string, { title: string; check(input: unknown): string | null }>;
export const PROPERTIES: Record<string, { title: string; check(input: unknown, output: unknown): string | null }>;
