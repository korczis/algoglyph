export interface ReverbInput { samples: number[]; combs: number[]; allpasses: number[]; decay: number; gain: number }
export interface ReverbStep { n: number; ring: number; value: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const hall: (input: ReverbInput) => { ring: number[]; value: number[]; loud: number };
