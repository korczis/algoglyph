export const MAX_LENGTH: number;
export type Variant = 'unrestricted' | 'restricted';
export const VARIANTS: Variant[];
export const OPS: string[];
export interface EditRequest { a: string; b: string; variant: Variant }
export interface EditStep { op: string; from: string; to: string; row: number; column: number; cost: number; distance: number }
export const distances: (a: string, b: string, variant: Variant) => number[][];
export const costOf: (step: Pick<EditStep, 'op' | 'from' | 'to'>, variant: Variant) => number | null;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const VALIDATORS: Record<string, { title: string; check(input: unknown): string | null }>;
export const PROPERTIES: Record<string, { title: string; check(input: EditRequest, out: Record<string, unknown>): string | null }>;
