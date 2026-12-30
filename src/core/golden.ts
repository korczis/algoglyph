// Directions by the golden angle π(3 − √5), the same digits on every machine: whole numbers reduce
// the angle, then a series with + − * / only, never the platform's sin and cos. The same steps as
// algorithms/fibonacci-sphere/algorithm.rhai, whose contract takes up to 400 points; the plate's
// grid rounds up to 405. A cosine or sine is within 3e-16 for every i from 0 to 404 (measured).

/** The golden angle as a share of a turn, (3 − √5)/2, in units of 2^−43 turn: whole part and rest. */
export const GOLDEN = 3359808566278;
export const GOLDEN_REST = -0.3276471860936106;
/** The last i whose product with GOLDEN is below 2^53, and so exact. */
export const LAST = 2680;
const QUARTER = 2 ** 41;
/** One unit in radians. */
const UNIT = 3.141592653589793 / 2 ** 42;

/** [cos, sin] of i golden angles, for whole i from 0 to LAST; any other i is refused. */
export function goldenDirection(i: number): [number, number] {
  if (!Number.isInteger(i) || i < 0 || i > LAST) throw new RangeError(`the golden angle is taken a whole number of times from 0 to ${LAST}, not ${i}`);
  const t = i * GOLDEN;
  const q = Math.floor((t + QUARTER / 2) / QUARTER);
  const r = (t - q * QUARTER + i * GOLDEN_REST) * UNIT;
  const r2 = r * r;
  let s = r; let term = r;
  for (let m = 1; m < 10; m++) { term = (-term * r2) / (2 * m * (2 * m + 1)); s += term; }
  let c = 1; term = 1;
  for (let m = 1; m < 11; m++) { term = (-term * r2) / ((2 * m - 1) * (2 * m)); c += term; }
  return ([[c, s], [-s, c], [-c, -s], [s, -c]] as [number, number][])[q % 4];
}
