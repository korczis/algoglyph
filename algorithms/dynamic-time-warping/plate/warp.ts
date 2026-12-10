// A jab graded against a template whatever its tempo: the template's elbow angle, an attempt that
// is the same movement played back through a known time warp (slower or faster, a slow start and
// a quick finish), short of full extension if asked and noisy, and dynamic time warping between
// them inside a Sakoe–Chiba band. Because the warp is known, the alignment DTW finds can be
// checked against the true one. Nothing here draws.
import { gaussian, mulberry32 } from '../../../src/core/random';
import { minJerk } from '../../../src/plates/_shared/motion/jerk';

/** Frames of the template, at 30 frames a second. */
export const TEMPLATE_FRAMES = 45;
/** The guard's elbow angle and the extension's gain (°). */
export const GUARD = 90;
export const EXTEND = 80;

/** The jab's extension, 0 at the guard and 1 locked out, at fraction u of the movement. */
export function jab(u: number): number {
  if (u < 0.1) return 0;
  if (u < 0.4) return minJerk((u - 0.1) / 0.3);
  if (u < 0.5) return 1;
  if (u < 0.85) return 1 - minJerk((u - 0.5) / 0.35);
  return 0;
}

export interface Pair {
  template: Float64Array; attempt: Float64Array;
  /** For each attempt frame, the template frame it truly shows (fractional). */
  truth: Float64Array;
}

/**
 * The template, and an attempt `tempo` times as long whose time runs as s^(1 + warp) (a slow
 * start and a quick finish for warp > 0), reaching `reach` of the extension, with noise (°).
 */
export function pair(seed: number, tempo: number, warp: number, reach: number, noise: number): Pair {
  const M = TEMPLATE_FRAMES; const N = Math.max(2, Math.round(M * tempo));
  const template = new Float64Array(M);
  for (let i = 0; i < M; i++) template[i] = GUARD + EXTEND * jab(i / (M - 1));
  const rnd = mulberry32(seed);
  const attempt = new Float64Array(N); const truth = new Float64Array(N);
  for (let j = 0; j < N; j++) {
    const u = (j / (N - 1)) ** (1 + warp);
    truth[j] = u * (M - 1);
    attempt[j] = GUARD + EXTEND * reach * jab(u) + noise * gaussian(rnd);
  }
  return { template, attempt, truth };
}

/** Whether cell (i, j) lies inside the band of radius r around the diagonal of an M × N matrix. */
export const inBand = (i: number, j: number, M: number, N: number, r: number): boolean =>
  Math.abs(i - (j * (M - 1)) / (N - 1)) <= r;

export interface Alignment {
  /** Accumulated cost, M × N row-major by template frame i; Infinity outside the band. */
  D: Float64Array;
  M: number; N: number;
  cells: number;
  /** The optimal path from (0, 0) to (M − 1, N − 1), as [i, j] pairs. */
  path: [number, number][];
  /** The total cost along the path, and the cost per step. */
  cost: number; perStep: number;
}

/** DTW with absolute differences and steps (1, 0), (0, 1) and (1, 1), inside the band. */
export function dtw(a: ArrayLike<number>, b: ArrayLike<number>, r: number): Alignment {
  const M = a.length; const N = b.length;
  const D = new Float64Array(M * N).fill(Infinity);
  let cells = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < M; i++) {
      if (!inBand(i, j, M, N, r)) continue;
      cells++;
      const c = Math.abs(a[i] - b[j]);
      if (i === 0 && j === 0) { D[0] = c; continue; }
      const up = i > 0 ? D[(i - 1) * N + j] : Infinity;
      const left = j > 0 ? D[i * N + j - 1] : Infinity;
      const diag = i > 0 && j > 0 ? D[(i - 1) * N + j - 1] : Infinity;
      D[i * N + j] = c + Math.min(up, left, diag);
    }
  }
  const path: [number, number][] = [];
  let i = M - 1; let j = N - 1;
  if (Number.isFinite(D[i * N + j])) {
    path.push([i, j]);
    while (i > 0 || j > 0) {
      const diag = i > 0 && j > 0 ? D[(i - 1) * N + j - 1] : Infinity;
      const up = i > 0 ? D[(i - 1) * N + j] : Infinity;
      const left = j > 0 ? D[i * N + j - 1] : Infinity;
      if (diag <= up && diag <= left) { i--; j--; } else if (up <= left) i--; else j--;
      path.push([i, j]);
    }
    path.reverse();
  }
  const cost = D[M * N - 1];
  return { D, M, N, cells, path, cost, perStep: path.length ? cost / path.length : NaN };
}

/** The attempt resampled to the template's length and compared frame for frame: mean |difference|. */
export function lockStep(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const M = a.length; const N = b.length;
  let s = 0;
  for (let i = 0; i < M; i++) {
    const x = (i * (N - 1)) / (M - 1); const k = Math.min(N - 2, Math.floor(x)); const f = x - k;
    s += Math.abs(a[i] - (b[k] * (1 - f) + b[k + 1] * f));
  }
  return s / M;
}

/** How far the path's template frame lies from the true one, averaged over the attempt's frames. */
export function warpError(al: Alignment, truth: ArrayLike<number>): number {
  const sum = new Float64Array(al.N); const cnt = new Float64Array(al.N);
  for (const [i, j] of al.path) { sum[j] += i; cnt[j]++; }
  let e = 0; let n = 0;
  for (let j = 0; j < al.N; j++) if (cnt[j]) { e += Math.abs(sum[j] / cnt[j] - truth[j]); n++; }
  return n ? e / n : NaN;
}
