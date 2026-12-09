// What the lattice Boltzmann plate is held to, from its controls alone: none of these steps the
// lattice or reads its populations.
//   viscosity        ν = (τ − ½)/3, the Chapman–Enskog viscosity of BGK on D2Q9 (c_s² = 1/3)
//   poiseuille       the steady profile of a channel driven by a body force, u = F y (H − y)/(2ρν)
//   shearDecay       the decay per step of a shear wave on the linearised lattice itself: one
//                    Fourier mode of the nine populations, iterated as a 9 × 9 complex map
//   strouhalBand     the Strouhal number of a circular cylinder's wake from published fits to
//                    measurements, at the Reynolds number the controls give, widened for the
//                    channel's walls by the speed in the gap beside the cylinder
// The weights below are this module's own, written out again: a slip in the simulation's weights
// leaves the oracle where it was.

const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
const EX = [0, 1, 0, -1, 0, 1, -1, -1, 1];
const EY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
/** Each velocity with x and y swapped: the mirror in the diagonal y = x. */
const SWAP = [0, 2, 1, 4, 3, 5, 8, 7, 6];

/** The kinematic viscosity of BGK at relaxation time τ, in lattice units. */
export const viscosity = (tau: number): number => (tau - 0.5) / 3;

/** The centreline speed of a channel H wide driven by force density F: F H²/(8ρν). */
export const poiseuilleMax = (force: number, H: number, nu: number, rho = 1): number => (force * H * H) / (8 * rho * nu);

/** The steady speed at height y across a channel 0 ≤ y ≤ H. */
export const poiseuille = (force: number, H: number, nu: number, y: number, rho = 1): number => (force * y * (H - y)) / (2 * rho * nu);

/**
 * The factor by which a shear wave of wavevector (k, k) shrinks in one step of the linearised
 * D2Q9 BGK lattice of viscosity ν: the largest eigenvalue's modulus of the map on the
 * populations' Fourier amplitudes that are odd under the mirror y = x (the shear mode and the
 * fast kinetic modes; the sound modes are even). The map is h_q ← e^{−ik·c_q}((1 − 1/τ) h_q +
 * (1/τ) w_q (ρ + 3 c_q·j)) at τ = 3ν + ½, iterated from a shear wave until the ratio of norms
 * stops moving.
 */
export function shearDecay(nu: number, k: number): number {
  // the relaxation time of this viscosity, τ = 3ν + ½
  const om = 1 / (3 * nu + 0.5);
  const re = new Float64Array(9);
  const im = new Float64Array(9);
  const cr = new Float64Array(9);
  const ci = new Float64Array(9);
  for (let q = 0; q < 9; q++) {
    // e^{−ik·c}
    cr[q] = Math.cos(k * (EX[q] + EY[q]));
    ci[q] = -Math.sin(k * (EX[q] + EY[q]));
    // a shear wave: momentum (1, −1) across the wavevector (1, 1)
    re[q] = W[q] * 3 * (EX[q] - EY[q]);
  }
  let lambda = 0;
  for (let it = 0; it < 20000; it++) {
    let rr = 0;
    let ri = 0;
    let jxr = 0;
    let jxi = 0;
    let jyr = 0;
    let jyi = 0;
    for (let q = 0; q < 9; q++) {
      rr += re[q];
      ri += im[q];
      jxr += EX[q] * re[q];
      jxi += EX[q] * im[q];
      jyr += EY[q] * re[q];
      jyi += EY[q] * im[q];
    }
    const nr = new Float64Array(9);
    const ni = new Float64Array(9);
    for (let q = 0; q < 9; q++) {
      const pr = (1 - om) * re[q] + om * W[q] * (rr + 3 * (EX[q] * jxr + EY[q] * jyr));
      const pi = (1 - om) * im[q] + om * W[q] * (ri + 3 * (EX[q] * jxi + EY[q] * jyi));
      nr[q] = cr[q] * pr - ci[q] * pi;
      ni[q] = cr[q] * pi + ci[q] * pr;
    }
    // kept odd under the mirror, so round-off never seeds the slower sound modes
    let norm = 0;
    for (let q = 0; q < 9; q++) {
      const s = SWAP[q];
      re[q] = 0.5 * (nr[q] - nr[s]);
      im[q] = 0.5 * (ni[q] - ni[s]);
    }
    for (let q = 0; q < 9; q++) norm += re[q] * re[q] + im[q] * im[q];
    norm = Math.sqrt(norm);
    for (let q = 0; q < 9; q++) { re[q] /= norm; im[q] /= norm; }
    if (it > 50 && Math.abs(norm - lambda) < 1e-16) return norm;
    lambda = norm;
  }
  return lambda;
}

/** One published fit of a circular cylinder's Strouhal number against Reynolds number. */
export interface StrouhalFit { source: string; lo: number; hi: number; st: (re: number) => number }

/**
 * Fits to measured shedding frequencies behind a circular cylinder in the laminar, parallel
 * shedding regime, each over the Reynolds numbers its measurements cover.
 */
export const STROUHAL_FITS: StrouhalFit[] = [
  // Roshko (1954), NACA Report 1191: F = 0.212 Re − 4.5, so St = F/Re
  { source: 'roshko-1954', lo: 50, hi: 150, st: (re) => 0.212 - 4.5 / re },
  // Williamson (1988), the universal curve of parallel shedding: St = −3.3265/Re + 0.1816 + 1.6e−4 Re
  { source: 'williamson-1988', lo: 49, hi: 178, st: (re) => -3.3265 / re + 0.1816 + 1.6e-4 * re },
  // Fey, König and Eckelmann (1998): St = 0.2684 − 1.0356/√Re
  { source: 'fey-koenig-eckelmann-1998', lo: 47, hi: 180, st: (re) => 0.2684 - 1.0356 / Math.sqrt(re) },
];

/**
 * The band a cylinder's Strouhal number in a channel of blockage β = D/H lies in, at `re`: from the
 * lowest published fit valid there to the highest referred to the speed in the gap beside the
 * cylinder, U·H/(H − D) by continuity, the most the walls can crowd the flow past it. Null where
 * no fit applies.
 */
export function strouhalBand(re: number, blockage: number): [number, number] | null {
  const at = STROUHAL_FITS.filter((f) => re >= f.lo && re <= f.hi).map((f) => f.st(re));
  if (!at.length) return null;
  return [Math.min(...at), Math.max(...at) / (1 - blockage)];
}
