// A paramagnet: independent moments of angular momentum J in a field, each state m_J weighted by
// Boltzmann's factor. The plate sums the 2J + 1 states (quantum) or integrates over every
// direction (classical), and never evaluates Brillouin's or Langevin's closed forms, which are
// the oracle; nor the Curie constant, nor the Weiss Curie temperature, which it measures.

/** Bohr magneton over Boltzmann's constant, K/T: μ_B = 9.2740100783e−24 J/T, k = 1.380649e−23 J/K. */
export const MU_B_OVER_K = 9.2740100783e-24 / 1.380649e-23;

export interface Response {
  /** M/M_s, the mean moment along the field over its largest value. */
  m: number;
  /** 1 − M/M_s, summed directly so that it keeps its digits near saturation. */
  deficit: number;
}

/**
 * The quantum paramagnet: x = gμ_B J B/kT, states m_J = −J … J weighted e^(x m_J/J). Below
 * x = 20 the states pair up as sinh and cosh, so a weak field loses no digits; above it the sums
 * are taken relative to the top state. The deficit counts the states k = J − m_J below the top.
 */
export function brillouin(j: number, x: number): Response {
  if (x < 0) { const r = brillouin(j, -x); return { m: -r.m, deficit: 2 - r.deficit }; }
  const states = Math.round(2 * j) + 1;
  let top = 0; let below = 0; let weight = 0;
  for (let k = 0; k < states; k++) {
    const w = Math.exp((-k * x) / j);
    weight += w; top += k * w; below += (j - k) * w;
  }
  const deficit = top / (j * weight);
  let m = below / (j * weight);
  if (x < 20) {
    let num = 0; let den = states % 2; // an integer J has the state m_J = 0
    for (let k = 0; k < states; k++) {
      const mj = j - k;
      if (mj <= 0) continue;
      num += 2 * mj * Math.sinh((x * mj) / j);
      den += 2 * Math.cosh((x * mj) / j);
    }
    m = num / (j * den);
  }
  return { m, deficit };
}

/** Gauss–Legendre nodes and weights on [−1, 1], by Newton's method on P_n. */
export function gaussLegendre(n: number): { x: Float64Array; w: Float64Array } {
  const x = new Float64Array(n); const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1; let p1 = z;
      for (let k = 2; k <= n; k++) { const p2 = ((2 * k - 1) * z * p1 - (k - 1) * p0) / k; p0 = p1; p1 = p2; }
      dp = (n * (z * p1 - p0)) / (z * z - 1);
      const dz = p1 / dp;
      z -= dz;
      if (Math.abs(dz) < 1e-16) break;
    }
    x[i] = z; w[i] = 2 / ((1 - z * z) * dp * dp);
  }
  return { x, w };
}

const GL = gaussLegendre(10);

/**
 * The classical paramagnet: a moment free to point anywhere, weighted e^(x cos θ) over the
 * sphere, whose element is sin θ dθ. With w = 1 − cos θ that is e^(−xw) dw on [0, 2], cut where
 * e^(−xw) < e^(−40) and split into panels of width at most 2/x, each a 10-point Gauss–Legendre
 * rule. M/M_s = 1 − ⟨w⟩, and ⟨w⟩ is the deficit. `solidAngle` false weights dθ instead, the slip
 * of forgetting the sphere's measure (dθ = dw/√(w(2 − w))).
 */
export function langevin(x: number, solidAngle = true): Response {
  if (x < 0) { const r = langevin(-x, solidAngle); return { m: -r.m, deficit: 2 - r.deficit }; }
  const end = Math.min(2, 40 / Math.max(x, 1e-300));
  const panels = Math.max(1, Math.ceil((x * end) / 2));
  const h = end / panels;
  let weight = 0; let mean = 0;
  for (let p = 0; p < panels; p++) {
    const a = p * h;
    for (let i = 0; i < 10; i++) {
      const w = a + (h * (GL.x[i] + 1)) / 2;
      let f = GL.w[i] * Math.exp(-x * w);
      if (!solidAngle) f /= Math.sqrt(w * (2 - w));
      weight += f; mean += f * w;
    }
  }
  const deficit = mean / weight;
  return { m: 1 - deficit, deficit };
}

/** A response function of the reduced argument x. */
export type Mag = (x: number) => number;

/**
 * The self-consistent mean-field magnetisation: m = f(xB + a·m), with xB the reduced external
 * field and a the molecular field's reduced strength, by bisection on m. For xB > 0 the root is
 * the one in (0, 1); with no field it is the largest, zero when no other exists. `tol` is the
 * bracket's final width: the readouts take it to the last bit, the drawn curve to a pixel.
 */
export function selfConsistent(f: Mag, xB: number, a: number, tol = 1e-18): number {
  const g = (m: number) => f(xB + a * m) - m;
  let lo = 0; let hi = 1;
  if (xB === 0) {
    // the paramagnetic root m = 0 is the only one unless m slightly above zero still rises
    lo = 1e-9;
    if (g(lo) <= 0) return 0;
  }
  for (let i = 0; i < 200 && hi - lo > tol; i++) {
    const mid = 0.5 * (lo + hi);
    if (g(mid) > 0) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * The Curie temperature measured from the response: the highest temperature at which the
 * paramagnetic state is unstable, f(a(T)·ε)/ε > 1 for a small ε, found by bisection on ln T.
 * `aOfT` gives the molecular field's reduced strength at T.
 */
export function onsetTemperature(f: Mag, aOfT: (t: number) => number, lo = 1e-3, hi = 1e6): number {
  const eps = 1e-6;
  const unstable = (t: number) => f(aOfT(t) * eps) / eps > 1;
  if (!unstable(lo)) return 0;
  let a = Math.log(lo); let b = Math.log(hi);
  for (let i = 0; i < 200 && b - a > 1e-15; i++) {
    const mid = 0.5 * (a + b);
    if (unstable(Math.exp(mid))) a = mid; else b = mid;
  }
  return Math.exp(0.5 * (a + b));
}

/** The oracle: Brillouin's closed form B_J(x). */
export function brillouinClosed(j: number, x: number): number {
  const a = (2 * j + 1) / (2 * j);
  const b = 1 / (2 * j);
  return a / Math.tanh(a * x) - b / Math.tanh(b * x);
}

/** The oracle: Langevin's closed form coth x − 1/x. */
export const langevinClosed = (x: number) => 1 / Math.tanh(x) - 1 / x;
