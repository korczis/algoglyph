export interface LinesInput { lines: number[]; tolerance: number; rasters: number[] }
export interface RowStep { from: number; to: number; spacing: number; start: number; at: number[] }
export interface RowFound { spacing: number; start: number; at: number[]; places: number; steps: RowStep[] }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const offPlace: (x: number, start: number, d: number) => number;
export const placeOf: (x: number, start: number, d: number) => number;
export const linesNeeded: (d: number, tol: number, n: number) => number;
export const searchRows: (input: LinesInput) => RowFound;
