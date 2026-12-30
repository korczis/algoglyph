// Directions by the golden angle π(3 − √5), the same digits on every machine: whole numbers reduce
// the angle, then a series with + − * / only, never the platform's sin and cos. The same steps as
// algorithms/fibonacci-sphere/algorithm.rhai, whose contract bounds the error (5e-16 up to i = 399).

/** The golden angle as a share of a turn, (3 − √5)/2, in units of 2^−43 turn: whole part and rest. */
export const GOLDEN = 3359808566278;
export const GOLDEN_REST = -0.3276471860936106;
const QUARTER = 2 ** 41;
/** One unit in radians. */
const UNIT = 3.141592653589793 / 2 ** 42;

/** [cos, sin] of i golden angles, for whole i from 0 to 2680: up to there i · GOLDEN is exact. */
export function goldenDirection(i: number): [number, number] {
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
