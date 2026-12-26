export interface WelchInput { samples: number[]; rate: number; segment: number; hop: number; window: string }
export interface WelchStep { n: number; start: number; power: number; strongest: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const correlated: (input: WelchInput) => { density: number[]; powers: number[]; shares: number[][] };
