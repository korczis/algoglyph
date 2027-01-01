export interface AliasInput { weights: number[]; uniforms: number[] }
export interface AliasTable { keep: number[]; alias: number[] }
export interface AliasStep { column: number; keep: number; alias: number; left: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const shares: (table: AliasTable) => number[];
export const drawOf: (table: AliasTable, u: number) => number;
