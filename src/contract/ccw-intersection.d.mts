export const MAX_SEGMENTS: number;
export const MAX_COORDINATE: number;
/** A line on which the shadows of two segments are apart, as its direction, or null when they meet. */
export function separatingAxis(s: readonly number[], t: readonly number[]): [bigint, bigint] | null;
/** The pairs [i, j], i < j, of segments no line separates, in increasing order. */
export function meetingPairs(segments: readonly (readonly number[])[]): number[][];
