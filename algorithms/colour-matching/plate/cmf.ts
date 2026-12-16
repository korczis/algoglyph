// The CIE 1931 2° observer as Wyman, Sloan and Shirley's analytic fit (JCGT 2(2), 2013, eq. 4 and
// table 1): seven piecewise Gaussian lobes, each with one width left of its centre and another
// right of it. No tabulated colour-matching data is embedded anywhere in the plate: the fit's 28
// coefficients are all of it. Everything else here is the plate's own machinery: the observer
// sampled on one wavelength grid, a spectrum's tristimulus values by the trapezoid rule on that
// grid, and the 3×3 solve that finds a metamer from three primaries.

/** One lobe: amplitude, centre (nm), and the inverse widths left and right of the centre (1/nm). */
export interface Lobe { a: number; mu: number; left: number; right: number }

/** Table 1 of the paper, as printed: α, β, γ (left) and δ (right) of each lobe. */
export const LOBES: Readonly<Record<'x' | 'y' | 'z', readonly Lobe[]>> = {
  x: [
    { a: 0.362, mu: 442.0, left: 0.0624, right: 0.0374 },
    { a: 1.056, mu: 599.8, left: 0.0264, right: 0.0323 },
    { a: -0.065, mu: 501.1, left: 0.0490, right: 0.0382 },
  ],
  y: [
    { a: 0.821, mu: 568.8, left: 0.0213, right: 0.0247 },
    { a: 0.286, mu: 530.9, left: 0.0613, right: 0.0322 },
  ],
  z: [
    { a: 1.217, mu: 437.0, left: 0.0845, right: 0.0278 },
    { a: 0.681, mu: 459.0, left: 0.0385, right: 0.0725 },
  ],
};

/** The wavelength grid every spectrum lives on: 300 to 900 nm in steps of 0.1 nm, so that every
 * lobe's centre (given to 0.1 nm) is a node and the trapezoid rule never straddles a kink. */
export const LO = 300;
export const HI = 900;
export const STEP = 0.1;
export const N = Math.round((HI - LO) / STEP) + 1;
/** The wavelength of node i. */
export const at = (i: number): number => LO + i * STEP;

/** One colour-matching function at one wavelength: the sum of its lobes. */
export function lobeSum(lobes: readonly Lobe[], lambda: number): number {
  let s = 0;
  for (const l of lobes) {
    const t = (lambda - l.mu) * (lambda < l.mu ? l.left : l.right);
    s += l.a * Math.exp(-0.5 * t * t);
  }
  return s;
}

/**
 * A spectrum given at rows of wavelength (nm, ascending) and power, onto the grid: a straight line
 * between neighbouring rows and zero outside the first and the last. A measured file and a camera
 * frame's spectrum reach the plate through this one function.
 */
export function fromRows(xs: ArrayLike<number>, ps: ArrayLike<number>): Float64Array {
  const s = new Float64Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const l = at(i);
    if (l < xs[0] || l > xs[xs.length - 1]) continue;
    while (j + 1 < xs.length - 1 && xs[j + 1] < l) j++;
    const span = xs[j + 1] - xs[j];
    const t = span > 0 ? (l - xs[j]) / span : 0;
    s[i] = ps[j] + Math.min(1, Math.max(0, t)) * (ps[j + 1] - ps[j]);
  }
  return s;
}

/** x̄, ȳ and z̄ at one wavelength. */
export function cmf(lambda: number): [number, number, number] {
  return [lobeSum(LOBES.x, lambda), lobeSum(LOBES.y, lambda), lobeSum(LOBES.z, lambda)];
}

/** The observer on the grid, with the trapezoid weights folded in (half at both ends). */
export interface Observer { x: Float64Array; y: Float64Array; z: Float64Array }

/** The observer sampled through `f`, weighted for the trapezoid rule. */
export function observerFrom(f: (lambda: number) => [number, number, number]): Observer {
  const x = new Float64Array(N); const y = new Float64Array(N); const z = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const w = (i === 0 || i === N - 1 ? 0.5 : 1) * STEP;
    const c = f(at(i));
    x[i] = c[0] * w; y[i] = c[1] * w; z[i] = c[2] * w;
  }
  return { x, y, z };
}

let cached: Observer | null = null;
/** The observer of the fit on the grid, computed once. */
export function observer(): Observer {
  if (!cached) cached = observerFrom(cmf);
  return cached;
}

export type XYZ = [number, number, number];

/** A spectrum's tristimulus values: ∫ S(λ) x̄(λ) dλ and the others, by the trapezoid rule. */
export function tristimulus(s: Float64Array, o: Observer): XYZ {
  let X = 0; let Y = 0; let Z = 0;
  const ox = o.x; const oy = o.y; const oz = o.z;
  for (let i = 0; i < N; i++) {
    const v = s[i];
    X += v * ox[i]; Y += v * oy[i]; Z += v * oz[i];
  }
  return [X, Y, Z];
}

/** Chromaticity (x, y) of tristimulus values. */
export const chromaticity = (c: XYZ): [number, number] => {
  const s = c[0] + c[1] + c[2];
  return [c[0] / s, c[1] / s];
};

/** The matrix whose column j is primary j's XYZ: M w = target. */
export function primaryMatrix(primaries: XYZ[]): number[][] {
  return [0, 1, 2].map((row) => primaries.map((p) => p[row]));
}

/**
 * The weights w with M w = t, by Gaussian elimination with partial pivoting; null when M is
 * singular to working precision (two primaries alike, or one with no colour at all).
 */
export function solve3(M: number[][], t: XYZ): XYZ | null {
  const A = M.map((r, i) => [...r, t[i]]);
  const scale = Math.max(...M.flat().map(Math.abs));
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) <= 1e-12 * scale) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = c + 1; r < 3; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k];
    }
  }
  const w: XYZ = [0, 0, 0];
  for (let r = 2; r >= 0; r--) {
    let s = A[r][3];
    for (let k = r + 1; k < 3; k++) s -= A[r][k] * w[k];
    w[r] = s / A[r][r];
  }
  return w;
}
