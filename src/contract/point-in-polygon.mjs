// The point-in-polygon entries of the contract registries (ADR 0032): the independent judge of
// algorithms/point-in-polygon/algorithm.rhai. Where an edge meets the ray is compared as a fraction
// over BigInt, with no orientation test, and off the boundary the answer must also be the parity of
// the winding number, counted by quadrants with no ray at all. It never calls the package's
// check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's parameters (meta().params). */
export const MAX_VERTICES = 400;
export const MAX_POINTS = 1000;
export const MAX_COORDINATE = 100_000_000;

const edgesOf = (poly) => poly.map((b, i) => [poly.at(i - 1), b]);

/** The edges at the point's height, and those of them that meet the ray right of it. */
export function ray(poly, [px, py]) {
  let spanning = 0, crossings = 0;
  for (const [a, b] of edgesOf(poly)) {
    const [low, high] = a[1] <= b[1] ? [a, b] : [b, a];
    if (low[1] > py || high[1] <= py) continue;
    spanning++;
    // the edge is at x = low.x + (py - low.y)(high.x - low.x) / (high.y - low.y)
    const rise = BigInt(high[1] - low[1]);
    if (BigInt(low[0]) * rise + BigInt(py - low[1]) * BigInt(high[0] - low[0]) > BigInt(px) * rise) crossings++;
  }
  return { spanning, crossings };
}

const cross = (a, b, p) => BigInt(b[0] - a[0]) * BigInt(p[1] - a[1]) - BigInt(b[1] - a[1]) * BigInt(p[0] - a[0]);
const between = (u, v, x) => Math.min(u, v) <= x && x <= Math.max(u, v);
export const onBoundary = (poly, p) => edgesOf(poly).some(([a, b]) => between(a[0], b[0], p[0]) && between(a[1], b[1], p[1]) && cross(a, b, p) === 0n);

/** How often the polygon goes round a point off its boundary, by the quadrants its vertices lie in. */
export function winding(poly, p) {
  const quadrant = ([x, y]) => {
    const dx = x - p[0], dy = y - p[1];
    if (dx > 0 && dy >= 0) return 0;
    if (dx <= 0 && dy > 0) return 1;
    return dx < 0 ? 2 : 3;
  };
  let quarters = 0;
  for (const [a, b] of edgesOf(poly)) {
    const turn = (quadrant(b) - quadrant(a) + 4) % 4;
    // opposite quadrants: the side the point lies on says which way round
    quarters += turn === 3 ? -1 : turn === 2 ? (cross(a, b, p) > 0n ? 2 : -2) : turn;
  }
  return quarters / 4;
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { cast: { x: 'integer', y: 'integer', spanning: 'integer', crossings: 'integer', outcome: ['inside', 'outside'] } };

const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_COORDINATE);

export const VALIDATORS = {
  'polygon-and-points-on-the-grid': {
    title: '3 to 400 vertices and 1 to 1,000 points, each [x, y] with integers of at most 100,000,000 in size',
    check(input) {
      for (const [k, min, max] of [['polygon', 3, MAX_VERTICES], ['points', 1, MAX_POINTS]]) {
        const v = input?.[k];
        if (!Array.isArray(v) || v.length < min || v.length > max || !v.every(isPoint)) return `${k} must be ${min} to ${max} points [x, y] with integers within ±${MAX_COORDINATE}`;
      }
      return null;
    },
  },
};

export const PROPERTIES = {
  'crossings-by-the-half-open-rule': {
    title: 'each count is that of the edges meeting the ray right of the point, an edge holding its lower end only, and odd is inside',
    check(input, out) {
      for (const [k, p] of input.points.entries()) {
        const { crossings } = ray(input.polygon, p);
        if (out.crossings?.[k] !== crossings) return `point ${k} has ${out.crossings?.[k]} crossings, not ${crossings}`;
        if (out.inside?.[k] !== (crossings % 2 === 1)) return `point ${k} is said ${out.inside?.[k] ? 'inside' : 'outside'} with ${crossings} crossings`;
      }
      return out.crossings.length === input.points.length && out.inside.length === input.points.length ? null : 'there are more answers than points';
    },
  },
  'inside-by-winding-number': {
    title: 'off the boundary, a point is inside exactly when the polygon goes round it an odd number of times',
    check(input, out) {
      for (const [k, p] of input.points.entries()) {
        if (onBoundary(input.polygon, p)) continue;
        const w = winding(input.polygon, p);
        if (out.inside?.[k] !== (w % 2 !== 0)) return `point ${k} is said ${out.inside?.[k] ? 'inside' : 'outside'}, the polygon goes round it ${w} times`;
      }
      return null;
    },
  },
  'counts-are-tallies': {
    title: 'the points inside, the edges examined and the orientation tests add up',
    check(input, out) {
      const want = {
        count_inside: out.inside.filter(Boolean).length,
        edges_examined: input.polygon.length * input.points.length,
        orientation_tests: input.points.reduce((s, p) => s + ray(input.polygon, p).spanning, 0),
      };
      for (const [k, v] of Object.entries(want)) if (out[k] !== v) return `${k} is ${out[k]}, not ${v}`;
      return null;
    },
  },
  'ray-trace-replays': {
    title: 'each point has one row with the edges at its height, those right of it and the answer',
    check(input, out) {
      if (!Array.isArray(out.steps) || out.steps.length !== input.points.length) return `the trace has ${out.steps?.length ?? 'no'} rows, not ${input.points.length}`;
      for (const [i, p] of input.points.entries()) {
        const { spanning, crossings } = ray(input.polygon, p);
        const want = { x: p[0], y: p[1], spanning, crossings, outcome: crossings % 2 ? 'inside' : 'outside' };
        for (const [k, v] of Object.entries(want)) if (out.steps[i]?.[k] !== v) return `row ${i + 1} has ${k} ${out.steps[i]?.[k]}, the replay ${v}`;
      }
      return null;
    },
  },
};

export const expected = (input) => ({ crossings: input.points.map((p) => ray(input.polygon, p).crossings) });

export const ORACLES = {
  'polygon-reference': {
    title: 'the place an edge meets the ray as a fraction over BigInt, and the winding number by quadrants, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle's own count, else why not. */
    caseError(c) {
      const refused = VALIDATORS['polygon-and-points-on-the-grid'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input);
      return JSON.stringify(c.expect?.crossings) === JSON.stringify(want.crossings) ? null : `expects crossings ${JSON.stringify(c.expect?.crossings)}, not ${JSON.stringify(want.crossings)}`;
    },
    matchesCase: (c, out) => (JSON.stringify(out.crossings) === JSON.stringify(c.expect.crossings) ? null : `crossings are ${JSON.stringify(out.crossings)}, expected ${JSON.stringify(c.expect.crossings)}`),
    contradict: (c) => ({ ...c, expect: { ...c.expect, crossings: c.expect.crossings.map((v) => v + 1) } }),
  },
};

export const ADAPTERS = {
  'ray-casts': {
    title: 'one query point per frame: the edges at its height, how many lie right of it, and the answer',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'cast', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { point: i + 1, x: s.x, y: s.y, spanning: s.spanning, crossings: s.crossings, outcome: s.outcome };
      });
    },
  },
};
