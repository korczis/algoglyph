export type Relation = 'counterclockwise' | 'clockwise' | 'meet' | 'parallel' | 'same';
export const MAX_LINES: number;
export const MAX_COORDINATE: number;
export const RELATIONS: Relation[];
/** Rank of an integer matrix, and its determinant when it is square, by elimination without fractions. */
export function eliminate(rows: readonly (readonly number[])[]): { rank: number; det: bigint };
/** How two lines lie, and six times the signed volume their four points span. */
export function lie(l: readonly number[], m: readonly number[]): { side: number; relation: Relation };
/** Every pair i < j in order, as the package must report it. */
export function pairsOf(lines: readonly (readonly number[])[]): { i: number; j: number; side: number; relation: Relation }[];
