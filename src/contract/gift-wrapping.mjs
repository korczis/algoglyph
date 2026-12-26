// The gift-wrapping entries of the contract registries (ADR 0032): the independent judge of
// algorithms/gift-wrapping/algorithm.rhai, by the monotone chain of _hulls.mjs, which graham-scan
// shares. It never calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { HULL, HULL_CASES, hullOf, pointsError, rowsError } from './_hulls.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { edge: { corner: 'integer', x: 'integer', y: 'integer', next: 'integer' } };

export const VALIDATORS = {
  'distinct-points-on-the-grid': {
    title: '3 to 1,000 different points [x, y] with integers of at most 100,000,000 in size',
    check: pointsError,
  },
};

export const PROPERTIES = {
  ...HULL,
  'march-cost-counted': {
    title: 'each corner costs one orientation test for every point but itself and its first candidate',
    check(input, out) {
      const want = hullOf(input.points).length * (input.points.length - 2);
      return out.orientation_tests === want ? null : `orientation_tests is ${out.orientation_tests}, not ${want}`;
    },
  },
  'march-trace-replays': {
    title: 'the rows are the edges of the hull in order, each from a corner to the next, the last back to the start',
    check(input, out) {
      const ring = hullOf(input.points);
      return rowsError(out, ring.map((i, k) => ({ corner: i, x: input.points[i][0], y: input.points[i][1], next: ring[(k + 1) % ring.length] })));
    },
  },
};

export const ORACLES = {
  'gift-wrapping-reference': {
    title: "the hull by Andrew's monotone chain over BigInt, with no march, written apart from the package",
    judge: judgeWith(PROPERTIES),
    ...HULL_CASES,
  },
};

export const ADAPTERS = {
  'hull-edges': {
    title: 'one edge of the hull per frame: the corner, where it lies, and the corner the march goes on to',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'edge', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { edge: i + 1, corner: s.corner, x: s.x, y: s.y, next: s.next };
      });
    },
  },
};
