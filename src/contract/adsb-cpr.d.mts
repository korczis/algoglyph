export interface CprInput { even: string; odd: string; newest_odd: boolean }
export interface CprReport { address: string; height: number | null; odd: number; lat: number; lon: number }
export interface CprRound { of: 'latitude' | 'longitude'; zones: number; even: number; odd: number; even_zone: number; odd_zone: number; even_at: number; odd_at: number }
export const EVENTS: Record<string, Record<string, string | string[]>>;
export const CHANGES: number[];
export const HEIGHTS: Map<number, number>;
export const remainderOf: (bits: string) => number;
export const zonesAt: (lat: number) => number;
export const reportOf: (hex: unknown) => CprReport | null;
export const nearestZones: (n: number, a: number, b: number) => [number, number];
export const roundsOf: (even: CprReport, odd: CprReport) => [CprRound, CprRound] | string;
