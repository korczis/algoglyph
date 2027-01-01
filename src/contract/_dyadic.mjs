// Exact arithmetic on doubles for the oracles of the simulation packages (ADR 0032). A finite double
// is a whole number times a power of two, so sums, differences and products of doubles have exact
// values here: { m, e } is m · 2^e with m a BigInt. A script that rounds can then be judged against
// the exact value and a bound derived from how many roundings it does, never against a second
// rounded computation. A file whose name starts with an underscore is a helper, not a registry module.

/** The exact value of a finite double. */
export function dyadic(x) {
  if (!Number.isFinite(x)) throw new Error(`${x} is not a finite number`);
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const bits = view.getBigUint64(0), field = Number((bits >> 52n) & 0x7ffn), low = bits & 0xfffffffffffffn;
  const m = field ? low | 0x10000000000000n : low;
  return { m: bits >> 63n ? -m : m, e: (field || 1) - 1075 };
}

/** 2^e, exactly: a derived bound's smallest term may lie far below the smallest double. */
export const power = (e) => ({ m: 1n, e });

export function add(a, b) {
  const e = Math.min(a.e, b.e);
  return { m: (a.m << BigInt(a.e - e)) + (b.m << BigInt(b.e - e)), e };
}
export const neg = (a) => ({ m: -a.m, e: a.e });
export const sub = (a, b) => add(a, neg(b));
export const mul = (a, b) => ({ m: a.m * b.m, e: a.e + b.e });
export const abs = (a) => ({ m: a.m < 0n ? -a.m : a.m, e: a.e });
/** Below 0, 0 or above 0 as a is less than, equal to or greater than b. */
export const compare = (a, b) => { const { m } = sub(a, b); return m < 0n ? -1 : m > 0n ? 1 : 0; };
/** The sum of any number of terms. */
export const total = (...terms) => terms.reduce(add);

/**
 * What k roundings can do to a product: |Π(1 + δᵢ) − 1| ≤ ku/(1 − ku) for |δᵢ| ≤ u = 2⁻⁵³ (Higham,
 * Accuracy and Stability of Numerical Algorithms, lemma 3.1), rounded up to a multiple of 2⁻¹²⁰.
 */
export const gamma = (k) => ({ m: (BigInt(k) << 120n) / ((1n << 53n) - BigInt(k)) + 1n, e: -120 });

/** Rounded to a double for a message only, by the leading 64 bits; never for a verdict. */
export function approx({ m, e }) {
  const extra = Math.max(0, (m < 0n ? -m : m).toString(2).length - 64);
  return Number(m >> BigInt(extra)) * 2 ** (e + extra);
}
