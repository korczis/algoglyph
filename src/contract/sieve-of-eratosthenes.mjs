// The sieve-of-eratosthenes entries of the contract registries (ADR 0032): the independent judge
// of algorithms/sieve-of-eratosthenes/algorithm.rhai. The primes are held to trial division (each
// number tried against the primes below its square root, no sieve), the prime-counting table to a
// running count of those primes, and the crossings to the closed form Σ (⌊n/p⌋ − p + 1) over the
// primes p with p² ≤ n, the multiples p², p² + p, … ≤ n of each prime, which every crossing row is
// replayed against. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

export const MIN_N = 2;
export const MAX_N = 200_000;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `by_prime`: one per prime whose square is at most n. */
export const EVENTS = { crossing: { prime: 'integer', crossed: 'integer' } };

/** The primes up to `n` by trial division: each x is tried against the primes found below √x. */
export function trialPrimes(n) {
  const out = [];
  for (let x = 2; x <= n; x++) {
    let prime = true;
    for (const p of out) {
      if (p * p > x) break;
      if (x % p === 0) { prime = false; break; }
    }
    if (prime) out.push(x);
  }
  return out;
}

/** The crossings a sieve from p² makes for each prime p with p² ≤ n: ⌊n/p⌋ − p + 1 each. */
export function crossingRows(n, primes = trialPrimes(n)) {
  return primes.filter((p) => p * p <= n).map((p) => ({ prime: p, crossed: Math.floor(n / p) - p + 1 }));
}

/** Everything the sieve must report for `n`, predicted without a sieve. */
export function predict(n) {
  const primes = trialPrimes(n);
  const rows = crossingRows(n, primes);
  return { count: primes.length, crossings: rows.reduce((s, r) => s + r.crossed, 0), primes, rows };
}

export const VALIDATORS = {
  'sieve-n-in-range': {
    title: 'n is an integer from 2 to 200000',
    check(input) {
      const n = input?.n;
      return isInt(n) && n >= MIN_N && n <= MAX_N ? null : `n must be an integer from ${MIN_N} to ${MAX_N}`;
    },
  },
};

/** One prediction per judged output: the properties share it instead of dividing again. */
const memo = new Map();
const predicted = (n) => {
  if (!memo.has(n)) { if (memo.size > 16) memo.clear(); memo.set(n, predict(n)); }
  return memo.get(n);
};

export const PROPERTIES = {
  'sieve-primes-by-trial-division': {
    title: 'the primes are exactly the numbers from 2 to n that trial division finds prime, in ascending order',
    check(input, out) {
      const want = predicted(input.n).primes;
      const got = out.primes;
      if (!Array.isArray(got)) return 'the output has no primes';
      const at = want.findIndex((p, i) => p !== got[i]);
      if (at >= 0) return `primes[${at}] = ${got[at]}, trial division gives ${want[at]}`;
      return got.length === want.length ? null : `${got.length} primes listed, trial division finds ${want.length}`;
    },
  },
  'sieve-count-is-pi': {
    title: 'the count is π(n), the number of primes up to n by trial division',
    check(input, out) {
      const want = predicted(input.n).count;
      return out.count === want ? null : `count = ${out.count}, π(${input.n}) = ${want}`;
    },
  },
  'sieve-pi-table': {
    title: 'the table holds π(x) for every x from 0 to n, a running count of the primes by trial division',
    check(input, out) {
      const n = input.n;
      const pi = out.pi;
      if (!Array.isArray(pi) || pi.length !== n + 1) return `pi has ${pi?.length} entries, x from 0 to ${n} needs ${n + 1}`;
      const primes = new Set(predicted(n).primes);
      let count = 0;
      for (let x = 0; x <= n; x++) {
        if (primes.has(x)) count++;
        if (pi[x] !== count) return `pi[${x}] = ${pi[x]}, π(${x}) = ${count}`;
      }
      return null;
    },
  },
  'sieve-crossings-closed-form': {
    title: 'the crossings are Σ (⌊n/p⌋ − p + 1) over the primes p with p² ≤ n: each prime crosses its multiples from p² on',
    check(input, out) {
      const want = predicted(input.n).crossings;
      return out.crossings === want ? null : `${out.crossings} crossings, the closed form gives ${want}`;
    },
  },
  'sieve-crossing-rows': {
    title: 'one typed row per prime p with p² ≤ n, in ascending order, crossing ⌊n/p⌋ − p + 1 multiples, and the rows sum to the crossings',
    check(input, out) {
      const rows = out.by_prime;
      if (!Array.isArray(rows)) return 'the output has no crossing rows';
      const want = predicted(input.n).rows;
      if (rows.length !== want.length) return `${rows.length} rows, ${want.length} primes have a square up to ${input.n}`;
      let sum = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const bad = eventError(EVENTS, 'crossing', r, `row ${i + 1}`);
        if (bad) return bad;
        if (r.prime !== want[i].prime) return `row ${i + 1}: prime ${r.prime}, expected ${want[i].prime}`;
        if (r.crossed !== want[i].crossed) return `row ${i + 1}: ${r.prime} crosses ${r.crossed}, its multiples from ${r.prime}² to ${input.n} are ${want[i].crossed}`;
        sum += r.crossed;
      }
      return sum === out.crossings ? null : `rows sum to ${sum} crossings, the total says ${out.crossings}`;
    },
  },
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const ORACLES = {
  'sieve-reference': {
    title: 'trial division, a running prime count and the closed form of the crossings from p², written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      if (VALIDATORS['sieve-n-in-range'].check(c?.input)) return 'the case has no valid n';
      const p = predict(c.input.n);
      if (c.expect?.count !== p.count) return `expects ${c.expect?.count} primes, trial division finds ${p.count}`;
      if (c.expect.crossings !== undefined && c.expect.crossings !== p.crossings) return `expects ${c.expect.crossings} crossings, the closed form gives ${p.crossings}`;
      if (c.expect.primes !== undefined && !same(c.expect.primes, p.primes)) return `expects primes ${JSON.stringify(c.expect.primes)}, trial division gives ${JSON.stringify(p.primes)}`;
      return null;
    },
    matchesCase(c, out) {
      if (out.count !== c.expect.count) return `count ${out.count}, expected ${c.expect.count}`;
      if (c.expect.crossings !== undefined && out.crossings !== c.expect.crossings) return `${out.crossings} crossings, expected ${c.expect.crossings}`;
      if (c.expect.primes !== undefined && !same(out.primes, c.expect.primes)) return `primes ${JSON.stringify(out.primes)}, expected ${JSON.stringify(c.expect.primes)}`;
      return null;
    },
    // a planted contradiction: one prime too many
    contradict(c) { return { ...c, expect: { ...c.expect, count: c.expect.count + 1 } }; },
  },
};

export const ADAPTERS = {
  'sieve-crossings': {
    title: 'one prime per frame: the prime whose multiples from its square are crossed out, and how many it crossed',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'crossing', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, prime: s.prime, crossed: s.crossed };
      });
    },
  },
};
