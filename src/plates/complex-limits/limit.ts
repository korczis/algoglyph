// The closed forms complex-limits checks its sequences against, from z alone: the limits e^z,
// 1/(1 − z) and the principal log(1 + z), and what each sequence's error should do on the way.
import type { SeriesId } from './sequence';

/** e^z = e^x·(cos y + i·sin y). */
export function expOf(zr: number, zi: number): [number, number] {
  const m = Math.exp(zr);
  return [m * Math.cos(zi), m * Math.sin(zi)];
}

/** The limit of each series at z, inside its radius of convergence. */
export function seriesLimit(id: SeriesId, zr: number, zi: number): [number, number] {
  if (id === 'exp') return expOf(zr, zi);
  if (id === 'geometric') {
    const dr = 1 - zr; const di = -zi; const d = dr * dr + di * di;
    return [dr / d, -di / d];
  }
  return [0.5 * Math.log((1 + zr) ** 2 + zi * zi), Math.atan2(zi, 1 + zr)];
}

/** The radius of convergence of each series. */
export function radius(id: SeriesId): number {
  return id === 'exp' ? Infinity : 1;
}

/** The ratio of the error after N terms to the error after N − 1, as the series' remainder
 * predicts: exactly |z| for the geometric series, whose remainder is z^(N+1)/(1 − z); |z|·N/(N + 1)
 * for log(1 + z), whose remainder leads with z^(N+1)/((N + 1)(1 + z)); and |z|/(N + 1) for e^z,
 * whose remainder leads with z^(N+1)/(N + 1)!. */
export function predictedRatio(id: SeriesId, zr: number, zi: number, N: number): number {
  const r = Math.hypot(zr, zi);
  if (id === 'geometric') return r;
  if (id === 'log') return (r * N) / (N + 1);
  return r / (N + 1);
}

/** |z^(N+1)/(1 − z)|: the geometric series' error after N terms, exactly. */
export function geometricRemainder(zr: number, zi: number, N: number): number {
  return Math.hypot(zr, zi) ** (N + 1) / Math.hypot(1 - zr, zi);
}
