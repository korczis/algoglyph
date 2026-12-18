// The geofence-margin entries of the contract registries (ADR 0032): the independent judge of
// algorithms/geofence-margin/algorithm.rhai. Nothing here follows the package's steps:
// - containment is the parity of the winding number over the integer coordinates (BigInt), where the
//   package counts the crossings of a ray in floating point;
// - the planar distance to an edge is an area over a length or the distance to an end, where the
//   package clamps a projection;
// - the distance on the sphere is taken from unit vectors (cross-track distance to the arc of a
//   great circle), with no planar frame at all; a circle's comes from the same vectors.
// Tolerances are declared, not tuned per case. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** IUGG mean Earth radius, metres: the package's sphere. */
export const R = 6371008.8;
export const LAT_MAX = 900_000_000;
export const LON_MAX = 1_800_000_000;
export const U32_MAX = 4_294_967_295;
/** The limits the package declares for a request. */
export const MAX_LISTS = 32;
export const MAX_POSITIONS = 512;

const RAD = Math.PI / 180 / 1e7;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isSize = (v) => isInt(v) && v >= 0 && v <= U32_MAX;
const isPosition = (p) => Array.isArray(p) && p.length === 2 && p.every(isInt)
  && Math.abs(p[0]) <= LAT_MAX && Math.abs(p[1]) <= LON_MAX;

/** The longitude difference b − a in degrees times 10^7, the short way round. */
export const dlon = (a, b) => {
  const d = b[1] - a[1];
  return d > LON_MAX ? d - 2 * LON_MAX : d <= -LON_MAX ? d + 2 * LON_MAX : d;
};

/** A ring without a closing point equal to the first. */
export const openRing = (ring) => {
  const last = ring.at(-1);
  return ring.length > 1 && ring[0][0] === last[0] && ring[0][1] === last[1] ? ring.slice(0, -1) : ring;
};

/** The edges the package walks: `[ring, edge, a, b]`, the path's segments or each ring closed. */
export function edges(input) {
  if (input.shape === 'circle') return [[0, 0, input.geometry[0][0], input.geometry[0][0]]];
  if (input.shape === 'corridor') return input.geometry[0].slice(1).map((b, i) => [0, i, input.geometry[0][i], b]);
  return input.geometry.flatMap((g, r) => {
    const ring = openRing(g);
    return ring.map((a, i) => [r, i, a, ring[(i + 1) % ring.length]]);
  });
}

/** The centre of the outline's bounding box, the origin of a polygon's frame. */
export function centreOf(ring) {
  const mid = (k) => {
    const v = ring.map((p) => p[k]);
    const lo = Math.min(...v);
    return lo + Math.trunc((Math.max(...v) - lo) / 2);
  };
  return [mid(0), mid(1)];
}

/**
 * The winding number of every ring around the position, summed. Its parity is even-odd
 * containment. Over BigInt, so no product overflows and nothing is rounded.
 */
export function winding(input) {
  const centre = centreOf(openRing(input.geometry[0]));
  const at = (p) => [BigInt(p[0]), BigInt(dlon(centre, p))];
  const p = at(input.point);
  let n = 0;
  for (const [, , u, v] of edges(input)) {
    const [a, b] = [at(u), at(v)];
    const left = (b[1] - a[1]) * (p[0] - a[0]) - (p[1] - a[1]) * (b[0] - a[0]);
    if (a[0] <= p[0] && b[0] > p[0] && left > 0n) n += 1;
    if (a[0] > p[0] && b[0] <= p[0] && left < 0n) n -= 1;
  }
  return n;
}

/** The planar distance from the position to each edge, in the edge's frame, by areas and lengths. */
export function planarDistances(input) {
  const centre = input.shape === 'polygon' ? centreOf(openRing(input.geometry[0])) : null;
  return edges(input).map(([, , u, v]) => {
    const o = centre ?? [u[0] + Math.trunc((v[0] - u[0]) / 2), u[1] + Math.trunc(dlon(u, v) / 2)];
    const k = Math.cos(o[0] * RAD);
    const xy = (p) => [dlon(o, p) * RAD * R * k, (p[0] - o[0]) * RAD * R];
    const [p, a, b] = [xy(input.point), xy(u), xy(v)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ends = Math.min(Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(p[0] - b[0], p[1] - b[1]));
    const past = (s, e) => (p[0] - s[0]) * (e[0] - s[0]) + (p[1] - s[1]) * (e[1] - s[1]) <= 0;
    if (len === 0 || past(a, b) || past(b, a)) return ends;
    return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1])) / len;
  });
}

const unit = (p) => {
  const [lat, lon] = [p[0] * RAD, p[1] * RAD];
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const angle = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));

/** The great-circle distance between two positions, from the angle between their unit vectors. */
export const sphereDistance = (a, b) => R * angle(unit(a), unit(b));

/** The distance from the position to each edge taken as an arc of a great circle: cross-track, or to an end. */
export function sphericalDistances(input) {
  const p = unit(input.point);
  return edges(input).map(([, , u, v]) => {
    const [a, b] = [unit(u), unit(v)];
    const n = cross(a, b);
    const ends = R * Math.min(angle(p, a), angle(p, b));
    if (Math.hypot(...n) < 1e-12 || dot(cross(a, p), n) <= 0 || dot(cross(p, b), n) <= 0) return ends;
    return R * Math.abs(Math.PI / 2 - angle(p, n));
  });
}

/** The margin that distances to the edges give: the size minus the nearest, or the nearest signed by containment. */
export function marginFrom(input, distances) {
  const nearest = Math.min(...distances);
  if (input.shape !== 'polygon') return input.size_m - nearest;
  return winding(input) % 2 !== 0 ? nearest : -nearest;
}

/** The slack of the planar comparison: rounding alone. */
export const planarTolerance = (m) => 1e-6 * (1 + Math.abs(m));

/**
 * How far a planar frame may be from the sphere. An edge that is straight in latitude and longitude
 * is not an arc of a great circle, and the frame scales every longitude by one latitude's cosine;
 * both errors grow as E²·tan φ / R, where E is how far the farthest position of the shape lies
 * from the measured one and φ the latitude farthest from the equator. 2 cm are added for positions
 * stored to 10^-7 degrees. A circle uses no frame: its slack is rounding, larger near the
 * antipode, where the arc sine loses half its digits.
 */
export function sphereTolerance(input) {
  const far = Math.max(...input.geometry.flat().map((v) => sphereDistance(v, input.point)));
  if (input.shape === 'circle') return far < 15_000_000 ? 1e-6 : 0.5;
  const lat = Math.max(...[...input.geometry.flat(), input.point].map((v) => Math.abs(v[0]))) * RAD;
  return 0.02 + (far * far * (1 + Math.tan(lat))) / R;
}

/** The side a margin decides, by the definition. */
export const sideOf = (margin, band) => (margin > band ? 'inside' : margin < -band ? 'outside' : 'unknown');

/** The declared types of the events the package emits in `steps`. */
export const EVENTS = {
  edge: { ring: 'integer', edge: 'integer', distance_m: 'number', crosses: [true, false], nearest_m: 'number' },
};

/** Why the geometry cannot be judged, or null. */
function geometryError(input) {
  const g = input?.geometry;
  if (!['circle', 'polygon', 'corridor'].includes(input?.shape)) return 'shape must be circle, polygon or corridor';
  if (!Array.isArray(g) || !g.length || g.length > MAX_LISTS) return `geometry must be 1 to ${MAX_LISTS} lists of positions`;
  if (input.shape !== 'polygon' && g.length !== 1) return `a ${input.shape} takes one list of positions`;
  const least = { circle: 1, corridor: 2, polygon: 3 }[input.shape];
  for (const list of g) {
    if (!Array.isArray(list) || list.length > MAX_POSITIONS || !list.every(isPosition)) {
      return `a list holds at most ${MAX_POSITIONS} positions [latitude, longitude] within ±90° and ±180°, integers`;
    }
    if (new Set(list.map(String)).size < least || (input.shape === 'circle' && list.length !== 1)) {
      return 'a circle has one centre, a path at least 2 distinct points and a ring at least 3';
    }
  }
  return null;
}

/** Why the shape reaches where a planar frame does not hold, or null. */
function domainError(input) {
  const band = input.shape === 'polygon' ? 0 : input.size_m;
  for (const list of input.geometry) {
    for (const p of list) {
      if (Math.abs(p[0]) * RAD + band / R >= Math.PI / 2) return 'the shape touches a pole';
      if (Math.abs(p[1]) * RAD + band / (R * Math.cos(p[0] * RAD)) > Math.PI) return 'the shape spans the antimeridian';
    }
    const lon = list.map((p) => p[1]);
    if (Math.max(...lon) - Math.min(...lon) > LON_MAX) return 'the shape spans the antimeridian';
  }
  return null;
}

export const VALIDATORS = {
  'geofence-request-in-range': {
    title: 'the position is within ±90° and ±180°, and the sizes are whole metres from 0 to 4294967295, 0 for a polygon',
    check(input) {
      if (!isPosition(input?.point)) return 'point must be [latitude, longitude] within ±90° and ±180°, integers in degrees times 10^7';
      for (const k of ['size_m', 'hysteresis_m', 'accuracy_m']) if (!isSize(input[k])) return `${k} must be an integer from 0 to ${U32_MAX}`;
      return input.shape === 'polygon' && input.size_m !== 0 ? 'a polygon has no size_m; give 0' : null;
    },
  },
  'geofence-shape-in-domain': {
    title: 'the shape has enough distinct positions and stays clear of the poles and the antimeridian',
    check: (input) => geometryError(input) ?? domainError(input),
  },
};

/** The steps as the package must emit them, or what is wrong with them. */
function stepsError(input, out) {
  const rows = out.steps;
  const want = edges(input);
  if (!Array.isArray(rows) || rows.length !== want.length) return `${rows?.length} steps for ${want.length} edges`;
  let nearest = Infinity;
  let hits = 0;
  for (const [i, s] of rows.entries()) {
    const at = `step ${i + 1}`;
    const bad = eventError(EVENTS, 'edge', s, at);
    if (bad) return bad;
    if (s.ring !== want[i][0] || s.edge !== want[i][1]) return `${at} is edge ${s.edge} of ring ${s.ring}, not edge ${want[i][1]} of ring ${want[i][0]}`;
    nearest = Math.min(nearest, s.distance_m);
    if (s.nearest_m !== nearest) return `${at}: nearest_m is ${s.nearest_m}, the smallest distance so far is ${nearest}`;
    if (s.crosses && input.shape !== 'polygon') return `${at}: a ${input.shape} counts no crossing`;
    hits += s.crosses ? 1 : 0;
  }
  if (out.crossings !== hits) return `crossings = ${out.crossings}, the steps show ${hits}`;
  if (out.nearest_m !== nearest) return `nearest_m = ${out.nearest_m}, the steps end at ${nearest}`;
  const margin = input.shape !== 'polygon' ? input.size_m - nearest : hits % 2 === 1 ? nearest : -nearest;
  return out.margin_m === margin ? null : `margin_m = ${out.margin_m}, the steps give ${margin}`;
}

const apart = (out, want, tolerance, name) => (isNum(out.margin_m) && Math.abs(out.margin_m - want) <= tolerance ? null
  : `margin_m = ${out.margin_m}, ${name} gives ${want} (tolerance ${tolerance})`);

export const PROPERTIES = {
  'geofence-side-follows-margin': {
    title: 'the side is inside above hysteresis + accuracy, outside below its negative, and unknown between, the ends included',
    check(input, out) {
      const band = input.hysteresis_m + input.accuracy_m;
      if (out.band_m !== band) return `band_m = ${out.band_m}, hysteresis and accuracy give ${band}`;
      const want = sideOf(out.margin_m, band);
      return isNum(out.margin_m) && out.side === want ? null : `side = ${out.side}, the margin ${out.margin_m} and the band ${band} say ${want}`;
    },
  },
  'geofence-containment-by-winding': {
    title: 'a polygon\'s margin is positive exactly where the winding number of its rings, over integers, is odd',
    check(input, out) {
      if (input.shape !== 'polygon') return null;
      if (!isNum(out.margin_m)) return `margin_m = ${out.margin_m} is not a number`;
      // on the boundary either side is right: the margin is 0 up to rounding
      if (Math.abs(out.margin_m) < 1e-6) return null;
      const n = winding(input);
      return (n % 2 !== 0) === (out.margin_m > 0) ? null : `margin_m = ${out.margin_m}, and the winding number is ${n}`;
    },
  },
  'geofence-margin-by-areas': {
    title: 'the margin is the one that areas and lengths give in the same planar frames, up to rounding',
    check(input, out) {
      const want = input.shape === 'circle' ? marginFrom(input, sphericalDistances(input)) : marginFrom(input, planarDistances(input));
      return apart(out, want, Math.max(planarTolerance(want), input.shape === 'circle' ? sphereTolerance(input) : 0), 'the area formula');
    },
  },
  'geofence-margin-on-the-sphere': {
    title: 'the margin is the spherical cross-track margin, within the error of a planar frame, E² (1 + tan φ) / R + 2 cm',
    check(input, out) {
      return apart(out, marginFrom(input, sphericalDistances(input)), sphereTolerance(input), 'the cross-track distance');
    },
  },
  'geofence-steps-replay': {
    title: 'there is one step for each edge in order, nearest_m is the running minimum, and the last one gives the margin',
    check: stepsError,
  },
};

/** The judge's own answer for a request: what a reference case expects. */
export function reference(input) {
  const margin = marginFrom(input, sphericalDistances(input));
  return { side: sideOf(margin, input.hysteresis_m + input.accuracy_m), margin_m: Math.round(margin * 1000) / 1000, tolerance_m: Math.ceil(sphereTolerance(input) * 1000) / 1000 };
}

export const ORACLES = {
  'geofence-margin-reference': {
    title: 'the winding number over integers and the spherical cross-track distance from unit vectors, both written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      if (geometryError(c?.input) ?? VALIDATORS['geofence-request-in-range'].check(c.input)) return 'the case input breaks a precondition';
      const want = reference(c.input);
      const bad = Object.keys(want).find((k) => c.expect?.[k] !== want[k]);
      return bad ? `expects ${bad} ${c.expect?.[bad]}, the reference says ${want[bad]}` : null;
    },
    matchesCase(c, out) {
      if (out.side !== c.expect.side) return `side ${out.side}, expected ${c.expect.side}`;
      const ok = isNum(out.margin_m) && Math.abs(out.margin_m - c.expect.margin_m) <= c.expect.tolerance_m;
      return ok ? null : `margin ${out.margin_m}, expected ${c.expect.margin_m} within ${c.expect.tolerance_m}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, margin_m: c.expect.margin_m + 100 } }; },
  },
};

export const ADAPTERS = {
  'geofence-edges': {
    title: 'one edge per frame: its distance, whether the ray crosses it and the nearest so far, from the rows the script emitted',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'edge', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, ring: s.ring, edge: s.edge, distance_m: s.distance_m, crosses: s.crosses, nearest_m: s.nearest_m };
      });
    },
  },
};
