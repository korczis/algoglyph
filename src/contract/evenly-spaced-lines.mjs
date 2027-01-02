// The evenly-spaced-lines entries of the contract registries (ADR 0032): the independent judge of
// algorithms/evenly-spaced-lines/algorithm.rhai. It walks every pair of lines and every number of places
// between them, gathers the lines place by place, by rounding to the nearest one, and takes the straight
// line as an exact fraction; nothing is cut short. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The place nearest to x, counted from the one at `start`, the places being `d` apart. */
export const placeOf = (x, start, d) => Math.round((x - start) / d);

/** How far x is from the nearest place. */
export const offPlace = (x, start, d) => Math.abs(x - start - d * placeOf(x, start, d));

/** The taken places a row needs among n lines. */
export const linesNeeded = (d, tol, n) => { const many = Math.max(5, 4 + Math.ceil(n / 6)); return d < 20 * tol ? Math.max(7, many + 1) : many; };

const isRow = (at, start, d, { lines, tolerance: tol, rasters }) => at.length >= linesNeeded(d, tol, lines.length)
  && 5 * at.length >= 4 * (placeOf(at[at.length - 1], start, d) - placeOf(at[0], start, d) + 1) && !rasters.some((r) => at.every((x) => offPlace(x, at[0], r) <= tol));

/** The nearest line of every place that has one within `tol`, less those at the ends that leave more than one place in five empty. */
function nearPlaces(xs, { start, d }, tol) {
  const taken = new Map();
  for (const x of xs) {
    const k = placeOf(x, start, d), off = offPlace(x, start, d);
    if (off <= tol && !(taken.has(k) && offPlace(taken.get(k), start, d) <= off)) taken.set(k, x);
  }
  let row = [...taken].map(([k, x]) => ({ k, x }));
  while (row.length >= 5 && 5 * row.length < 4 * (row[row.length - 1].k - row[0].k + 1)) {
    const [a, b] = row, [y, z] = row.slice(-2);
    row = b.x - a.x > z.x - y.x ? row.slice(1) : row.slice(0, -1);
  }
  return row;
}

/** p / q to the nearest whole number, a half upwards, for whole p and q > 0. */
const rounded = (p, q) => { const t = 2n * p + q, r = ((t % (2n * q)) + 2n * q) % (2n * q); return Number((t - r) / (2n * q)); };

/** The straight line with the smallest squared distances: weights about the mean place, times n to stay whole. */
function straightLine(row) {
  const n = BigInt(row.length), k = row.map((m) => BigInt(m.k - row[0].k)), sum = (v) => v.reduce((s, x) => s + x, 0n);
  const mean = sum(k), about = k.map((v) => n * v - mean), x = row.map((m) => BigInt(m.x - row[0].x));
  const spread = sum(about.map((v) => v * v)), slope = sum(about.map((v, i) => v * x[i])) * n;
  return row.length < 5 ? null : { start: row[0].x + rounded(sum(x) * spread - slope * mean, n * spread), d: rounded(slope, spread) };
}

const known = new WeakMap();
/** The whole search, worked out apart from the package: every row that was the best so far, and the last of them. */
export function searchRows(input) {
  if (known.has(input)) return known.get(input);
  const { lines, tolerance: tol } = input, n = lines.length, steps = [];
  let best = { spacing: 0, start: 0, at: [] };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const from = lines[i], to = lines[j], least = Math.max(linesNeeded(Infinity, tol, n), best.at.length);
      for (let count = least; 4 * count <= 5 * (j - i + 1) && to - from >= 9 * tol * (count - 1); count++) {
        const d = Math.round((to - from) / (count - 1)), taken = new Set(lines.slice(i + 1, j + 1).filter((x) => offPlace(x, from, d) <= 2 * tol).map((x) => placeOf(x, from, d)).filter((k) => k > 0)).size + 1;
        if (taken < Math.max(least, 0.8 * count)) continue;
        const first = straightLine(nearPlaces(lines, { start: from, d }, 2 * tol)), last = first && straightLine(nearPlaces(lines, first, tol));
        if (!last) continue;
        const row = nearPlaces(lines, last, tol), at = row.map((m) => m.x), more = at.length - best.at.length;
        if ((more > 0 || (more === 0 && last.d > best.spacing)) && isRow(at, last.start, last.d, input)) { best = { spacing: last.d, start: last.start + row[0].k * last.d, at }; steps.push({ from, to, ...best }); }
      }
    }
  }
  const found = { ...best, places: best.at.length ? placeOf(best.at[best.at.length - 1], best.start, best.spacing) + 1 : 0, steps };
  known.set(input, found);
  return found;
}

const whole = (v, low, high) => Number.isInteger(v) && !Object.is(v, -0) && v >= low && v <= high;

export const VALIDATORS = {
  'lines-in-order': {
    title: 'lines holds at most 42 whole numbers within ±1e10, none of them -0, each above the one before',
    check: (input) => (Array.isArray(input?.lines) && input.lines.length <= 42 && input.lines.every((x, k, all) => whole(x, -1e10, 1e10) && !(k && all[k - 1] >= x)) ? null : 'lines must be at most 42 whole numbers within ±1e10, lowest first, no two alike and none of them -0'),
  },
  'tolerance-in-hertz': {
    title: 'tolerance is a whole number from 1 to 1e6',
    check: (input) => (whole(input?.tolerance, 1, 1e6) ? null : 'tolerance must be a whole number from 1 to 1e6'),
  },
  'rasters-four-tolerances-wide': {
    title: 'rasters holds at most 8 whole numbers, each at least four tolerances and at most 1e10',
    check: (input) => (Array.isArray(input?.rasters) && input.rasters.length <= 8 && input.rasters.every((r) => whole(r, 4 * input.tolerance, 1e10)) ? null : 'rasters must be at most 8 whole numbers, each at least four tolerances and at most 1e10'),
  },
};

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { row: { from: 'integer', to: 'integer', spacing: 'integer', start: 'integer' } };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const PROPERTIES = {
  'given-lines-near-even-places': {
    title: 'at holds lines that were given, in their order, each the nearest to a place of its own, the places one spacing apart from start on, and no farther from it than the tolerance',
    check({ lines, tolerance }, { at, spacing, start }) {
      if (!same(at, lines.filter((x) => at.includes(x)))) return `${at} are not lines that were given, in their order`;
      const ks = at.map((x) => placeOf(x, start, spacing)), astray = at.find((x, i) => offPlace(x, start, spacing) > tolerance || ks[i] < 0 || (i ? ks[i] <= ks[i - 1] : ks[i] !== 0));
      if (astray !== undefined) return `the line at ${astray} has no place of its own ${spacing} Hz apart from ${start} on within ${tolerance} Hz`;
      const nearer = lines.find((x) => { const i = ks.indexOf(placeOf(x, start, spacing)), off = offPlace(x, start, spacing); return i >= 0 && off <= tolerance && (off < offPlace(at[i], start, spacing) || (x < at[i] && off === offPlace(at[i], start, spacing))); });
      return nearer === undefined ? null : `the line at ${nearer} is nearer to its place than the one in the row`;
    },
  },
  'enough-lines-few-gaps-no-channels': {
    title: 'a row takes the places it needs among so many lines, four of every five from its first to its last, and follows no raster',
    check(input, { at, spacing, start, places }) {
      if (!at.length) return spacing === 0 && start === 0 && places === 0 ? null : `no lines, and yet ${places} places ${spacing} Hz apart from ${start} on`;
      const all = placeOf(at[at.length - 1], start, spacing) + 1, taken = new Set(at.map((x) => placeOf(x, start, spacing))).size;
      if (places !== all) return `${places} places, from the first line to the last there are ${all}`;
      return taken === at.length && isRow(at, start, spacing, input) ? null : `${taken} taken of ${all} places ${spacing} Hz apart are no row among ${input.lines.length} lines`;
    },
  },
  'best-row-of-the-search': {
    title: 'spacing, start and at are those of the row with the most lines, and of two as full the wider, among all that two lines suggest',
    check(input, out) {
      const w = searchRows(input);
      return out.spacing === w.spacing && out.start === w.start && same(out.at, w.at) ? null : `${out.at?.length} lines ${out.spacing} Hz apart from ${out.start} on, the search gives ${w.at.length} lines ${w.spacing} Hz apart from ${w.start} on`;
    },
  },
  'each-step-a-better-row': {
    title: 'steps holds every row that was the best so far, with the two lines that suggested it',
    check(input, { steps }) {
      const w = searchRows(input).steps;
      if (!Array.isArray(steps) || steps.length !== w.length) return `${steps?.length} steps, the search has ${w.length}`;
      const k = w.findIndex((s, i) => !['from', 'to', 'spacing', 'start', 'at'].every((f) => same(s[f], steps[i][f])));
      return k < 0 ? null : `step ${k}: ${steps[k].at?.length} lines ${steps[k].spacing} Hz apart from ${steps[k].from} and ${steps[k].to}, not ${w[k].at.length} lines ${w[k].spacing} Hz apart from ${w[k].from} and ${w[k].to}`;
    },
  },
};

const answer = (o) => ({ spacing: o.spacing, start: o.start, places: o.places, at: o.at });

export const ORACLES = {
  'every-pair-and-every-count': {
    title: 'every pair of lines with every number of places between them, the straight line taken as an exact fraction, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const w = answer(searchRows(c.input));
      return same(answer(c.expect ?? {}), w) ? null : `expects ${JSON.stringify(c.expect)}, the search gives ${JSON.stringify(w)}`;
    },
    matchesCase(c, out) { return same(answer(out), answer(c.expect)) ? null : `spacing ${out.spacing} over ${out.places} places from ${out.start} on with the lines ${out.at}, expected ${c.expect.spacing} over ${c.expect.places} from ${c.expect.start} on with ${c.expect.at}`; },
    contradict(c) { return { ...c, expect: { ...c.expect, spacing: c.expect.spacing + 1 } }; },
  },
};

export const ADAPTERS = {
  'rows-so-far': {
    title: 'one row per frame, each the best so far: the two lines that suggested it, its spacing, its first place and its lines',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'row', s, `trace step ${k}`) ?? (Array.isArray(s.at) && s.at.length && s.at.every(Number.isInteger) ? null : `trace step ${k}: at is no list of whole numbers`);
        if (bad) throw new Error(bad);
        return { from: s.from, to: s.to, spacing: s.spacing, start: s.start, at: [...s.at] };
      });
    },
  },
};
