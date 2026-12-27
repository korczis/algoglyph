// The moog-ladder-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/moog-ladder-filter/algorithm.rhai. It holds nothing and solves no loop by hand: what enters and
// what leaves the four stages are five unknowns in five equations, built from the sample before and solved by
// elimination. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const NAMES = ['fed', 'first', 'second', 'third', 'value'];

/** The tangent of the cut-off's angle at sample n. */
export const pullAt = (input, n) => Math.tan((Math.PI * input.cutoffs[input.cutoffs.length === 1 ? 0 : n]) / input.sample_rate);

/** The unknowns of A v = b, by elimination with the largest pivot. */
export function eliminate(A, b) {
  const rows = A.map((r, i) => [...r, b[i]]), n = b.length;
  for (let i = 0; i < n; i++) {
    const p = rows.reduce((m, r, k) => (k > i && Math.abs(r[i]) > Math.abs(rows[m][i]) ? k : m), i);
    [rows[i], rows[p]] = [rows[p], rows[i]];
    for (let k = i + 1; k < n; k++) { const c = rows[k][i] / rows[i][i]; for (let j = i; j <= n; j++) rows[k][j] -= c * rows[i][j]; }
  }
  const v = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) v[i] = (rows[i][n] - rows[i].reduce((s, c, j) => (j > i && j < n ? s + c * v[j] : s), 0)) / rows[i][i];
  return v;
}

/** What enters and what leaves each stage at every sample, and the largest size met so far. */
export function ladder(input) {
  let was = [0, 0, 0, 0, 0], before = 0, size = 0;
  return input.samples.map((x, n) => {
    const g = pullAt(input, n), A = [[1, 0, 0, 0, input.resonance]], b = [x];
    for (let j = 1; j < 5; j++) {
      A.push(NAMES.map((_, k) => (k === j ? 1 + g : k === j - 1 ? -g : 0)));
      b.push(was[j] + before * (was[j - 1] - was[j]));
    }
    was = eliminate(A, b);
    before = g;
    size = Math.max(size, Math.abs(x), ...was.map(Math.abs));
    return { ...Object.fromEntries(NAMES.map((k, j) => [k, was[j]])), size };
  });
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', pull: 'number', fed: 'number', first: 'number', second: 'number', third: 'number', value: 'number' } };

export const VALIDATORS = {
  'sound-into-the-ladder': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'cutoffs-below-half-the-rate': {
    title: 'sample_rate is from 1 to 1e7, and cutoffs holds one number from 0.001 to 0.499 of it or one for each sample',
    check: (input) => (within(input?.sample_rate, 1, 1e7) && Array.isArray(input.cutoffs) && (input.cutoffs.length === 1 || input.cutoffs.length === input.samples?.length) && input.cutoffs.every((v) => within(v, 0.001 * input.sample_rate, 0.499 * input.sample_rate)) ? null : 'cutoffs must be one number, or one for each sample, from 0.001 to 0.499 of a sample_rate from 1 to 1e7'),
  },
  'resonance-up-to-four': {
    title: 'resonance is a number from 0 to 4',
    check: (input) => (within(input?.resonance, 0, 4) ? null : 'resonance must be a number from 0 to 4'),
  },
};

export const PROPERTIES = {
  'pull-is-the-tangent': {
    title: 'there is a step for every sample, and its pull is the tangent of pi times the cut-off over the rate',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n) return `step ${n} says it is sample ${S[n].n}`;
        const g = pullAt(input, n);
        if (!(Math.abs(S[n].pull / g - 1) <= 1e-9)) return `sample ${n}: a pull of ${S[n].pull}, the tangent is ${g}`;
      }
      return null;
    },
  },
  'loop-without-a-delay': {
    title: 'what enters the ladder and what leaves its last stage are those of the five equations solved together',
    check: (input, out) => compare(input, out, ['fed', 'value']),
  },
  'stages-one-after-another': {
    title: 'what leaves the first three stages is what the five equations solved together give',
    check: (input, out) => compare(input, out, ['first', 'second', 'third']),
  },
};

function compare(input, out, names) {
  const want = ladder(input);
  for (const [n, s] of (out.steps ?? []).slice(0, want.length).entries()) for (const k of names) {
    // in proportion to the output itself, and beside it the rounding of the loudest there was
    if (!(Math.abs(s?.[k] - want[n][k]) <= 1e-8 * Math.abs(want[n][k]) + 1e-15 * (n + 8) * want[n].size)) return `sample ${n}: ${k} is ${s?.[k]}, the equations give ${want[n][k]}`;
  }
  return null;
}

const flat = (steps) => steps.flatMap((s) => NAMES.map((k) => s[k]));

export const ORACLES = {
  'five-equations-at-once': {
    title: 'the loop and the four stages as five equations, solved by elimination, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (`${e.samples}` !== `${i.samples}` || !(Math.abs(e.resonance_of?.[0] / e.resonance_of?.[1] - i.resonance) <= 1e-12) || e.pull_nums?.length !== i.cutoffs.length || !i.cutoffs.every((_, n) => Math.abs(e.pull_nums[n] / e.pull_dens?.[n] / pullAt(i, n) - 1) <= 1e-12)) return 'expect states another ladder or other samples';
      const want = flat(ladder(i));
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the equations give ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect, got = flat(out.steps);
      return got.length === e.nums.length && got.every((v, n) => Math.abs(v - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(v))) ? null : `outputs ${got}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'ladder-stages': {
    title: 'one sample per frame: the pull, what entered the ladder and what left each of its four stages',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, pull: s.pull, fed: s.fed, first: s.first, second: s.second, third: s.third, value: s.value };
      });
    },
  },
};
