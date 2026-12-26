export interface BilinearInput { above: number[]; below: number[]; pull: number }
export interface BilinearStep { power: number; place: number; top: number; low: number }
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const counted: (minus: number, plus: number, place: number) => number;
export const expanded: (input: BilinearInput) => { power: number; top: number[]; low: number[]; topSize: number; lowSize: number }[];
