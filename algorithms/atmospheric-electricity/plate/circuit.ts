// The global circuit in fair weather: the ionosphere, held at a potential V by the world's
// thunderstorms, leaks current to the ground through the air, whose conductivity grows with
// altitude. Steady current conservation between the two spheres, d/dr(r²σ dφ/dr) = 0, is solved on
// a grid of shells by the Thomas algorithm; the closed forms that check it, the spherical capacitor
// and the exponential-integral resistance of an exponential profile, live beside it and never touch
// the grid. SI units throughout.

/** The Earth's mean radius (m) and the vacuum permittivity (F/m, CODATA 2018). */
export const EARTH_RADIUS = 6.371e6;
export const EPS0 = 8.8541878128e-12;

export interface Column {
  /** Node altitudes (m) and the solved potential (V) at each; node `probe` is at the probe altitude. */
  z: Float64Array;
  phi: Float64Array;
  probe: number;
  /** The current from the ionosphere to the ground over the whole Earth (A). */
  current: number;
}

/**
 * Solve the steady current between the ground (φ = 0) and the ionosphere at altitude `top` (φ = v),
 * with σ(z) = σ₀·e^(z/h), or σ₀ everywhere when `uniform`, on `n1` equal shells up to the probe
 * altitude `zp` and `n2` above it. Each shell conducts 4πr²σ/Δz at its middle, the midpoint rule.
 */
export function solve(sigma0: number, h: number, uniform: boolean, top: number, v: number, zp: number, n1: number, n2: number): Column {
  const a = EARTH_RADIUS;
  const n = n1 + n2;
  const z = new Float64Array(n + 1);
  for (let i = 0; i <= n1; i++) z[i] = (zp * i) / n1;
  for (let i = 1; i <= n2; i++) z[n1 + i] = zp + ((top - zp) * i) / n2;
  // g[c]: the conductance of shell c, between nodes c and c + 1
  const g = new Float64Array(n);
  for (let c = 0; c < n; c++) {
    const mid = 0.5 * (z[c] + z[c + 1]);
    const r = a + mid;
    const sigma = uniform ? sigma0 : sigma0 * Math.exp(mid / h);
    g[c] = (4 * Math.PI * r * r * sigma) / (z[c + 1] - z[c]);
  }
  // interior node i: g[i−1]φ[i−1] − (g[i−1] + g[i])φ[i] + g[i]φ[i+1] = 0, with φ[0] = 0 and
  // φ[n] = v moved to the right-hand side; the Thomas forward sweep, then back substitution
  const phi = new Float64Array(n + 1);
  phi[n] = v;
  const cp = new Float64Array(n + 1);
  const dp = new Float64Array(n + 1);
  for (let i = 1; i < n; i++) {
    const below = i > 1 ? g[i - 1] : 0;
    const m = -(g[i - 1] + g[i]) - below * cp[i - 1];
    cp[i] = g[i] / m;
    dp[i] = ((i === n - 1 ? -g[i] * v : 0) - below * dp[i - 1]) / m;
  }
  phi[n - 1] = dp[n - 1];
  for (let i = n - 2; i >= 1; i--) phi[i] = dp[i] - cp[i] * phi[i + 1];
  return { z, phi, probe: n1, current: g[0] * (phi[1] - phi[0]) };
}

/**
 * g(x) − 1/x for g(x) = eˣE₁(x), by its asymptotic series −1/x² + 2/x³ − 6/x⁴ + …, summed until the
 * terms stop mattering; for x in the hundreds and above that is long before the series turns.
 */
export function e1Tail(x: number): number {
  let term = -1 / (x * x);
  let sum = term;
  for (let k = 2; k < 60; k++) {
    term *= -k / x;
    sum += term;
    if (Math.abs(term) < 1e-18 * Math.abs(sum)) break;
  }
  return sum;
}

/**
 * The resistance (Ω) of the air between altitudes z1 and z2 over the whole Earth, in closed form:
 * ∫ dz/(4π(a + z)²σ(z)). Uniform: (1/(a + z1) − 1/(a + z2))/4πσ₀. Exponential: with s = a + z,
 * ∫ e^(−z/h)/s² dz = e^(−z/h)·(g(s/h) − h/s)/h + C, the exponential integral without the cancelling
 * leading term.
 */
export function resistance(sigma0: number, h: number, uniform: boolean, z1: number, z2: number): number {
  const a = EARTH_RADIUS;
  if (uniform) return (1 / (a + z1) - 1 / (a + z2)) / (4 * Math.PI * sigma0);
  const F = (z: number) => (Math.exp(-z / h) * e1Tail((a + z) / h)) / h;
  return (F(z2) - F(z1)) / (4 * Math.PI * sigma0);
}

/** The ionosphere and the ground as a spherical capacitor in vacuum: 4πε₀·a(a + H)/H (F). */
export function capacitance(top: number): number {
  const a = EARTH_RADIUS;
  return (4 * Math.PI * EPS0 * a * (a + top)) / top;
}
