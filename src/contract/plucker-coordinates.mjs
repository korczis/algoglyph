// The plucker-coordinates entries of the contract registries (ADR 0032): the independent judge of
// algorithms/plucker-coordinates/algorithm.rhai. The script multiplies directions by moments and its
// own check() takes a scalar triple product; the oracle does neither. It writes the four points of
// two lines as the rows [1, x, y, z] of a matrix and eliminates in BigInt without fractions
// (Bareiss 1968): the determinant is the side product, and the rank says how the lines lie, 4 for
// lines that pass, 3 for one plane, 2 for one line. Discovered by modules.generated.mjs.
import { judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()` and its refusals). */
export const MAX_LINES = 60;
export const MAX_COORDINATE = 50_000;
export const RELATIONS = ['counterclockwise', 'clockwise', 'meet', 'parallel', 'same'];

const isCoordinate = (v) => Number.isInteger(v) && Math.abs(v) <= MAX_COORDINATE;
const isLine = (l) => Array.isArray(l) && l.length === 6 && l.every(isCoordinate) && [0, 1, 2].some((k) => l[k] !== l[k + 3]);

export const VALIDATORS = {
  'lines-on-the-grid': {
    title: `lines is a list of 2 to ${MAX_LINES} lines [x1, y1, z1, x2, y2, z2] of integers at most ${MAX_COORDINATE} in size, each through two distinct points`,
    check(input) {
      const lines = input?.lines;
      if (!Array.isArray(lines) || lines.length < 2 || lines.length > MAX_LINES) return `lines must be a list of 2 to ${MAX_LINES} lines`;
      const bad = lines.findIndex((l) => !isLine(l));
      return bad < 0 ? null : `line ${bad + 1} must be [x1, y1, z1, x2, y2, z2] of integers at most ${MAX_COORDINATE} in size through two distinct points`;
    },
  },
};

/** Rank of an integer matrix, and its determinant when it is square, by elimination without fractions. */
export function eliminate(rows) {
  const m = rows.map((r) => r.map(BigInt)), width = m[0].length;
  let rank = 0, sign = 1n, last = 1n;
  for (let col = 0; col < width && rank < m.length; col++) {
    const at = m.findIndex((r, i) => i >= rank && r[col] !== 0n);
    if (at < 0) continue;
    if (at !== rank) { [m[at], m[rank]] = [m[rank], m[at]]; sign = -sign; }
    const pivot = m[rank];
    for (let i = rank + 1; i < m.length; i++) {
      m[i] = m[i].map((v, k) => (v * pivot[col] - m[i][col] * pivot[k]) / last);
    }
    last = pivot[col];
    rank++;
  }
  return { rank, det: rank === m.length && rank === width ? sign * last : 0n };
}

/** How two lines lie, and six times the signed volume their four points span. */
export function lie(l, m) {
  const { rank, det } = eliminate([l.slice(0, 3), l.slice(3), m.slice(0, 3), m.slice(3)].map((p) => [1, ...p]));
  const direction = (s) => [0, 1, 2].map((k) => s[k + 3] - s[k]);
  const relation = rank === 4 ? RELATIONS[det > 0n ? 0 : 1]
    : rank === 2 ? 'same' : eliminate([direction(l), direction(m)]).rank === 2 ? 'meet' : 'parallel';
  return { side: Number(det), relation };
}

/** Every pair i < j in order, as the package must report it. */
export const pairsOf = (lines) => lines.flatMap((l, i) => lines.slice(i + 1).map((m, k) => ({ i, j: i + 1 + k, ...lie(l, m) })));

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The first pair on which a field differs from elimination, in words, or null. */
function wrongPair(input, out, field) {
  if (!Array.isArray(out.pairs)) return 'the output has no pairs';
  const want = pairsOf(input.lines);
  if (out.pairs.length !== want.length) return `${out.pairs.length} pairs are listed, ${input.lines.length} lines have ${want.length}`;
  const k = want.findIndex((w, at) => ['i', 'j', field].some((f) => out.pairs[at]?.[f] !== w[f]));
  if (k < 0) return null;
  const w = want[k], got = out.pairs[k];
  return got?.i === w.i && got?.j === w.j ? `the ${field} of lines ${w.i} and ${w.j} is ${got[field]}, elimination gives ${w[field]}`
    : `pair ${k + 1} is not lines ${w.i} and ${w.j}`;
}

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'coordinates-hold-both-points': {
    title: 'each line has six coordinates: the direction from its first point to its second, and a moment p × direction that is the same at both points',
    check(input, out) {
      const rows = out.coordinates;
      if (!Array.isArray(rows) || rows.length !== input.lines.length) return `there is not one row of coordinates for each of the ${input.lines.length} lines`;
      for (const [n, l] of input.lines.entries()) {
        const c = rows[n];
        if (!Array.isArray(c) || c.length !== 6 || !c.every(Number.isSafeInteger)) return `the coordinates of line ${n} are not six integers`;
        if ([0, 1, 2].some((k) => l[k] + c[k] !== l[k + 3])) return `the direction of line ${n} does not lead from its first point to its second`;
        for (const p of [l.slice(0, 3), l.slice(3)]) {
          const off = [0, 1, 2].some((k) => {
            const [a, b] = [(k + 1) % 3, (k + 2) % 3];
            return BigInt(p[a]) * BigInt(c[b]) - BigInt(p[b]) * BigInt(c[a]) !== BigInt(c[3 + k]);
          });
          if (off) return `the point (${p}) is not on the line that the coordinates of line ${n} describe`;
        }
      }
      return null;
    },
  },
  'sides-are-volumes': {
    title: 'pairs holds every pair i < j once, in order, and side is the determinant of the four points, six times the signed volume of their tetrahedron',
    check: (input, out) => wrongPair(input, out, 'side'),
  },
  'relations-by-rank': {
    title: 'relation follows the rank of the four points: 4 and the sign of the volume, 3 for lines that meet or are parallel, 2 for the same line',
    check: (input, out) => wrongPair(input, out, 'relation'),
  },
  'counts-are-the-closed-form': {
    title: 'n(n − 1)/2 side products, split into passing and coplanar pairs, and 6 multiplications a line, 6 a pair, 6 more a coplanar pair and 6 more a parallel one',
    check(input, out) {
      const n = input.lines.length, pairs = pairsOf(input.lines);
      const flat = pairs.filter((p) => p.side === 0).length;
      const aligned = pairs.filter((p) => p.relation === 'parallel' || p.relation === 'same').length;
      const want = {
        side_products: pairs.length, passing: pairs.length - flat, coplanar: flat,
        multiplications: 6 * n + 6 * pairs.length + 6 * flat + 6 * aligned,
      };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} is ${out[bad]}, for these ${n} lines it is ${want[bad]}` : null;
    },
  },
};

const expected = (input) => {
  const pairs = pairsOf(input.lines);
  return { sides: pairs.map((p) => p.side), relations: pairs.map((p) => p.relation) };
};
const reported = (out) => ({ sides: out.pairs?.map((p) => p.side), relations: out.pairs?.map((p) => p.relation) });

export const ORACLES = {
  'lines-by-elimination': {
    title: 'elimination in exact integers on the 4 × 4 matrix of the four points: its determinant is the side product, its rank says whether two lines pass, share a plane or are one',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what elimination gives. */
    caseError(c) {
      if (VALIDATORS['lines-on-the-grid'].check(c?.input)) return 'the case input breaks a precondition';
      const want = expected(c.input);
      return same(c.expect, want) ? null : `expects ${JSON.stringify(c.expect)}, elimination gives ${JSON.stringify(want)}`;
    },
    matchesCase: (c, out) => (same(reported(out), c.expect) ? null : `answers ${JSON.stringify(reported(out))}, expected ${JSON.stringify(c.expect)}`),
    /** The first pair passes on the other side; lines that share a plane are said to pass. */
    contradict(c) {
      const [first, ...rest] = c.expect.sides, side = first === 0 ? 1 : -first;
      return { ...c, expect: { sides: [side, ...rest], relations: [RELATIONS[side > 0 ? 0 : 1], ...c.expect.relations.slice(1)] } };
    },
  },
};

/** Trace adapter: one frame per pair, in the order the script took them. */
export const ADAPTERS = {
  'line-pairs': {
    title: 'one pair of lines per frame, in the order the script took them, with its side product and how the lines lie',
    events: { pair: { i: 'integer', j: 'integer', side: 'integer', relation: RELATIONS } },
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((p, k) => {
        const ok = [p?.i, p?.j, p?.side].every(Number.isInteger) && p.i >= 0 && p.i < p.j && RELATIONS.includes(p.relation);
        if (!ok) throw new Error(`trace step ${k + 1} is not a pair i < j with a side and a relation`);
        return { step: k + 1, i: p.i, j: p.j, side: p.side, relation: p.relation };
      });
    },
  },
};
