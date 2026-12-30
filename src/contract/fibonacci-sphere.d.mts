export interface SphereInput { vertices: number; start: number; edges: number[][] }
export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const COORDINATE_ERROR: number;
export const SPACING: [number, number];
/** How far a mean may lie from the true one after so many additions. */
export function meanError(additions: number): number;
/** 1 in the oracle's scaled integers. */
export const ONE: bigint;
/** The golden angle π(3 − √5), scaled by ONE. */
export function goldenAngle(): bigint;
/** cos and sin of i golden angles, scaled by ONE. */
export const DIRECTIONS: [bigint, bigint][];
/** The n points, each [x, height, z] scaled by ONE. */
export function lattice(n: number): [bigint, bigint, bigint][];
/** The mean distance over the n(n − 1)/2 pairs of the lattice. */
export function meanPair(n: number): number;
/** The breadth-first order, by sorted layers. */
export function placement(input: SphereInput): { rows: { vertex: number; from: number }[]; slot: Map<number, number>; searches: number };
/** The mean distance of the ends of the edges when every vertex stands on its point. */
export function meanEdge(input: SphereInput): number;
/** How far a double lies from a scaled integer. */
export function distance(v: number, exact: bigint): number;
/** What a reference case states of an output. */
export function stated(order: number[], out: Record<string, any>): Record<string, unknown>;
