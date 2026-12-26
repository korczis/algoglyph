export interface ModemRequest { bits_per_axis: number; bits: number[]; push_i: number; push_q: number }
export interface ModemStep { n: number; i: number; q: number; read_i: number; read_q: number }
export function labels(count: number): string[];
export function pointOf(input: ModemRequest, n: number): [number, number];
export function bitsOf(input: ModemRequest, steps: Pick<ModemStep, 'read_i' | 'read_q'>[]): number[];
