export interface HalfbandInput { samples: number[]; side: number[] }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const wholeFilter: (side: number[]) => number[];
export const halved: (input: HalfbandInput) => number[];
