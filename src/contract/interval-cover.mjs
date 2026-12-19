// The interval-cover entries of the contract registries (ADR 0032): the independent judge of
// algorithms/interval-cover/algorithm.rhai. Coverage is decided by coordinate compression: every
// end within the window cuts it into elementary open segments, each arriving interval adds one to
// the segments it spans, and the window is covered when no segment is at zero. A closed interval
// that spans a segment holds its ends too, so that is coverage of every point of [lo, hi]. No
// covered prefix and no waiting list is kept for the answers; the trace alone is replayed with a
// waiting map of its own. Nothing here calls the package's check().
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package (meta().params). */
export const MAX_END = 1_000_000_000_000;
export const MAX_INTERVALS = 2000;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const pair = (iv) => `[${iv?.[0]}, ${iv?.[1]}]`;

/**
 * The answer after each arrival, by elementary segments: `answers[k]` says whether the first k + 1
 * intervals cover [lo, hi]. Requires lo < hi and a ≤ b for every interval.
 */
export function answersBySegments(lo, hi, intervals) {
  const cuts = [...new Set([lo, hi, ...intervals.flat().map((x) => Math.min(hi, Math.max(lo, x)))])].sort((x, y) => x - y);
  const at = new Map(cuts.map((x, i) => [x, i]));
  const count = new Array(cuts.length - 1).fill(0);
  let uncovered = count.length;
  return intervals.map(([a, b]) => {
    const from = at.get(Math.min(hi, Math.max(lo, a)));
    const to = at.get(Math.min(hi, Math.max(lo, b)));
    for (let s = from; s < to; s++) if (count[s]++ === 0) uncovered--;
    return uncovered === 0;
  });
}

/** How far a set of intervals covers from lo: sort by start, sweep once. */
export function reachBySweep(lo, intervals) {
  let reach = lo;
  for (const [a, b] of [...intervals].sort((x, y) => x[0] - y[0])) {
    if (a > reach) break;
    reach = Math.max(reach, b);
  }
  return reach;
}

/** Does the set cover [lo, hi], point by point over the half-integer grid: for small windows only. */
export function coversByPoints(lo, hi, intervals) {
  for (let p = 2 * lo; p <= 2 * hi; p++) if (!intervals.some(([a, b]) => 2 * a <= p && p <= 2 * b)) return false;
  return true;
}

const KINDS = ['behind', 'extends', 'waits'];
const ROW = { index: 'integer', a: 'integer', b: 'integer', reach_before: 'integer', reach: 'integer', waiting: 'integer', covered: [true, false] };
export const EVENTS = Object.fromEntries(KINDS.map((k) => [k, { action: [k], ...ROW }]));

export const VALIDATORS = {
  'window-in-range': {
    title: 'lo and hi are integers within ±10^12 and lo < hi: the window [lo, hi] is not empty',
    check(input) {
      for (const k of ['lo', 'hi']) if (!isInt(input?.[k]) || Math.abs(input[k]) > MAX_END) return `${k} must be an integer from -${MAX_END} to ${MAX_END}`;
      return input.lo < input.hi ? null : `the window [${input.lo}, ${input.hi}] is empty: lo must be less than hi`;
    },
  },
  'intervals-well-formed': {
    title: 'intervals is a list of at most 2000 pairs [a, b] of integers within ±10^12 with a ≤ b',
    check(input) {
      const ivs = input?.intervals;
      if (!Array.isArray(ivs)) return 'intervals must be a list';
      if (ivs.length > MAX_INTERVALS) return `intervals holds ${ivs.length} pairs, more than ${MAX_INTERVALS}`;
      for (const [i, iv] of ivs.entries()) {
        if (!Array.isArray(iv) || iv.length !== 2 || !iv.every((x) => isInt(x) && Math.abs(x) <= MAX_END)) return `interval ${i + 1} is ${JSON.stringify(iv)}, not two integers within ±10^12`;
        if (iv[0] > iv[1]) return `interval ${i + 1} ${pair(iv)} ends before it starts`;
      }
      return null;
    },
  },
};

/** Replay the trace with a waiting map of its own: null when every row holds, else why not. */
function replayError(input, out) {
  const rows = out.steps;
  const n = input.intervals.length;
  if (!Array.isArray(rows) || rows.length !== n) return `the trace has ${Array.isArray(rows) ? rows.length : 'no'} rows for ${n} intervals`;
  const waiting = new Map();
  let reach = input.lo;
  for (const [k, s] of rows.entries()) {
    const bad = eventError(EVENTS, String(s?.action), s, `row ${k + 1}`);
    if (bad) return bad;
    const [a, b] = input.intervals[k];
    if (s.index !== k || s.a !== a || s.b !== b) return `row ${k + 1} is interval ${s.index} ${pair([s.a, s.b])}, the input's is ${k} ${pair([a, b])}`;
    if (s.reach_before !== reach) return `row ${k + 1} starts from reach ${s.reach_before}, the row before ended at ${reach}`;
    const action = b <= reach ? 'behind' : a <= reach ? 'extends' : 'waits';
    if (s.action !== action) return `row ${k + 1} says ${s.action}, interval ${pair([a, b])} against reach ${reach} ${action}`;
    if (action === 'extends') reach = b;
    if (action === 'waits') waiting.set(a, Math.max(waiting.get(a) ?? b, b));
    const absorbed = [];
    for (;;) {
      const next = [...waiting.keys()].filter((x) => x <= reach).sort((x, y) => x - y)[0];
      if (next === undefined) break;
      absorbed.push([next, waiting.get(next)]);
      reach = Math.max(reach, waiting.get(next));
      waiting.delete(next);
    }
    if (JSON.stringify(s.absorbed) !== JSON.stringify(absorbed)) return `row ${k + 1} absorbed ${JSON.stringify(s.absorbed)}, the replay ${JSON.stringify(absorbed)}`;
    if (s.reach !== reach) return `row ${k + 1} ends at reach ${s.reach}, the replay at ${reach}`;
    if (s.waiting !== waiting.size) return `row ${k + 1} leaves ${s.waiting} waiting, the replay ${waiting.size}`;
    if (s.covered !== reach >= input.hi) return `row ${k + 1} says covered ${s.covered} at reach ${reach}`;
  }
  return null;
}

export const PROPERTIES = {
  'answers-by-segments': {
    title: 'the answer after each interval is whether the elementary segments of the window are all spanned by the intervals so far',
    check(input, out) {
      const want = answersBySegments(input.lo, input.hi, input.intervals);
      if (!Array.isArray(out.answers) || out.answers.length !== want.length) return `${Array.isArray(out.answers) ? out.answers.length : 'no'} answers for ${want.length} intervals`;
      const k = want.findIndex((w, i) => out.answers[i] !== w);
      if (k >= 0) return `after interval ${k + 1} the answer is ${out.answers[k]}, the segments say ${want[k]}`;
      const last = want.length > 0 && want[want.length - 1];
      return out.covered === last ? null : `covered is ${out.covered}, the segments say ${last}`;
    },
  },
  'first-covered': {
    title: 'first_covered is the index of the first true answer, -1 when there is none, and every later answer is true',
    check(input, out) {
      const want = answersBySegments(input.lo, input.hi, input.intervals).indexOf(true);
      return out.first_covered === want ? null : `first_covered is ${out.first_covered}, the segments first cover at ${want}`;
    },
  },
  'reach-by-sorted-sweep': {
    title: 'reach is how far the intervals cover from lo, found by sorting them all by start and sweeping once',
    check(input, out) {
      const want = reachBySweep(input.lo, input.intervals);
      return out.reach === want ? null : `reach is ${out.reach}, the sorted sweep reaches ${want}`;
    },
  },
  'absorbed-once': {
    title: 'each waiting start is absorbed at most once, only after it waited, and only once the reach is at it',
    check(input, out) {
      const waited = new Set();
      const taken = new Set();
      for (const [k, s] of (out.steps ?? []).entries()) {
        if (s?.action === 'waits') waited.add(s.a);
        let reach = s?.reach_before;
        if (s?.action === 'extends') reach = s.b;
        for (const iv of s?.absorbed ?? []) {
          if (!Array.isArray(iv) || iv.length !== 2) return `row ${k + 1} absorbed ${JSON.stringify(iv)}, not a pair`;
          if (!waited.has(iv[0])) return `row ${k + 1} absorbed ${pair(iv)}, which never waited`;
          if (taken.has(iv[0])) return `row ${k + 1} absorbed the start ${iv[0]} a second time`;
          if (iv[0] > reach) return `row ${k + 1} absorbed ${pair(iv)} with the reach at ${reach}`;
          taken.add(iv[0]);
          reach = Math.max(reach, iv[1]);
        }
      }
      return null;
    },
  },
  'cover-steps-replay': {
    title: 'the rows replay: each interval behind, extending or waiting against the reach before it, then the absorbed waiting intervals in order of start',
    check: replayError,
  },
};

const refusal = (i) => VALIDATORS['window-in-range'].check(i) ?? VALIDATORS['intervals-well-formed'].check(i);

export const ORACLES = {
  'interval-cover-reference': {
    title: 'elementary segments counted per arrival, a sorted sweep for the reach and a replay of the trace, all written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the segment count and the sorted sweep, else why not. */
    caseError(c) {
      const i = c?.input ?? {};
      const refused = refusal(i);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = answersBySegments(i.lo, i.hi, i.intervals);
      if (JSON.stringify(c.expect?.answers) !== JSON.stringify(want)) return `expects answers ${JSON.stringify(c.expect?.answers)}, the segments give ${JSON.stringify(want)}`;
      if (c.expect.first_covered !== want.indexOf(true)) return `expects first_covered ${c.expect.first_covered}, the segments give ${want.indexOf(true)}`;
      if (c.expect.covered !== (want.length > 0 && want[want.length - 1])) return `expects covered ${c.expect.covered}`;
      const reach = reachBySweep(i.lo, i.intervals);
      return c.expect.reach === reach ? null : `expects reach ${c.expect.reach}, the sorted sweep reaches ${reach}`;
    },
    matchesCase(c, out) {
      if (JSON.stringify(out.answers) !== JSON.stringify(c.expect.answers)) return `answers ${JSON.stringify(out.answers)}, expected ${JSON.stringify(c.expect.answers)}`;
      if (out.reach !== c.expect.reach) return `reach ${out.reach}, expected ${c.expect.reach}`;
      if (out.first_covered !== c.expect.first_covered) return `first_covered ${out.first_covered}, expected ${c.expect.first_covered}`;
      return out.covered === c.expect.covered ? null : `covered ${out.covered}, expected ${c.expect.covered}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, reach: c.expect.reach + 1 } }; },
  },
};

export const ADAPTERS = {
  'cover-rows': {
    title: 'one interval per frame: what it did against the covered prefix, the waiting intervals the prefix absorbed, and the answer',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, String(s?.action), s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return {
          step: i + 1, interval: pair([s.a, s.b]), action: s.action, reach: `${s.reach_before} → ${s.reach}`,
          absorbed: (s.absorbed ?? []).map(pair).join(' ') || '—', waiting: s.waiting, covered: s.covered,
        };
      });
    },
  },
};
