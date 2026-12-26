// The linear-congruential entries of the contract registries (ADR 0032): the independent judge of
// algorithms/linear-congruential/algorithm.rhai. The numbers are stepped over BigInt, the period is
// the first return of the start where the package runs Brent's search, both spectral vectors come
// from plain searches where it reduces a lattice, and the statistics from exact sums. It never calls
// the package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';
import { statisticsError } from './_stream-statistics.mjs';

/** The declared bounds of the package's parameters (meta().params). */
export const LIMITS = { a: [1, 2 ** 31 - 1], c: [0, 2 ** 31 - 1], m: [2, 2 ** 31], seed: [0, 2 ** 31 - 1], count: [2, 65536] };
/** A longer cycle than this is reported as not found; Brent's search inside 2^20 steps finds every one up to it. */
export const LONGEST_PERIOD = 2 ** 19;
/** The triples' vector is searched for up to this length. */
export const LONGEST_NORMAL = 40;
/** How many numbers the trace tells about, at most. */
export const TRACED = 24;

const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
const mod = (x, t) => ((x % t) + t) % t;

/** The seed reduced, and odd for a multiplicative generator. */
export function startOf({ c, m, seed }) {
  const x = seed % m;
  if (c !== 0 || x % 2 === 1) return x;
  return x + 1 < m ? x + 1 : 1;
}
export function valuesOf(input) {
  const a = BigInt(input.a), c = BigInt(input.c), m = BigInt(input.m);
  const out = [];
  for (let x = BigInt(startOf(input)); out.length < input.count;) { x = (a * x + c) % m; out.push(Number(x)); }
  return out;
}
/** The first return of the start, null past LONGEST_PERIOD. In doubles where a·x + c stays exact. */
export function periodOf(input) {
  const start = startOf(input);
  if (input.a * input.m + input.c <= Number.MAX_SAFE_INTEGER) {
    for (let k = 1, x = start; k <= LONGEST_PERIOD; k++) { x = (input.a * x + input.c) % input.m; if (x === start) return k; }
    return null;
  }
  const a = BigInt(input.a), c = BigInt(input.c), m = BigInt(input.m), s = BigInt(start);
  for (let k = 1, x = s; k <= LONGEST_PERIOD; k++) { x = (a * x + c) % m; if (x === s) return k; }
  return null;
}
/** The modulus of the spectral test: a quarter of a power of two for a multiplicative generator (Knuth). */
export const testModulus = ({ c, m }) => (c === 0 && m >= 8 && Number.isInteger(Math.log2(m)) ? m / 4 : m);

/** The squared length of the shortest nonzero (u1, u2) with u1 + a·u2 ≡ 0 (mod t): every u2, the u1 nearest 0. */
export function pairLength(a, t) {
  let best = t * t;
  for (let u2 = 1; u2 * u2 < best; u2++) {
    const r = mod(-(a % t) * u2, t), u1 = Math.min(r, t - r);
    best = Math.min(best, u1 * u1 + u2 * u2);
  }
  return best;
}
/** The same for u1 + a·u2 + a²·u3 ≡ 0, null when none is as short as LONGEST_NORMAL. */
export function tripleLength(a, t) {
  const b = a % t, b2 = Number((BigInt(b) * BigInt(b)) % BigInt(t));
  let best = Infinity;
  for (let u3 = 0; u3 <= LONGEST_NORMAL; u3++) {
    for (let u2 = -LONGEST_NORMAL; u2 <= LONGEST_NORMAL; u2++) {
      const r = mod(-(b * u2 + b2 * u3), t);
      const u1 = u2 === 0 && u3 === 0 ? t : Math.min(r, t - r);
      best = Math.min(best, u1 * u1 + u2 * u2 + u3 * u3);
    }
  }
  return best <= LONGEST_NORMAL ** 2 ? best : null;
}
/** null when `u` is a dual vector of squared length `len2`, else what is wrong. */
function vectorError(name, u, len2, a, t, size) {
  if (!Array.isArray(u) || u.length !== size || !u.every(Number.isInteger)) return `${name} must be ${size} integers`;
  const big = u.map(BigInt), T = BigInt(t);
  if (big.reduce((s, v) => s + v * v, 0n) !== BigInt(len2)) return `${name} [${u.join(', ')}] does not have the squared length ${len2}`;
  const s = big.reduce((sum, v, i) => sum + v * BigInt(a) ** BigInt(i), 0n);
  return s % T === 0n ? null : `${name} [${u.join(', ')}] does not satisfy the congruence modulo ${t}`;
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { draw: { before: 'integer', taken_off: 'integer', value: 'integer' } };

export const VALIDATORS = {
  'congruential-request-in-range': {
    title: 'the modulus is 2 to 2^31, the multiplier below it and prime to it, the increment below it, the seed at least 0 and the count 2 to 65536',
    check(input) {
      for (const [k, [min, max]] of Object.entries(LIMITS)) if (!Number.isInteger(input?.[k]) || input[k] < min || input[k] > max) return `${k} must be an integer from ${min} to ${max}`;
      for (const k of ['a', 'c']) if (input[k] >= input.m) return `${k} must be below m`;
      return gcd(input.a, input.m) === 1 ? null : 'a must be prime to m';
    },
  },
};

export const PROPERTIES = {
  'numbers-follow-the-recurrence': {
    title: 'the start is the seed reduced, and every number is (a·x + c) mod m of the one before',
    check(input, out) {
      if (out.start !== startOf(input)) return `start is ${out.start}, the seed gives ${startOf(input)}`;
      const want = valuesOf(input);
      if (!Array.isArray(out.values) || out.values.length !== want.length) return `values holds ${out.values?.length ?? 'no'} numbers, not ${want.length}`;
      const i = want.findIndex((v, k) => out.values[k] !== v);
      return i < 0 ? null : `number ${i + 1} is ${out.values[i]}, the recurrence gives ${want[i]}`;
    },
  },
  'period-is-the-first-return': {
    title: 'the period is the number of draws until the start comes back, or none within 2^19',
    check(input, out) {
      const want = periodOf(input);
      return out.period === want ? null : `period is ${out.period}, the start comes back after ${want ?? `more than ${LONGEST_PERIOD}`}`;
    },
  },
  'pair-vector-is-shortest': {
    title: 'the pair vector satisfies its congruence and none is shorter',
    check(input, out) {
      const t = testModulus(input);
      if (out.test_modulus !== t) return `test_modulus is ${out.test_modulus}, not ${t}`;
      const want = pairLength(input.a, t);
      return out.nu2_squared === want ? vectorError('pair_vector', out.pair_vector, want, input.a, t, 2) : `nu2_squared is ${out.nu2_squared}, the search finds ${want}`;
    },
  },
  'triple-vector-is-shortest': {
    title: 'the triple vector satisfies its congruence and none is shorter, or none is as short as 40',
    check(input, out) {
      const t = testModulus(input), want = tripleLength(input.a, t);
      if (out.nu3_squared !== want) return `nu3_squared is ${out.nu3_squared}, the search finds ${want}`;
      if (want === null) return out.normal === null ? null : 'normal is given, but no vector is short enough';
      return vectorError('normal', out.normal, want, input.a, t, 3);
    },
  },
  'congruential-statistics': {
    title: 'χ² and the serial correlation are those of the numbers, from exact sums; numbers that do not vary have no correlation',
    check: (input, out) => statisticsError(out, input.m),
  },
  'draw-trace-replays': {
    title: 'the first rows show the number before, how many times the modulus was taken off, and the number left',
    check(input, out) {
      const want = valuesOf({ ...input, count: Math.min(input.count, TRACED) });
      if (!Array.isArray(out.steps) || out.steps.length !== want.length) return `the trace has ${out.steps?.length ?? 'no'} rows, not ${want.length}`;
      let before = startOf(input);
      for (const [i, s] of out.steps.entries()) {
        const row = { before, taken_off: Number((BigInt(input.a) * BigInt(before) + BigInt(input.c)) / BigInt(input.m)), value: want[i] };
        for (const [k, v] of Object.entries(row)) if (s?.[k] !== v) return `draw ${i + 1} has ${k} ${s?.[k]}, the recurrence gives ${v}`;
        before = want[i];
      }
      return null;
    },
  },
};

const KEYS = ['start', 'values', 'period', 'nu2_squared', 'nu3_squared'];
/** What a reference case states, found by the oracle. */
export const expected = (input) => ({
  start: startOf(input), values: valuesOf(input), period: periodOf(input),
  nu2_squared: pairLength(input.a, testModulus(input)), nu3_squared: tripleLength(input.a, testModulus(input)),
});
function differs(got, want) {
  for (const k of KEYS) if (JSON.stringify(got?.[k]) !== JSON.stringify(want[k])) return `${k} is ${JSON.stringify(got?.[k])}, expected ${JSON.stringify(want[k])}`;
  return null;
}

export const ORACLES = {
  'congruential-reference': {
    title: 'the recurrence over BigInt, the first return of the start, plain searches for both spectral vectors and exact sums, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle's own answer, else why not. */
    caseError(c) {
      const refused = VALIDATORS['congruential-request-in-range'].check(c?.input);
      return refused ? `the case is no valid request: ${refused}` : differs(c.expect, expected(c.input));
    },
    matchesCase: (c, out) => differs(out, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + 1)) } }),
  },
};

export const ADAPTERS = {
  'congruential-draws': {
    title: 'one draw per frame: the number before, how many times the modulus was taken off, and the number left',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'draw', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { draw: i + 1, before: s.before, taken_off: s.taken_off, value: s.value };
      });
    },
  },
};
