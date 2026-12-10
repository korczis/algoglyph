// Forward kinematics of a planar chain of rigid links joined by revolute joints: where every joint
// and the end of the chain lie, given the link lengths and the joint angles. Each joint's angle is
// measured from the direction of the link before it (the first from the x axis), so a link points
// along the sum of every joint angle up to it. Nothing here draws.

/** Radians in a degree. */
export const RAD = Math.PI / 180;

export type Pt = [number, number];

/**
 * The base, every joint and the end of the chain, in the units of `lengths`, the base at the
 * origin, x to the right and y up. Counting links and angles from 1, point k is point k − 1 plus
 * link k turned by θ1 + … + θk; point 0 is the base.
 */
export function chain(lengths: readonly number[], anglesDeg: readonly number[]): Pt[] {
  const out: Pt[] = [[0, 0]];
  let x = 0; let y = 0; let sum = 0;
  for (let i = 0; i < lengths.length; i++) {
    sum += anglesDeg[i] * RAD;
    x += lengths[i] * Math.cos(sum);
    y += lengths[i] * Math.sin(sum);
    out.push([x, y]);
  }
  return out;
}

/** The end of the chain: x = Σ Lᵢ cos(θ1 + … + θi), y = Σ Lᵢ sin(θ1 + … + θi). */
export function endPoint(lengths: readonly number[], anglesDeg: readonly number[]): Pt {
  const c = chain(lengths, anglesDeg);
  return c[c.length - 1];
}

/** The end's distance from the base. */
export function reach(lengths: readonly number[], anglesDeg: readonly number[]): number {
  const [x, y] = endPoint(lengths, anglesDeg);
  return Math.hypot(x, y);
}

/** The direction of the last link, θ1 + … + θn, in degrees. */
export function angleSum(anglesDeg: readonly number[]): number {
  let s = 0;
  for (const a of anglesDeg) s += a;
  return s;
}

/** How far the end moves when joint `joint` turns by `deltaDeg` and every other joint holds. */
export function endShift(lengths: readonly number[], anglesDeg: readonly number[], joint: number, deltaDeg = 1): number {
  const turned = anglesDeg.slice();
  turned[joint] += deltaDeg;
  const [x0, y0] = endPoint(lengths, anglesDeg);
  const [x1, y1] = endPoint(lengths, turned);
  return Math.hypot(x1 - x0, y1 - y0);
}

/** The reach a two-link chain can have at some elbow angle: [|L1 − L2|, L1 + L2]. */
export function reachBounds(l1: number, l2: number): [number, number] {
  return [Math.abs(l1 - l2), l1 + l2];
}

/**
 * The angle (degrees) a joint at `from` must take so that its link points at `to`, given the
 * direction `before` (degrees) of the link ahead of it, wrapped into (−180, 180], then held to
 * [lo, hi]: a pointer in the range a joint cannot reach holds it at the nearer limit, measured
 * round the circle.
 */
export function jointToward(from: Pt, to: Pt, before: number, lo: number, hi: number): number {
  const raw = Math.atan2(to[1] - from[1], to[0] - from[0]) / RAD - before;
  let a = ((raw % 360) + 540) % 360 - 180;
  if (a === -180) a = 180;
  if (a >= lo && a <= hi) return a;
  // distance round the circle to each limit, outside the allowed arc
  const toLo = (((lo - a) % 360) + 360) % 360;
  const toHi = (((a - hi) % 360) + 360) % 360;
  return toLo <= toHi ? lo : hi;
}
