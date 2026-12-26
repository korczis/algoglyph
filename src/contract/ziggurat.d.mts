export interface ZigguratInput { shape: 'normal' | 'exponential'; layers: number; uniforms: number[] }
export interface ZigguratTry { layer: number; x: number; how: 'inside' | 'edge' | 'missed' | 'tail'; used: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const tailBeyond: (shape: string, r: number) => number;
export const replay: (input: ZigguratInput, edges: number[]) => ZigguratTry[];
