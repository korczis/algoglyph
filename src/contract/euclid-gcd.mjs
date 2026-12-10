// The euclid-gcd entries of the contract registries (ADR 0032): the independent judge of
// algorithms/euclid-gcd/algorithm.rhai. Stein's binary gcd over BigInt is written apart from the
// Rhai's remainder recursion, and the trace is replayed row by row; neither calls the package's
// check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bound of the package's `a` and `b` (meta().params). */
export const MAX_OPERAND = 1_000_000_000_000;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isOperand = (v) => isInt(v) && v >= 1 && v <= MAX_OPERAND;

/** Stein's binary gcd: no division, no remainder, so it shares no step with Euclid's algorithm. */
export function steinGcd(a, b) {
  let x = BigInt(a);
  let y = BigInt(b);
  if (x === 0n) return y;
  if (y === 0n) return x;
  let shift = 0n;
  while (((x | y) & 1n) === 0n) { x >>= 1n; y >>= 1n; shift++; }
  while ((x & 1n) === 0n) x >>= 1n;
  do {
    while ((y & 1n) === 0n) y >>= 1n;
    if (x > y) [x, y] = [y, x];
    y -= x;
  } while (y !== 0n);
  return x << shift;
}

/** How many divisions Euclid's recursion takes, counted in BigInt apart from the package. */
export function divisionCount(a, b) {
  let x = BigInt(a);
  let y = BigInt(b);
  let n = 0;
  while (y !== 0n) { [x, y] = [y, x % y]; n++; }
  return n;
}

/** Decimal digits of n. */
const digits = (n) => String(n).length;

/** The declared types of the events the package emits in `steps` (the informative schema of its trace). */
export const EVENTS = { division: { a: 'integer', b: 'integer', q: 'integer', r: 'integer' } };

export const VALIDATORS = {
  'operands-in-range': {
    title: 'a and b are integers from 1 to 10^12',
    check(input) {
      if (!isOperand(input?.a)) return `a must be an integer from 1 to ${MAX_OPERAND}`;
      if (!isOperand(input?.b)) return `b must be an integer from 1 to ${MAX_OPERAND}`;
      return null;
    },
  },
};

export const PROPERTIES = {
  'gcd-matches-binary-gcd': {
    title: 'the answer is the gcd Stein\'s binary algorithm computes',
    check(input, out) {
      const want = steinGcd(input.a, input.b);
      return isInt(out.gcd) && BigInt(out.gcd) === want ? null : `gcd is ${out.gcd}, Stein's binary gcd says ${want}`;
    },
  },
  'gcd-divides-both': {
    title: 'the answer divides both numbers',
    check(input, out) {
      if (!isInt(out.gcd) || out.gcd < 1) return `gcd ${out.gcd} is not a positive integer`;
      const g = BigInt(out.gcd);
      return BigInt(input.a) % g === 0n && BigInt(input.b) % g === 0n ? null : `${out.gcd} does not divide both ${input.a} and ${input.b}`;
    },
  },
  'division-rows-replay': {
    title: 'every row is a = q*b + r with 0 <= r < b, and the rows chain (a, b) to (b, r) from the input',
    check(input, out) {
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      let a = BigInt(input.a);
      let b = BigInt(input.b);
      for (let i = 0; i < rows.length; i++) {
        const s = rows[i];
        const bad = eventError(EVENTS, 'division', s, `row ${i + 1}`);
        if (bad) return bad;
        if (BigInt(s.a) !== a || BigInt(s.b) !== b) return `row ${i + 1} starts from (${s.a}, ${s.b}), the replay has (${a}, ${b})`;
        if (b === 0n) return `row ${i + 1} divides by zero`;
        const q = a / b;
        const r = a % b;
        if (BigInt(s.q) !== q || BigInt(s.r) !== r) return `row ${i + 1}: ${a} = ${s.q}*${b} + ${s.r}, but the quotient is ${q} and the remainder ${r}`;
        a = b;
        b = r;
      }
      return b === 0n ? null : `the rows stop at (${a}, ${b}), the remainder is not zero`;
    },
  },
  'divisions-match-rows': {
    title: 'divisions is the number of rows, and the gcd is the last divisor',
    check(input, out) {
      const rows = Array.isArray(out.steps) ? out.steps : [];
      if (out.divisions !== rows.length) return `divisions = ${out.divisions} but there are ${rows.length} rows`;
      if (rows.length && out.gcd !== rows.at(-1).b) return `gcd ${out.gcd} is not the last divisor ${rows.at(-1).b}`;
      return null;
    },
  },
  'lame-bound': {
    title: 'at most five divisions per decimal digit of the smaller input, plus the one that swaps a < b',
    check(input, out) {
      const most = 5 * digits(Math.min(input.a, input.b)) + 1;
      return isInt(out.divisions) && out.divisions <= most ? null : `${out.divisions} divisions exceed the Lame bound ${most}`;
    },
  },
};

export const ORACLES = {
  'euclid-gcd-reference': {
    title: "Stein's binary gcd over BigInt, and a replay of every division row, both written apart from the package",
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the binary gcd and a BigInt division count, else why not. */
    caseError(c) {
      const { a, b } = c?.input ?? {};
      if (!isOperand(a) || !isOperand(b)) return 'the case has no operands in range';
      const g = steinGcd(a, b);
      if (BigInt(c.expect?.gcd ?? -1) !== g) return `expects gcd ${c.expect?.gcd}, Stein's binary gcd says ${g}`;
      const n = divisionCount(a, b);
      if (c.expect.divisions !== undefined && c.expect.divisions !== n) return `expects ${c.expect.divisions} divisions, a BigInt count says ${n}`;
      return null;
    },
    matchesCase(c, out) {
      if (out.gcd !== c.expect.gcd) return `gcd ${out.gcd}, expected ${c.expect.gcd}`;
      if (c.expect.divisions !== undefined && out.divisions !== c.expect.divisions) return `${out.divisions} divisions, expected ${c.expect.divisions}`;
      return null;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, gcd: c.expect.gcd + 1 } }; },
  },
};

export const ADAPTERS = {
  'division-rows': {
    title: 'one division per frame: a = q*b + r, from the rows the script itself emitted',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'division', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, a: s.a, b: s.b, q: s.q, r: s.r };
      });
    },
  },
};
