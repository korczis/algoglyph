// The London equation in a slab: B'' = B/λ² across −d/2 ≤ x ≤ d/2, with the applied fields B₁ and
// B₂ held at the two faces, solved on a uniform grid by the Thomas algorithm. The closed forms that
// check it live beside it and never touch the grid.

/** Vacuum permeability (T·m/A), the electron's charge (C) and mass (kg), CODATA 2018. */
export const MU0 = 1.25663706212e-6;
export const QE = 1.602176634e-19;
export const ME = 9.1093837015e-31;

/** London's depth √(m/(μ₀ n_s e²)) in nm, for n_s superelectrons per m³ at zero temperature. */
export function londonDepth(ns: number): number {
  return Math.sqrt(ME / (MU0 * ns * QE * QE)) * 1e9;
}

/** The two-fluid (Gorter–Casimir) depth at t = T/T_c: n_s falls as 1 − t⁴. */
export function depthAt(lambda0: number, t: number): number {
  return lambda0 / Math.sqrt(1 - t ** 4);
}

export interface Slab {
  /** Node positions (nm), −d/2 … d/2, and the solved field (mT) at each. */
  x: Float64Array;
  b: Float64Array;
  h: number;
}

/**
 * Solve (B[i−1] − 2B[i] + B[i+1])/h² = B[i]/λ² on `nodes` nodes across a slab `d` nm thick, with
 * B = bl at the left face and br at the right one. Lengths in nm, fields in mT.
 */
export function solve(lambda: number, d: number, bl: number, br: number, nodes: number): Slab {
  const n = nodes;
  const h = d / (n - 1);
  const x = new Float64Array(n);
  const b = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = -d / 2 + i * h;
  b[0] = bl;
  b[n - 1] = br;
  // interior rows: B[i−1] − (2 + h²/λ²)B[i] + B[i+1] = 0, a constant diagonal; Thomas forward sweep
  const diag = -(2 + (h * h) / (lambda * lambda));
  const cp = new Float64Array(n);
  const dp = new Float64Array(n);
  cp[1] = 1 / diag;
  dp[1] = -bl / diag;
  for (let i = 2; i < n - 1; i++) {
    const m = diag - cp[i - 1];
    cp[i] = 1 / m;
    dp[i] = (i === n - 2 ? -br : 0) / m - dp[i - 1] / m;
  }
  if (n === 3) dp[1] = (-bl - br) / diag;
  b[n - 2] = dp[n - 2];
  for (let i = n - 3; i >= 1; i--) b[i] = dp[i] - cp[i] * b[i + 1];
  return { x, b, h };
}

/** The closed form: B(x) = [B₁ sinh((d/2 − x)/λ) + B₂ sinh((x + d/2)/λ)] / sinh(d/λ). */
export function exact(x: number, lambda: number, d: number, bl: number, br: number): number {
  const s = Math.sinh(d / lambda);
  return (bl * Math.sinh((d / 2 - x) / lambda) + br * Math.sinh((x + d / 2) / lambda)) / s;
}
