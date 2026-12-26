// The simple-closed-path entries of the contract registries (ADR 0032): the independent judge of
// algorithms/simple-closed-path/algorithm.rhai. Whether the polygon crosses itself is decided edge
// pair by edge pair from the signs of BigInt orientation tests, with no meeting point solved for.
// It never calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { lowestOf, pointsError, rowsError, turn } from './_hulls.mjs';

/** The declared bound of the package's points (meta().params). */
const MOST = 400;

const sign = (v) => (v > 0n ? 1 : v < 0n ? -1 : 0);
/** Whether p, on the line of a and b, lies between them. */
const within = (a, b, p) => [0, 1].every((k) => Math.min(a[k], b[k]) <= p[k] && p[k] <= Math.max(a[k], b[k]));

/** Whether the segments ab and cd share a point. */
export function touch(a, b, c, d) {
  const [s1, s2, s3, s4] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)].map(sign);
  if (s1 * s2 < 0 && s3 * s4 < 0) return true;
  return (s1 === 0 && within(a, b, c)) || (s2 === 0 && within(a, b, d)) || (s3 === 0 && within(c, d, a)) || (s4 === 0 && within(c, d, b));
}

/** The indices of the path and the ray of each: by angle around the lowest point, nearer first, the last ray farther first. */
export function pathOf(pts) {
  const o = lowestOf(pts);
  const far = (i) => Math.abs(pts[i][0] - pts[o][0]) + Math.abs(pts[i][1] - pts[o][1]);
  const rays = [];
  const around = pts.map((_, i) => i).filter((i) => i !== o).sort((i, j) => sign(turn(pts[o], pts[j], pts[i])) || far(i) - far(j));
  for (const i of around) {
    if (rays.length && turn(pts[o], pts[rays.at(-1)[0]], pts[i]) === 0n) rays.at(-1).push(i);
    else rays.push([i]);
  }
  rays.at(-1).reverse();
  return [{ vertex: o, ray: 0 }, ...rays.flatMap((r, k) => r.map((i) => ({ vertex: i, ray: k + 1 })))].map(({ vertex, ray }) => ({ vertex, x: pts[vertex][0], y: pts[vertex][1], ray }));
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { vertex: { vertex: 'integer', x: 'integer', y: 'integer', ray: 'integer' } };

const requestError = (input) => pointsError(input, MOST)
  ?? (input.points.every((p) => turn(input.points[0], input.points[1], p) === 0n) ? 'the points all lie on one line' : null);

export const VALIDATORS = {
  'distinct-points-not-on-one-line': {
    title: '3 to 400 different points [x, y] with integers of at most 100,000,000 in size, not all on one line',
    check: (input) => requestError(input),
  },
};

const text = (v) => JSON.stringify(v);

export const PROPERTIES = {
  'path-visits-every-point': {
    title: 'the path starts at the lowest point and visits every point once, each with its place in the input',
    check(input, out) {
      const n = input.points.length;
      if (out.anchor !== lowestOf(input.points) || out.order?.[0] !== out.anchor) return `the path starts at ${out.order?.[0]} with the anchor ${out.anchor}, not at the lowest point ${lowestOf(input.points)}`;
      if (out.vertices !== n || text(out.order.toSorted((a, b) => a - b)) !== text(input.points.map((_, i) => i))) return `order is ${text(out.order)}, not each of the ${n} points once`;
      const path = out.order.map((i) => input.points[i]);
      return text(out.path) === text(path) ? null : `path is ${text(out.path)}, the vertices lie at ${text(path)}`;
    },
  },
  'path-never-crosses': {
    title: 'no two edges of the closed path share a point, but neighbours their common vertex',
    check(input, out) {
      const p = out.path, n = p.length;
      for (let i = 0; i < n; i++) {
        const a = p[i], b = p[(i + 1) % n], c = p[(i + 2) % n];
        if (turn(a, b, c) === 0n && (within(a, b, c) || within(b, c, a))) return `the edges at ${text(b)} run over each other`;
        for (let j = i + 2; j < n; j++) {
          if ((j + 1) % n !== i && touch(a, b, p[j], p[(j + 1) % n])) return `the edge ${text(a)}–${text(b)} meets the edge ${text(p[j])}–${text(p[(j + 1) % n])}`;
        }
      }
      return null;
    },
  },
  'angular-trace-replays': {
    title: 'the rows take the points by angle around the anchor, nearer first on a ray and farther first on the last',
    check: (input, out) => rowsError(out, pathOf(input.points)),
  },
};

export const expected = (input) => ({ path: pathOf(input.points).map((s) => [s.x, s.y]) });

export const ORACLES = {
  'simple-closed-path-reference': {
    title: 'the polygon judged edge pair by edge pair from the signs of BigInt orientation tests, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input).path;
      return text(c.expect?.path) === text(want) ? null : `expects the path ${text(c.expect?.path)}, the order by angle gives ${text(want)}`;
    },
    matchesCase: (c, out) => (text(out.path) === text(c.expect.path) ? null : `the path is ${text(out.path)}, expected ${text(c.expect.path)}`),
    contradict: (c) => ({ ...c, expect: { ...c.expect, path: c.expect.path.toReversed() } }),
  },
};

export const ADAPTERS = {
  'polygon-vertices': {
    title: 'one vertex of the polygon per frame: its place in the input, where it lies, and its ray by angle',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'vertex', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, vertex: s.vertex, x: s.x, y: s.y, ray: s.ray };
      });
    },
  },
};
