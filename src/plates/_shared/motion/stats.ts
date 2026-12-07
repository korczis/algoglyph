// Small measurements the human-motion plates share: a mean, a spread, a root mean square and a
// least-squares line, each over the samples a plate has shown so far. Nothing here draws.

/** Degrees in a radian. */
export const DEG = 180 / Math.PI;

export function mean(xs: ArrayLike<number>, from = 0, to = xs.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += xs[i];
  return to > from ? s / (to - from) : NaN;
}

/** The sample standard deviation (n − 1 in the denominator). */
export function sd(xs: ArrayLike<number>, from = 0, to = xs.length): number {
  const n = to - from;
  if (n < 2) return NaN;
  const m = mean(xs, from, to);
  let s = 0;
  for (let i = from; i < to; i++) s += (xs[i] - m) ** 2;
  return Math.sqrt(s / (n - 1));
}

export function rms(xs: ArrayLike<number>, from = 0, to = xs.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += xs[i] * xs[i];
  return to > from ? Math.sqrt(s / (to - from)) : NaN;
}

/** The least-squares line through (x, y) points: [intercept, slope]. */
export function fitLine(xs: ArrayLike<number>, ys: ArrayLike<number>): [number, number] {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return [NaN, NaN];
  const mx = mean(xs, 0, n); const my = mean(ys, 0, n);
  let sxy = 0; let sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  const b = sxx > 0 ? sxy / sxx : NaN;
  return [my - b * mx, b];
}

/** A number with a fixed count of digits and its unit, or a dash when there is none yet. */
export const fixed = (v: number, digits: number, unit = ''): string =>
  (Number.isFinite(v) ? `${v.toFixed(digits)}${unit ? ` ${unit}` : ''}` : '—');
