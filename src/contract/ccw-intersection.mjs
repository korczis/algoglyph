// The ccw-intersection entries of the contract registries (ADR 0032): the independent judge of
// algorithms/ccw-intersection/algorithm.rhai. The script reads four orientation signs per pair and
// its own check() solves for the meeting point; the oracle does neither. It uses the separating
// axis theorem: two convex sets are apart exactly when their shadows on some line are, and for two
// segments three lines are enough, the normal of each and the direction of the first. The shadows
// are taken in BigInt, so nothing is rounded. Discovered by modules.generated.mjs.
import { judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()` and its refusals). */
export const MAX_SEGMENTS = 300;
export const MAX_COORDINATE = 100_000_000;

const isCoordinate = (v) => Number.isInteger(v) && Math.abs(v) <= MAX_COORDINATE;
const isSegment = (s) => Array.isArray(s) && s.length === 4 && s.every(isCoordinate) && (s[0] !== s[2] || s[1] !== s[3]);

export const VALIDATORS = {
  'segments-on-the-grid': {
    title: `segments is a list of 2 to ${MAX_SEGMENTS} segments [x1, y1, x2, y2] of integers at most ${MAX_COORDINATE} in size, each with two distinct endpoints`,
    check(input) {
      const segs = input?.segments;
      if (!Array.isArray(segs) || segs.length < 2 || segs.length > MAX_SEGMENTS) return `segments must be a list of 2 to ${MAX_SEGMENTS} segments`;
      const bad = segs.findIndex((s) => !isSegment(s));
      return bad < 0 ? null : `segment ${bad + 1} must be [x1, y1, x2, y2] of integers at most ${MAX_COORDINATE} in size with two distinct endpoints`;
    },
  },
};

/** A line on which the shadows of two segments are apart, as its direction, or null when they meet. */
export function separatingAxis(s, t) {
  const [a, b, c, d, e, f, g, h] = [...s, ...t].map(BigInt);
  for (const [x, y] of [[b - d, c - a], [f - h, g - e], [c - a, d - b]]) {
    const [p, q, u, v] = [x * a + y * b, x * c + y * d, x * e + y * f, x * g + y * h];
    const [slo, shi, tlo, thi] = [p < q ? p : q, p < q ? q : p, u < v ? u : v, u < v ? v : u];
    if (shi < tlo || thi < slo) return [x, y];
  }
  return null;
}

/** The pairs [i, j], i < j, of segments no line separates, in increasing order. */
export const meetingPairs = (segments) => segments.flatMap((s, i) => segments.slice(i + 1)
  .flatMap((t, k) => (separatingAxis(s, t) ? [] : [[i, i + 1 + k]])));

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isPair = (n) => (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) && p[0] >= 0 && p[0] < p[1] && p[1] < n;

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'pairs-by-separation': {
    title: 'pairs lists exactly the pairs of segments that no line separates, each once with i < j, in increasing order',
    check(input, out) {
      if (!Array.isArray(out.pairs)) return 'the output has no pairs';
      const odd = out.pairs.find((p) => !isPair(input.segments.length)(p));
      if (odd) return `${JSON.stringify(odd)} is not a pair [i, j] of segments with i < j`;
      const want = meetingPairs(input.segments), has = (list, p) => list.some((q) => same(p, q));
      const invented = out.pairs.find((p) => !has(want, p));
      if (invented) return `[${invented}] is listed, but the line of direction (${separatingAxis(...invented.map((i) => input.segments[i]))}) separates the two segments`;
      const missing = want.find((p) => !has(out.pairs, p));
      if (missing) return `[${missing}] is missing: no line separates the two segments`;
      return same(out.pairs, want) ? null : 'the pairs are not listed once each in increasing order';
    },
  },
  'count-is-the-pairs-listed': {
    title: 'count is the number of pairs listed',
    check: (input, out) => (out.count === out.pairs?.length ? null : `count is ${out.count}, the list holds ${out.pairs?.length} pairs`),
  },
  'tests-are-the-closed-form': {
    title: 'every pair is tested once with four orientation tests: n(n − 1)/2 pairs and 2n(n − 1) tests',
    check(input, out) {
      const n = input.segments.length, want = { pairs_tested: (n * (n - 1)) / 2, orientation_tests: 2 * n * (n - 1) };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} is ${out[bad]}, for ${n} segments it is ${want[bad]}` : null;
    },
  },
};

/** The opposite answer about the first pair of segments: listed when it is not, left out when it is. */
function opposite(c) {
  const pairs = c.expect.pairs.filter((p) => !same(p, [0, 1]));
  return { ...c, expect: { ...c.expect, pairs: pairs.length < c.expect.pairs.length ? pairs : [[0, 1], ...pairs] } };
}

export const ORACLES = {
  'segments-by-separation': {
    title: 'the separating axis theorem in exact integers: a pair meets exactly when none of three lines keeps the two shadows apart',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what separation gives. */
    caseError(c) {
      if (VALIDATORS['segments-on-the-grid'].check(c?.input)) return 'the case input breaks a precondition';
      const want = meetingPairs(c.input.segments);
      return same(c.expect?.pairs, want) ? null : `expects pairs ${JSON.stringify(c.expect?.pairs)}, separation gives ${JSON.stringify(want)}`;
    },
    matchesCase: (c, out) => (same(out.pairs, c.expect.pairs) ? null : `pairs is ${JSON.stringify(out.pairs)}, expected ${JSON.stringify(c.expect.pairs)}`),
    contradict: opposite,
  },
};

/** Trace adapter: one frame per pair the script listed, in its order; a pair that does not meet has no frame. */
export const ADAPTERS = {
  'meeting-pairs': {
    title: 'one meeting pair per frame, in the order the script listed them',
    events: { meeting: { i: 'integer', j: 'integer' } },
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((p, k) => {
        if (!isPair(Infinity)(p)) throw new Error(`trace step ${k + 1} is not a pair [i, j] with i < j`);
        return { step: k + 1, i: p[0], j: p[1] };
      });
    },
  },
};
