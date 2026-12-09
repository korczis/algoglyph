// The compound eye's trade: a facet of diameter D blurs the light it takes in by diffraction, by
// an angle that falls as λ/D, while the facets' axes are D/R apart on an eye of radius R. A small
// facet samples finely and sees blurred; a large one sees sharply and samples coarsely. The plate
// measures the blur from the far field of a circular pupil, sweeps D for the finest resolvable
// angle, and is read against D* = √(cλR), with c from Bessel's series, which it never computes.

/** Trapezoid nodes over one period of the pupil integral: the error is of the order of J₄₈(u),
 * below rounding for every u up to 8, past the second dark ring. */
export const PUPIL_NODES = 24;

/**
 * The far-field amplitude of a circular pupil, relative to its centre, at u = πDθ/λ. Summing
 * strips of the disk across x gives ∫ cos(u x) √(1 − x²) dx over [−1, 1]; with x = sin t that is
 * ∫ cos(u sin t) cos² t dt over a period of a smooth periodic integrand, where the trapezoid rule
 * converges faster than any power. The centre's value is π/2.
 */
export function circularPupil(u: number): number {
  const h = Math.PI / PUPIL_NODES;
  let s = 0;
  for (let k = 0; k < PUPIL_NODES; k++) {
    const t = -Math.PI / 2 + (k + 0.5) * h;
    const c = Math.cos(t);
    s += Math.cos(u * Math.sin(t)) * c * c;
  }
  return (s * h) / (Math.PI / 2);
}

export type Criterion = 'zero' | 'fwhm';
export const CRITERIA: { id: Criterion; label: string }[] = [
  { id: 'zero', label: 'Angle to the first dark ring (Rayleigh)' },
  { id: 'fwhm', label: 'Full width at half intensity' },
];

/**
 * The blur of a facet of diameter `d` at wavelength `lambda` (same unit), in radians, measured
 * from the pupil's far field in θ: the angle of the first zero of the amplitude, or the full
 * width where the intensity falls to half. The root is bracketed by stepping a quarter of λ/d
 * out from the centre, then closed in on by regula falsi with the Illinois modification, which
 * converges superlinearly and never leaves the bracket, to the last bit.
 */
export function blurAngle(d: number, lambda: number, criterion: Criterion, pupil = circularPupil): number {
  const target = criterion === 'zero' ? 0 : Math.SQRT1_2;
  const f = (theta: number) => pupil((Math.PI * d * theta) / lambda) - target;
  const step = lambda / (4 * d);
  let a = 0; let fa = f(a);
  let b = step; let fb = f(b);
  while (fb > 0) { a = b; fa = fb; b += step; fb = f(b); }
  let c = b; let side = 0;
  for (let i = 0; i < 100; i++) {
    const next = (a * fb - b * fa) / (fb - fa);
    const fc = f(next);
    const done = Math.abs(next - c) <= 1e-16 * next || fc === 0;
    c = next;
    if (done) break;
    if (fc > 0) { a = c; fa = fc; if (side === 1) fb /= 2; side = 1; }
    else { b = c; fb = fc; if (side === -1) fa /= 2; side = -1; }
  }
  return criterion === 'zero' ? c : 2 * c;
}

/** The angle between neighbouring facets' axes on an eye of radius `r`. */
export function spacingAngle(d: number, r: number): number {
  return d / r;
}

export type Combine = 'quadrature' | 'sum' | 'max';
export const COMBINES: { id: Combine; label: string }[] = [
  { id: 'quadrature', label: 'In quadrature, √(spacing² + blur²)' },
  { id: 'sum', label: 'Added, spacing + blur' },
  { id: 'max', label: 'The worse of the two' },
];

/** The finest angle a facet resolves, from its spacing and its blur. */
export function resolvable(kind: Combine, spacing: number, blur: number): number {
  if (kind === 'sum') return spacing + blur;
  if (kind === 'max') return Math.max(spacing, blur);
  return Math.hypot(spacing, blur);
}

export interface Sweep {
  /** The facet diameters swept, log-spaced, and the resolvable angle at each. */
  d: Float64Array;
  delta: Float64Array;
  /** The best facet, refined by golden section between the grid's neighbours of its minimum. */
  best: number;
  bestDelta: number;
  evaluations: number;
}

/**
 * Sweep the facet diameter over [lo, hi] (log-spaced, `n` points) for the least resolvable angle,
 * then refine by golden section to a relative width of 1e−12. `delta(d)` is the plate's
 * composition of the measured blur and the spacing; the sweep never sees a closed form.
 */
export function sweep(delta: (d: number) => number, lo: number, hi: number, n: number): Sweep {
  const d = new Float64Array(n);
  const v = new Float64Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    d[i] = lo * (hi / lo) ** (i / (n - 1));
    v[i] = delta(d[i]);
    if (v[i] < v[k]) k = i;
  }
  let a = d[Math.max(0, k - 1)];
  let b = d[Math.min(n - 1, k + 1)];
  const g = (Math.sqrt(5) - 1) / 2;
  let x1 = b - g * (b - a);
  let x2 = a + g * (b - a);
  let f1 = delta(x1);
  let f2 = delta(x2);
  let evaluations = n + 2;
  while (b - a > 1e-12 * b) {
    if (f1 <= f2) { b = x2; x2 = x1; f2 = f1; x1 = b - g * (b - a); f1 = delta(x1); }
    else { a = x1; x1 = x2; f1 = f2; x2 = a + g * (b - a); f2 = delta(x2); }
    evaluations++;
  }
  const best = 0.5 * (a + b);
  return { d, delta: v, best, bestDelta: delta(best), evaluations: evaluations + 1 };
}

/**
 * The oracle's Airy constant, c = (blur angle) · D/λ, from Bessel's power series and not from
 * the pupil: J₁(x) = Σ (−1)^k (x/2)^(2k+1) / (k!(k+1)!), and the far-field amplitude 2J₁(u)/u.
 * The first zero of J₁ over π, or twice the half-intensity point of 2J₁(u)/u over π.
 */
export function airyConstant(criterion: Criterion): number {
  const j1 = (x: number) => {
    let term = x / 2;
    let s = term;
    for (let k = 1; k < 60; k++) {
      term *= -(x * x) / (4 * k * (k + 1));
      s += term;
    }
    return s;
  };
  const f = criterion === 'zero' ? (u: number) => j1(u) : (u: number) => (2 * j1(u)) / u - Math.SQRT1_2;
  let lo = criterion === 'zero' ? 3 : 1;
  let hi = criterion === 'zero' ? 4.5 : 2;
  for (let i = 0; i < 200 && hi - lo > 1e-16 * hi; i++) {
    const mid = 0.5 * (lo + hi);
    if (f(mid) > 0) lo = mid; else hi = mid;
  }
  const u = 0.5 * (lo + hi);
  return criterion === 'zero' ? u / Math.PI : (2 * u) / Math.PI;
}

/** The closed forms for blur cλ/D and spacing D/R: the best facet √(cλR), where the two are equal,
 * and the finest angle there, s = √(cλ/R) times √2 (quadrature), 2 (sum) or 1 (max). */
export function closedForm(c: number, lambda: number, r: number, kind: Combine) {
  const best = Math.sqrt(c * lambda * r);
  const s = Math.sqrt((c * lambda) / r);
  const delta = kind === 'quadrature' ? Math.SQRT2 * s : kind === 'sum' ? 2 * s : s;
  return { best, delta };
}
