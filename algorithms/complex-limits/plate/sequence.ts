// The sequences of complex-limits, computed in plain complex arithmetic: (1 + z/n)ⁿ at n = 2ᵏ by k
// squarings, and the partial sums of three power series by their term recurrences. Their limits
// in closed form are in ./limit.ts, kept apart so that a slip planted here cannot reach them.

export type SeriesId = 'exp' | 'geometric' | 'log';

export interface Path {
  re: Float64Array;
  im: Float64Array;
}

/** (1 + z/2ᵏ)^(2ᵏ) for k = 0 … K, each by k squarings of 1 + z/2ᵏ. */
export function compound(zr: number, zi: number, K: number): Path {
  const re = new Float64Array(K + 1);
  const im = new Float64Array(K + 1);
  for (let k = 0; k <= K; k++) {
    const n = 2 ** k;
    let a = 1 + zr / n;
    let b = zi / n;
    for (let s = 0; s < k; s++) {
      const a2 = a * a - b * b;
      b = 2 * a * b;
      a = a2;
    }
    re[k] = a;
    im[k] = b;
  }
  return { re, im };
}

/** The partial sums S₀ … S_N of the series at z: Σ zᵏ/k! (e^z), Σ zᵏ (1/(1 − z)) and
 * Σ (−1)^(k+1) zᵏ/k (log(1 + z)), each term from the one before. */
export function partialSums(id: SeriesId, zr: number, zi: number, N: number): Path {
  const re = new Float64Array(N + 1);
  const im = new Float64Array(N + 1);
  // the running power zᵏ, or zᵏ/k! for exp
  let pr = 1; let pi = 0;
  let sr = id === 'log' ? 0 : 1; let si = 0;
  re[0] = sr; im[0] = si;
  for (let k = 1; k <= N; k++) {
    const qr = pr * zr - pi * zi;
    const qi = pr * zi + pi * zr;
    pr = qr; pi = qi;
    if (id === 'exp') { pr /= k; pi /= k; }
    if (id === 'log') {
      const w = (k % 2 === 1 ? 1 : -1) / k;
      sr += w * pr; si += w * pi;
    } else {
      sr += pr; si += pi;
    }
    re[k] = sr; im[k] = si;
  }
  return { re, im };
}
