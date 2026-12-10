// Curved space inside a star of uniform density, in units with G = c = 1 and the star's coordinate
// radius R = 1, so its compactness s = r_s/R = 2M/R is its only parameter. Two computations: the
// proper radius of a sphere, by quadrature of the spatial metric, and the pressure and clock rate,
// by integrating the Tolman–Oppenheimer–Volkoff equation inward from the surface. The closed forms
// of Schwarzschild's interior solution that check them live beside them and never touch either.

/**
 * The excess radius of the sphere of coordinate radius r: the proper distance from the centre,
 * ∫₀^r dρ/√(1 − sρ²), less r, by composite Simpson over `n` intervals (n even). The integrand is
 * written as u/(√(1 − u)(1 + √(1 − u))), u = sρ², so a nearly flat star loses no digits.
 */
export function excess(s: number, r: number, n: number): number {
  const h = r / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const rho = i * h;
    const u = s * rho * rho;
    const q = Math.sqrt(1 - u);
    const g = u / (q * (1 + q));
    sum += (i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2) * g;
  }
  return (sum * h) / 3;
}

/** Schwarzschild's closed form of the same: r(asin(x)/x − 1), x = r√s, by its series for small x. */
export function excessExact(s: number, r: number): number {
  const x = r * Math.sqrt(s);
  if (x < 1e-2) {
    const x2 = x * x;
    return r * x2 * (1 / 6 + x2 * (3 / 40 + x2 * (5 / 112 + x2 * (35 / 1152))));
  }
  return r * (Math.asin(x) / x - 1);
}

export interface Interior {
  /** Radii from the surface inward to the centre, through r, and the pressure p/ρ and ln of the
   * clock rate at each. */
  r: Float64Array;
  p: Float64Array;
  nu: Float64Array;
  /** The index of the measuring sphere's radius in the arrays. */
  at: number;
}

/**
 * The pressure p/ρ and ν = ln √g_tt from the surface (p = 0, ν = ½ ln(1 − s), the exterior's
 * clock rate) to r and on to the centre, `n` classical RK4 steps for each leg:
 * dp/dρ = −(1 + p)(1 + 3p)·(s/2)ρ/(1 − sρ²) and dν/dρ = (1 + 3p)·(s/2)ρ/(1 − sρ²), with 4πρ_c² = 3s/2.
 */
export function interior(s: number, r: number, n: number): Interior {
  const len = 2 * n + 1;
  const rr = new Float64Array(len);
  const pp = new Float64Array(len);
  const nn = new Float64Array(len);
  rr[0] = 1;
  pp[0] = 0;
  nn[0] = 0.5 * Math.log(1 - s);
  const hs = s / 2;
  let k = 0;
  for (const [from, to] of [[1, r], [r, 0]]) {
    const h = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const x = from + i * h;
      const p = pp[k];
      // the right-hand side at (x, p): f = (1 + 3p)(s/2)x/(1 − sx²); dp = −(1 + p)f, dν = f
      const f1 = ((1 + 3 * p) * hs * x) / (1 - s * x * x);
      const p2 = p - 0.5 * h * (1 + p) * f1;
      const x2 = x + 0.5 * h;
      const f2 = ((1 + 3 * p2) * hs * x2) / (1 - s * x2 * x2);
      const p3 = p - 0.5 * h * (1 + p2) * f2;
      const f3 = ((1 + 3 * p3) * hs * x2) / (1 - s * x2 * x2);
      const p4 = p - h * (1 + p3) * f3;
      const x4 = x + h;
      const f4 = ((1 + 3 * p4) * hs * x4) / (1 - s * x4 * x4);
      pp[k + 1] = p - (h / 6) * ((1 + p) * f1 + 2 * (1 + p2) * f2 + 2 * (1 + p3) * f3 + (1 + p4) * f4);
      nn[k + 1] = nn[k] + (h / 6) * (f1 + 2 * f2 + 2 * f3 + f4);
      rr[k + 1] = x4;
      k++;
    }
  }
  rr[len - 1] = 0;
  return { r: rr, p: pp, nu: nn, at: n };
}

/** Schwarzschild's interior pressure p/ρ at ρ: (√(1 − sρ²) − √(1 − s))/(3√(1 − s) − √(1 − sρ²)). */
export function pressureExact(s: number, rho: number): number {
  const a = Math.sqrt(1 - s * rho * rho);
  const b = Math.sqrt(1 - s);
  return (a - b) / (3 * b - a);
}

/** And its clock rate √g_tt at ρ: (3√(1 − s) − √(1 − sρ²))/2. */
export function clockExact(s: number, rho: number): number {
  return (3 * Math.sqrt(1 - s) - Math.sqrt(1 - s * rho * rho)) / 2;
}
