// The oracles of colour-matching: closed forms that read only the controls and the fit's printed
// coefficients, never a sampled spectrum, the sampled observer or the elimination's result.
//   lobe areas      ∫ a·exp(−½t²) over a two-sided lobe is a·√(π/2)·(1/γ + 1/δ), so the fit's
//                   white point (an equal-energy spectrum's chromaticity) is a ratio of sums
//   Gaussian light  a Gaussian times either half of a lobe is a Gaussian on a half-line, so the
//                   tristimulus values of a Gaussian light are sums of erfc
//   Cramer's rule   the weights of three primaries as ratios of determinants
//   the triangle    whether a chromaticity lies inside three others, by the signs of three
//                   cross products (no barycentric solve)
import { LOBES, type Lobe, type XYZ } from './cmf';

/** erfc(x), from the series of e^(x²)erf(x) below 2 (all its terms positive) and Laplace's
 * continued fraction above (Abramowitz and Stegun 7.1.6 and 7.1.14). */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x < 2) {
    let term = x; let sum = x;
    for (let n = 1; n < 200 && term > 1e-17 * sum; n++) { term *= (2 * x * x) / (2 * n + 1); sum += term; }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * sum;
  }
  let t = x;
  for (let n = 300; n >= 1; n--) t = x + n / 2 / t;
  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * t);
}

/** The standard normal distribution function Φ(z). */
export const Phi = (z: number): number => 0.5 * erfc(-z / Math.SQRT2);

/** The area under one two-sided lobe. */
export const lobeArea = (l: Lobe): number => l.a * Math.sqrt(Math.PI / 2) * (1 / l.left + 1 / l.right);

/** The fit's own ∫x̄, ∫ȳ, ∫z̄ over all wavelengths: an equal-energy spectrum's XYZ per unit power. */
export function lobeAreas(): XYZ {
  const sum = (ls: readonly Lobe[]) => ls.reduce((s, l) => s + lobeArea(l), 0);
  return [sum(LOBES.x), sum(LOBES.y), sum(LOBES.z)];
}

/** The ∫ of a Gaussian light of power `power`, centre m and spread s against one lobe. */
function lightOnLobe(m: number, s: number, power: number, l: Lobe): number {
  let out = 0;
  for (const [inv, below] of [[l.left, true], [l.right, false]] as [number, boolean][]) {
    const sig = 1 / inv;
    const q = s * s + sig * sig;
    const v = (s * sig) / Math.sqrt(q);
    const mid = (m * sig * sig + l.mu * s * s) / q;
    const z = (l.mu - mid) / v;
    out += power * l.a * (v / s) * Math.exp(-((m - l.mu) ** 2) / (2 * q)) * Phi(below ? z : -z);
  }
  return out;
}

/** The XYZ of a Gaussian light (power, centre m, spread s in nm), in closed form. */
export function gaussianXYZ(m: number, s: number, power = 1): XYZ {
  const sum = (ls: readonly Lobe[]) => ls.reduce((acc, l) => acc + lightOnLobe(m, s, power, l), 0);
  return [sum(LOBES.x), sum(LOBES.y), sum(LOBES.z)];
}

const det3 = (m: number[][]): number =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
  - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
  + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

/** The weights of three primaries (their XYZ as given) that match `target`, by Cramer's rule. */
export function cramer(primaries: XYZ[], target: XYZ): XYZ {
  const M = [0, 1, 2].map((r) => primaries.map((p) => p[r]));
  const d = det3(M);
  return [0, 1, 2].map((j) => det3(M.map((row, r) => row.map((v, c) => (c === j ? target[r] : v)))) / d) as XYZ;
}

/** Whether p lies strictly inside the triangle abc: the three edge cross products agree in sign. */
export function insideTriangle(p: [number, number], a: [number, number], b: [number, number], c: [number, number]): boolean {
  const cross = (o: [number, number], u: [number, number], q: [number, number]) =>
    (u[0] - o[0]) * (q[1] - o[1]) - (u[1] - o[1]) * (q[0] - o[0]);
  const d1 = cross(a, b, p); const d2 = cross(b, c, p); const d3 = cross(c, a, p);
  return (d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0);
}

/** Chromaticity of XYZ, written out again so the oracle shares nothing with the plate's. */
export const xyOf = (c: XYZ): [number, number] => [c[0] / (c[0] + c[1] + c[2]), c[1] / (c[0] + c[1] + c[2])];
