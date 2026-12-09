// The two numerical operations kinematics-graphs checks, kept apart from the motions so that a
// test can plant a slip in them alone: derivatives of sampled positions by finite differences,
// and the acceleration integrated twice back to a position.

/** Velocity and acceleration of positions sampled every h: central differences inside, the
 * second-order one-sided stencils at both ends, so every node is second order. */
export function differences(x: Float64Array, h: number): { v: Float64Array; a: Float64Array } {
  const n = x.length - 1;
  const v = new Float64Array(n + 1);
  const a = new Float64Array(n + 1);
  for (let i = 1; i < n; i++) {
    v[i] = (x[i + 1] - x[i - 1]) / (2 * h);
    a[i] = (x[i + 1] - 2 * x[i] + x[i - 1]) / (h * h);
  }
  v[0] = (-3 * x[0] + 4 * x[1] - x[2]) / (2 * h);
  v[n] = (3 * x[n] - 4 * x[n - 1] + x[n - 2]) / (2 * h);
  a[0] = (2 * x[0] - 5 * x[1] + 4 * x[2] - x[3]) / (h * h);
  a[n] = (2 * x[n] - 5 * x[n - 1] + 4 * x[n - 2] - x[n - 3]) / (h * h);
  return { v, a };
}

/** The acceleration integrated twice by the trapezoid rule from the start's position and
 * velocity: the position it gives back at every node. */
export function integrateBack(a: Float64Array, h: number, x0: number, v0: number): Float64Array {
  const n = a.length - 1;
  const x = new Float64Array(n + 1);
  let v = v0;
  x[0] = x0;
  for (let i = 0; i < n; i++) {
    const next = v + 0.5 * h * (a[i] + a[i + 1]);
    x[i + 1] = x[i] + 0.5 * h * (v + next);
    v = next;
  }
  return x;
}
