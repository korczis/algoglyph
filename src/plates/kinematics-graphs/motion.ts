// The motions of kinematics-graphs, each with its position, velocity and acceleration in closed
// form, and the measurement of the differences and the integral back (./difference.ts) against
// them: values no sampling produced.
import { differences, integrateBack } from './difference';

export type MotionId = 'uniform' | 'harmonic' | 'damped' | 'drawn';

export interface Motion {
  x(t: number): number;
  v(t: number): number;
  a(t: number): number;
}

export interface MotionParams {
  x0: number;
  v0: number;
  acc: number;
  amp: number;
  period: number;
  damping: number;
  /** Positions at t = 0, T/4, T/2, 3T/4 and T for the drawn motion. */
  knots: number[];
}

/** The span of every motion, in seconds. */
export const DURATION = 10;

/** Power-basis coefficients in s = t/T of the degree-4 polynomial through five equally spaced
 * knots, by Gaussian elimination with partial pivoting on the 5×5 Vandermonde system. */
export function knotPolynomial(knots: number[]): number[] {
  const n = knots.length;
  const m = knots.map((y, i) => {
    const s = i / (n - 1);
    const row = [];
    for (let k = 0; k < n; k++) row.push(s ** k);
    row.push(y);
    return row;
  });
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[piv][c])) piv = r;
    [m[c], m[piv]] = [m[piv], m[c]];
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  const out = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r][n];
    for (let k = r + 1; k < n; k++) s -= m[r][k] * out[k];
    out[r] = s / m[r][r];
  }
  return out;
}

/** The motion a setting names, with its position, velocity and acceleration in closed form. */
export function motion(id: MotionId, p: MotionParams, T = DURATION): Motion {
  if (id === 'uniform') {
    return {
      x: (t) => p.x0 + p.v0 * t + 0.5 * p.acc * t * t,
      v: (t) => p.v0 + p.acc * t,
      a: () => p.acc,
    };
  }
  if (id === 'harmonic' || id === 'damped') {
    const w = (2 * Math.PI) / p.period;
    const g = id === 'damped' ? p.damping : 0;
    return {
      x: (t) => p.amp * Math.exp(-g * t) * Math.cos(w * t),
      v: (t) => p.amp * Math.exp(-g * t) * (-g * Math.cos(w * t) - w * Math.sin(w * t)),
      a: (t) => p.amp * Math.exp(-g * t) * ((g * g - w * w) * Math.cos(w * t) + 2 * g * w * Math.sin(w * t)),
    };
  }
  const c = knotPolynomial(p.knots);
  return {
    x: (t) => { const s = t / T; return c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * c[4]))); },
    v: (t) => { const s = t / T; return (c[1] + s * (2 * c[2] + s * (3 * c[3] + s * 4 * c[4]))) / T; },
    a: (t) => { const s = t / T; return (2 * c[2] + s * (6 * c[3] + s * 12 * c[4])) / (T * T); },
  };
}

export interface Measured {
  h: number;
  t: Float64Array;
  x: Float64Array;
  v: Float64Array;
  a: Float64Array;
  back: Float64Array;
  /** Largest |difference − closed form| over every node, of velocity and of acceleration. */
  vErr: number;
  aErr: number;
  /** |integrated back − closed form| at the end. */
  backErr: number;
}

/** Sample `m` at n + 1 nodes over [0, T], difference, integrate back, and measure each error. */
export function measure(m: Motion, n: number, T = DURATION): Measured {
  const h = T / n;
  const t = new Float64Array(n + 1);
  const x = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) { t[i] = i * h; x[i] = m.x(t[i]); }
  const { v, a } = differences(x, h);
  let vErr = 0;
  let aErr = 0;
  for (let i = 0; i <= n; i++) {
    vErr = Math.max(vErr, Math.abs(v[i] - m.v(t[i])));
    aErr = Math.max(aErr, Math.abs(a[i] - m.a(t[i])));
  }
  // the start is the motion's own, from the closed form at t = 0, never from the samples
  const back = integrateBack(a, h, m.x(0), m.v(0));
  return { h, t, x, v, a, back, vErr, aErr, backErr: Math.abs(back[n] - m.x(T)) };
}
