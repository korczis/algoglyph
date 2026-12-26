export interface GibbsInput { table: number[][]; row: number; col: number; uniforms: number[] }
export interface GibbsStep { turn: 'column' | 'row'; row: number; col: number; share: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const placeInLine: (line: number[], at: number) => { own: number; beyond: number };
export const lineOf: (table: number[][], across: boolean, row: number, col: number) => number[];
