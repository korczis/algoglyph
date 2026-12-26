// What the packages on a set of points share (gift-wrapping, graham-scan, simple-closed-path): the hull by Andrew's monotone
// chain over BigInt, which neither walks around the set nor sorts by angle.

/** The declared bounds of the packages' points (meta().params). */
export const MIN_POINTS = 3;
export const MAX_POINTS = 1000;
export const MAX_COORDINATE = 100_000_000;

/** Twice the signed area of a, b, c: positive for a left turn. */
export const turn = (a, b, c) => BigInt(b[0] - a[0]) * BigInt(c[1] - a[1]) - BigInt(b[1] - a[1]) * BigInt(c[0] - a[0]);

/** The index of the lowest point, the leftmost of those. */
export const lowestOf = (pts) => pts.reduce((m, p, i) => (p[1] < pts[m][1] || (p[1] === pts[m][1] && p[0] < pts[m][0]) ? i : m), 0);

/** The indices of the corners, counter-clockwise from the lowest point; the two ends when all points lie on one line. */
export function hullOf(pts) {
  const order = pts.map((_, i) => i).sort((i, j) => pts[i][0] - pts[j][0] || pts[i][1] - pts[j][1]);
  const chain = (list) => {
    const c = [];
    for (const i of list) {
      while (c.length > 1 && turn(pts[c.at(-2)], pts[c.at(-1)], pts[i]) <= 0n) c.pop();
      c.push(i);
    }
    return c.slice(0, -1);
  };
  const ring = [...chain(order), ...chain(order.toReversed())];
  const k = ring.indexOf(lowestOf(pts));
  return [...ring.slice(k), ...ring.slice(0, k)];
}

const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_COORDINATE);
/** null for a valid request, else what is wrong with it. */
export function pointsError(input, most = MAX_POINTS) {
  const pts = input?.points;
  if (!Array.isArray(pts) || pts.length < MIN_POINTS || pts.length > most || !pts.every(isPoint)) return `points must be ${MIN_POINTS} to ${most} points [x, y] with integers within ±${MAX_COORDINATE}`;
  return new Set(pts.map(String)).size === pts.length ? null : 'the points must be different';
}

const text = (v) => JSON.stringify(v);

/** The property both packages promise. */
export const HULL = {
  'hull-by-monotone-chain': {
    title: 'the corners are those of the monotone chain, counter-clockwise from the lowest point, each with its place in the input',
    check(input, out) {
      const want = hullOf(input.points);
      if (text(out.indices) !== text(want)) return `the corners are ${text(out.indices)}, the chain gives ${text(want)}`;
      const hull = want.map((i) => input.points[i]);
      if (text(out.hull) !== text(hull)) return `hull is ${text(out.hull)}, the corners lie at ${text(hull)}`;
      return out.vertices === want.length ? null : `vertices is ${out.vertices}, not ${want.length}`;
    },
  },
};

/** null when the output's steps are `want`, row by row, else what differs. */
export function rowsError(out, want) {
  if (!Array.isArray(out.steps) || out.steps.length !== want.length) return `the trace has ${out.steps?.length ?? 'no'} rows, not ${want.length}`;
  for (const [i, w] of want.entries()) for (const [k, v] of Object.entries(w)) if (out.steps[i]?.[k] !== v) return `row ${i + 1} has ${k} ${out.steps[i]?.[k]}, the replay ${v}`;
  return null;
}

export const expected = (input) => ({ hull: hullOf(input.points).map((i) => input.points[i]) });

/** The parts of an oracle that judge a reference case: its hull. */
export const HULL_CASES = {
  caseError(c) {
    const refused = pointsError(c?.input);
    if (refused) return `the case is no valid request: ${refused}`;
    const want = expected(c.input).hull;
    return text(c.expect?.hull) === text(want) ? null : `expects the hull ${text(c.expect?.hull)}, the chain gives ${text(want)}`;
  },
  matchesCase: (c, out) => (text(out.hull) === text(c.expect.hull) ? null : `the hull is ${text(out.hull)}, expected ${text(c.expect.hull)}`),
  contradict: (c) => ({ ...c, expect: { ...c.expect, hull: c.expect.hull.slice(1) } }),
};
