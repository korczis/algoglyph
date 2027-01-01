export interface SpectralSubtractionInput { samples: number[]; frame: number; quiet: number; over: number; floor: number }
export interface SpectralSubtractionStep { frame: number; from: number; before: number; after: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const subtracted: (input: SpectralSubtractionInput) => { values: number[]; noise: number[]; steps: SpectralSubtractionStep[] };
