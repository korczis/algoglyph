// The roots-and-logarithms entries of the contract registries (ADR 0032): the independent judge of
// algorithms/roots-and-logarithms/algorithm.rhai. Every product is formed in BigInt, where the package
// has 64 bits and builds the large one bit by bit; the root comes from bisection over integers, not
// from the pencil method, and the logarithms from the platform. It never calls the package's check().
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';

/** The declared ranges of the package's request (meta().params). */
const RANGES = { a: [2, 9], digits: [2, 8], iterations: [1, 30], steps: [1, 400], rungs: [2, 24] };

const text = (v) => JSON.stringify(v);

/** The largest integer whose square is at most n. */
export function rootBelow(n) {
  let low = 0n, high = n + 1n;
  while (high - low > 1n) {
    const mid = (low + high) / 2n;
    if (mid * mid <= n) low = mid; else high = mid;
  }
  return low;
}

/** Both root finders, bisection and the ladder in BigInt, as plain numbers. */
export const worked = once(({ a, digits, iterations, steps, rungs }) => {
  const S = 10n ** BigInt(digits), A = BigInt(a) * S, T = A * S;
  const newton = [S], secant = [S, A], bisection = [S];
  for (let k = 0; k < iterations; k++) newton.push((newton[k] + T / newton[k]) / 2n);
  for (let k = 1; k < iterations; k++) {
    const [x, y] = [secant[k - 1], secant[k]], rise = y * y - x * x;
    secant.push(rise ? y - ((y * y - T) * (y - x)) / rise : y);
  }
  for (let k = 0, hi = A; k < steps; k++) {
    const lo = bisection[k], mid = (lo + hi) / 2n;
    if (mid * mid <= T) bisection.push(mid); else { bisection.push(lo); hi = mid; }
  }
  const ladder = { rungs: [], bits: [], sums: [], corrected: [], ln10: [] };
  for (let k = 1n, r = 10n * S, left = A, sum = 0n; k <= BigInt(rungs); k++) {
    r = rootBelow(r * S);
    const fits = left >= r;
    if (fits) { left = (left * S) / r; sum += S >> k; }
    const ln10 = (r - S) << k;
    for (const [name, v] of Object.entries({ rungs: r, bits: fits ? 1n : 0n, sums: sum, corrected: sum + ((left - S) * S) / ln10, ln10 })) ladder[name].push(Number(v));
  }
  return { scale: Number(S), reference: Number(rootBelow(T)), newton: newton.map(Number), secant: secant.slice(0, Math.max(2, iterations + 1)).map(Number), bisection: bisection.map(Number), ladder };
});

/** Correct digits of each value against `truth`, between 0 and the digits carried. */
const digitsOf = (xs, truth, cap) => xs.map((x) => (x === truth ? cap : Math.min(cap, Math.max(0, -Math.log10(Math.abs(x / truth - 1))))));

/** The next count over this one at the last pair past 5 digits and short of 90 % of the cap, or null. */
const ratioOf = (d, cap) => d.slice(1).reduce((kept, next, k) => (d[k] >= 5 && next <= 0.9 * cap ? next / d[k] : kept), null);

/** The least-squares slope over the points from place `from` on, or null with fewer than two. */
function slopeFrom(d, from) {
  const ys = d.slice(from), n = ys.length;
  if (n < 2) return null;
  const sums = ys.reduce(([x, y, xy, xx], v, i) => [x + i, y + v, xy + i * v, xx + i * i], [0, 0, 0, 0]);
  return (n * sums[2] - sums[0] * sums[1]) / (n * sums[3] - sums[0] ** 2);
}

function requestError(input) {
  for (const [k, [low, high]] of Object.entries(RANGES)) {
    const v = input?.[k];
    if (!Number.isInteger(v) || v < low || v > high) return `${k} must be an integer from ${low} to ${high}`;
  }
  return input.rungs <= 3 * input.digits ? null : `rungs must be at most 3 · digits = ${3 * input.digits}`;
}

export const VALIDATORS = {
  'number-and-precision-in-range': {
    title: 'a number from 2 to 9 at 2 to 8 digits, with at most 30 iterations, 400 halvings and three rungs a digit',
    check: (input) => requestError(input),
  },
};

/** The first field that differs, in words, or null; lists are compared place by place. */
const fieldError = (out, want, close = (x, y) => x === y) => {
  for (const [k, w] of Object.entries(want)) {
    const got = [out[k]].flat(), wanted = [w].flat();
    const i = wanted.findIndex((x, n) => !close(got[n], x));
    if (i >= 0 || got.length !== wanted.length) return `${k}${Array.isArray(w) ? `[${Math.max(i, 0)}]` : ''} is ${text(got[Math.max(i, 0)])}, not ${text(wanted[Math.max(i, 0)])}`;
  }
  return null;
};
const within = (tolerance) => (x, y) => (y === null ? x === null : typeof x === 'number' && Math.abs(x - y) <= tolerance);

export const PROPERTIES = {
  'root-found-in-exact-integers': {
    title: 'the reference is the largest integer whose square is at most a · 10^(2 · digits)',
    check: (input, out) => fieldError(out, { scale: worked(input).scale, reference: worked(input).reference, reference_holds: true }),
  },
  'iterates-computed-without-overflow': {
    title: 'the iterates of Newton, of the secant method and of bisection are those of the same rules in unbounded integers',
    check(input, out) {
      const { newton, secant, bisection } = worked(input);
      return fieldError(out, { newton, secant, bisection });
    },
  },
  'ladder-climbed-rung-by-rung': {
    title: 'the rungs, bits, sums, corrections and estimates of ln 10 are those of the ladder in unbounded integers, and the references are the logarithms of the platform',
    check(input, out) {
      const { ladder, scale } = worked(input);
      return fieldError(out, Object.fromEntries(Object.entries(ladder).map(([k, v]) => [`ladder_${k}`, v])))
        // the series is cut off after each term: a few units of the last place
        ?? fieldError(out, { ln10_reference: Math.LN10 * scale }, within(40)) ?? fieldError(out, { log10_reference: Math.log10(input.a) * scale }, within(4));
    },
  },
  'digits-and-rates-measured': {
    title: 'the correct digits of every value, their ratios and their rates are those measured again from the values told',
    check(input, out) {
      const cap = input.digits, root = out.reference, log = out.log10_reference;
      const d = {
        digits_newton: digitsOf(out.newton, root, cap), digits_secant: digitsOf(out.secant, root, cap), digits_bisection: digitsOf(out.bisection, root, cap),
        digits_bits: digitsOf(out.ladder_sums, log, cap), digits_corrected: digitsOf(out.ladder_corrected, log, cap),
      };
      const [before, last] = out.ladder_ln10.slice(-2).map((x) => Math.abs(x - out.ln10_reference));
      return fieldError(out, d, within(1e-6)) ?? fieldError(out, {
        newton_ratio: ratioOf(d.digits_newton, cap), secant_ratio: ratioOf(d.digits_secant, cap),
        bisection_rate: slopeFrom(d.digits_bisection, 20), bits_rate: slopeFrom(d.digits_bits, 4), corrected_rate: slopeFrom(d.digits_corrected, 4),
        ln10_error_ratio: before / last,
      }, within(2e-6));
    },
  },
  'steps-trace-repeats-the-iterates': {
    title: 'the steps set the iterates of Newton and of the secant method side by side, each with its correct digits',
    check(input, out) {
      const { newton, secant, reference } = worked(input);
      const rows = [digitsOf(newton, reference, input.digits), digitsOf(secant, reference, input.digits)];
      if (out.steps?.length !== newton.length) return `the trace has ${out.steps?.length ?? 'no'} rows for ${newton.length} iterates`;
      for (const [k, s] of out.steps.entries()) {
        const bad = fieldError(s, { k, newton: newton[k], secant: secant[k] }) ?? fieldError(s, { newton_digits: rows[0][k], secant_digits: rows[1][k] }, within(1e-6));
        if (bad) return `row ${k + 1}: ${bad}`;
      }
      return null;
    },
  },
};

export const expected = (input) => {
  const { reference, newton, bisection, ladder } = worked(input);
  return { reference, newton, bisection, bits: ladder.bits };
};

const EVENTS = { iterate: { k: 'integer', newton: 'integer', newton_digits: 'number', secant: 'integer', secant_digits: 'number' } };

export const ORACLES = {
  'roots-and-logarithms-reference': {
    title: 'the same rules over BigInt, a root by bisection over integers and the logarithms of the platform, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect ?? {}, expected(c.input));
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError({ ...out, bits: out.ladder_bits }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, reference: c.expect.reference + 1 } }),
  },
};

export const ADAPTERS = {
  'root-iterates': {
    title: 'one iteration per frame: where Newton and the secant method stand, and how many digits of each are correct',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'iterate', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, k: s.k, newton: s.newton, newton_digits: s.newton_digits, secant: s.secant, secant_digits: s.secant_digits };
      });
    },
  },
};
