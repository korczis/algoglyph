// The two statistics the random generators report (additive-congruential, linear-congruential), from
// exact integer sums over BigInt: nothing is scaled to [0, 1) and no mean is taken off.

/** Pearson's χ² of x/m over 16 equal bins: (16·Σ count² − N²) / N. */
export function chiSquareOf(xs, m) {
  const bins = Array(16).fill(0);
  for (const x of xs) bins[Number((16n * BigInt(x)) / BigInt(m))]++;
  return (16 * bins.reduce((s, k) => s + k * k, 0) - xs.length ** 2) / xs.length;
}

/**
 * The lag-one correlation, null when one side does not vary, and how far a double-precision
 * computation may stray from it: the rounding of the mean and of each deviation, against the
 * spread, which matters only when the numbers differ by a few parts in 2^31.
 */
export function serialOf(xs, m) {
  const n = xs.length - 1;
  let su = 0n, sv = 0n, suu = 0n, svv = 0n, suv = 0n;
  for (let i = 0; i < n; i++) {
    const u = BigInt(xs[i]), v = BigInt(xs[i + 1]);
    su += u; sv += v; suu += u * u; svv += v * v; suv += u * v;
  }
  const N = BigInt(n);
  const du = N * suu - su * su, dv = N * svv - sv * sv;
  if (du === 0n || dv === 0n) return { r: null, slack: 0 };
  const sd = Math.sqrt(Number(du < dv ? du : dv)) / (n * m);
  return {
    r: Number(N * suv - su * sv) / Math.sqrt(Number(du)) / Math.sqrt(Number(dv)),
    slack: 1e-9 + 4 * ((n * 2 ** -53 / sd) ** 2 + 2 ** -53 / sd),
  };
}

/** null when chi_square and serial_correlation are those of the numbers, else what differs. */
export function statisticsError(out, m) {
  const xs = out.values;
  if (!Array.isArray(xs) || xs.length < 2 || !xs.every((x) => Number.isInteger(x) && x >= 0 && x < m)) return `values must be 2 or more integers in [0, ${m})`;
  const chi = chiSquareOf(xs, m);
  if (!(Math.abs(out.chi_square - chi) <= 1e-9 * (xs.length + chi))) return `chi_square is ${out.chi_square}, the bins give ${chi}`;
  const { r, slack } = serialOf(xs, m), got = out.serial_correlation;
  if (r === null) return got === null || Number.isNaN(got) ? null : `serial_correlation is ${got}, but the numbers do not vary, so there is none`;
  return typeof got === 'number' && Math.abs(got - r) <= slack ? null : `serial_correlation is ${got}, the exact sums give ${r}`;
}
