export interface ImportanceInput { values: number[]; target: number[]; proposal: number[]; uniforms: number[] }
export interface ImportanceStep { entry: number; value: number; weight: number; estimate: number }
export interface ImportanceFigures { estimate: number; normalised: number; effective: number; error: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const weighed: (input: Pick<ImportanceInput, 'target' | 'proposal'>) => number[];
export const sought: (input: Pick<ImportanceInput, 'values' | 'target'>) => number;
export const figures: (input: Omit<ImportanceInput, 'uniforms'>, times: number[]) => ImportanceFigures;
