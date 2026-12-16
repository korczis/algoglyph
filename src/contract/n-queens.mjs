// The n-queens entries of the contract registries (ADR 0032): the independent judge of
// algorithms/n-queens/algorithm.rhai. The number of solutions is held to the published sequence
// (OEIS A000170) and to a recursive backtracking written here with a set of attacked columns and
// diagonals, apart from the script's iterative row loop; the first solution is checked square by
// square for attacks and against the reference's first, and the board against it; the placements
// per row and per square are held to the reference, and the tries and the backtracks to two
// identities of a row-by-row search: every entry into a row tries each of its n columns once, so
// tries = n · (1 + placements − solutions), and every entry into a row below the first ends with
// one backtrack, so backtracks = placements − solutions. Discovered by src/contract/modules.generated.mjs.
import { eventError } from './_judge.mjs';

/** OEIS A000170: the number of ways to place n non-attacking queens on an n × n board, n = 1 … 9. */
export const KNOWN = [1, 0, 0, 2, 10, 4, 40, 92, 352];
export const MAX_N = KNOWN.length;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared type of a row of the trace (`placed_by_row`): how many queens the row took. */
export const EVENTS = { row: { row: 'integer', placed: 'integer' } };

/**
 * A reference search of the n × n board: rows top to bottom, columns left to right, recursive,
 * with sets of the columns and diagonals already attacked. Counts every solution, the first one
 * found, and how often each square and each row took a queen, each column tried and each row left.
 */
export function reference(n) {
  const cols = new Set();
  const down = new Set();
  const up = new Set();
  const placedOn = Array.from({ length: n }, () => new Array(n).fill(0));
  const placedByRow = new Array(n).fill(0);
  const queens = [];
  let solutions = 0;
  let tries = 0;
  let backtracks = 0;
  let first = [];
  const visit = (r) => {
    for (let c = 0; c < n; c++) {
      tries++;
      if (cols.has(c) || down.has(r + c) || up.has(r - c)) continue;
      placedOn[r][c]++;
      placedByRow[r]++;
      queens.push(c);
      if (r === n - 1) {
        solutions++;
        if (!first.length) first = [...queens];
      } else {
        cols.add(c); down.add(r + c); up.add(r - c);
        visit(r + 1);
        cols.delete(c); down.delete(r + c); up.delete(r - c);
      }
      queens.pop();
    }
    if (r > 0) backtracks++;
  };
  if (n > 0) visit(0);
  const placements = placedByRow.reduce((s, x) => s + x, 0);
  return { n, solutions, placements, tries, backtracks, first, placed_on: placedOn, placed_by_row: placedByRow };
}

/** Why the columns `q` (one per row, top to bottom) are not n non-attacking queens, or null. */
export function attackError(q, n) {
  if (!Array.isArray(q) || q.length !== n) return `${JSON.stringify(q)} does not place one queen in each of ${n} rows`;
  for (let r = 0; r < n; r++) {
    if (!isInt(q[r]) || q[r] < 0 || q[r] >= n) return `row ${r}: column ${q[r]} is off the board`;
    for (let s = 0; s < r; s++) {
      if (q[s] === q[r]) return `rows ${s} and ${r} share column ${q[r]}`;
      if (Math.abs(q[s] - q[r]) === r - s) return `rows ${s} and ${r} share a diagonal`;
    }
  }
  return null;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const VALIDATORS = {
  'queens-n-from-1-to-9': {
    title: 'n is an integer from 1 to 9',
    check(input) {
      const n = input?.n;
      if (!isInt(n)) return 'n must be an integer';
      return n >= 1 && n <= MAX_N ? null : `n = ${n}, the board size runs from 1 to ${MAX_N}`;
    },
  },
};

export const PROPERTIES = {
  'queens-count-matches-known': {
    title: 'the number of solutions is the published one (OEIS A000170) and the one a reference backtracking counts',
    check(input, out) {
      const want = KNOWN[input.n - 1];
      if (out.solutions !== want) return `${out.solutions} solutions, OEIS A000170 gives ${want} for n = ${input.n}`;
      const ref = reference(input.n).solutions;
      return ref === want ? null : `the reference backtracking counts ${ref}`;
    },
  },
  'queens-first-is-first-solution': {
    title: 'the first solution places n queens no two of which attack each other, and it is the first one a row-by-row, left-to-right search meets (none when there is none)',
    check(input, out) {
      const ref = reference(input.n).first;
      if (!ref.length) return Array.isArray(out.first) && out.first.length === 0 ? null : `first is ${JSON.stringify(out.first)}, n = ${input.n} has no solution`;
      const bad = attackError(out.first, input.n);
      if (bad) return bad;
      return same(out.first, ref) ? null : `first is ${JSON.stringify(out.first)}, the search meets ${JSON.stringify(ref)} first`;
    },
  },
  'queens-board-shows-first': {
    title: 'the board is n rows of n squares, 1 exactly where the first solution puts a queen and 0 elsewhere',
    check(input, out) {
      const n = input.n;
      const b = out.board;
      if (!Array.isArray(b) || b.length !== n) return `the board has ${b?.length} rows, not ${n}`;
      for (let r = 0; r < n; r++) {
        if (!Array.isArray(b[r]) || b[r].length !== n) return `board row ${r} has ${b[r]?.length} squares, not ${n}`;
        for (let c = 0; c < n; c++) {
          const want = Array.isArray(out.first) && out.first.length === n && out.first[r] === c ? 1 : 0;
          if (b[r][c] !== want) return `board [${r}][${c}] is ${b[r][c]}, the first solution puts ${want} there`;
        }
      }
      return null;
    },
  },
  'queens-placements-replay': {
    title: 'the queens placed on every square and in every row equal the reference search, the rows sum to the placements, and the last row took exactly one queen per solution',
    check(input, out) {
      const ref = reference(input.n);
      if (!same(out.placed_on, ref.placed_on)) return 'placed_on differs from the reference search';
      if (!same(out.placed_by_row, ref.placed_by_row)) return `placed_by_row ${JSON.stringify(out.placed_by_row)}, the reference search places ${JSON.stringify(ref.placed_by_row)}`;
      const sum = out.placed_by_row.reduce((s, x) => s + x, 0);
      if (out.placements !== sum) return `${out.placements} placements, the rows sum to ${sum}`;
      const last = out.placed_by_row[input.n - 1];
      return last === out.solutions ? null : `the last row took ${last} queens, there are ${out.solutions} solutions`;
    },
  },
  'queens-tries-and-backtracks': {
    title: 'tries = n · (1 + placements − solutions) and backtracks = placements − solutions: each entry into a row tries its n columns once, and each entry below the first ends in one backtrack',
    check(input, out) {
      const entries = 1 + out.placements - out.solutions;
      if (out.tries !== input.n * entries) return `${out.tries} tries, ${entries} entries into a row of ${input.n} columns make ${input.n * entries}`;
      return out.backtracks === entries - 1 ? null : `${out.backtracks} backtracks, ${entries - 1} entries into a row below the first each end in one`;
    },
  },
};

const judge = (input, output, properties) => {
  const violations = [];
  for (const id of properties) {
    const p = PROPERTIES[id];
    let message;
    try { message = p ? p.check(input, output ?? {}) : 'no such property'; } catch (e) { message = `could not be judged: ${e instanceof Error ? e.message : e}`; }
    if (message) violations.push({ property: id, message });
  }
  return { ok: violations.length === 0, violations };
};

const COUNTS = ['solutions', 'placements', 'tries', 'backtracks'];

export const ORACLES = {
  'queens-reference': {
    title: 'the published counts, a recursive reference backtracking, an attack check of the first solution and two identities of the search, written apart from the package',
    judge,
    caseError(c) {
      if (VALIDATORS['queens-n-from-1-to-9'].check(c?.input) !== null) return 'the case has no valid n';
      const ref = reference(c.input.n);
      if (c.expect?.solutions !== KNOWN[c.input.n - 1]) return `expects ${c.expect?.solutions} solutions, OEIS A000170 gives ${KNOWN[c.input.n - 1]}`;
      for (const k of COUNTS) if (c.expect[k] !== undefined && c.expect[k] !== ref[k]) return `expects ${c.expect[k]} ${k}, the reference search makes ${ref[k]}`;
      if (c.expect.first !== undefined && !same(c.expect.first, ref.first)) return `expects first ${JSON.stringify(c.expect.first)}, the reference search meets ${JSON.stringify(ref.first)}`;
      return null;
    },
    matchesCase(c, out) {
      for (const k of COUNTS) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${out[k]} ${k}, expected ${c.expect[k]}`;
      if (c.expect.first !== undefined && !same(out.first, c.expect.first)) return `first ${JSON.stringify(out.first)}, expected ${JSON.stringify(c.expect.first)}`;
      return null;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, solutions: c.expect.solutions + 1 } }; },
  },
};

export const ADAPTERS = {
  'queens-rows': {
    title: 'one row of the board per frame: how many queens the search placed in it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((placed, i) => {
        const f = { row: i + 1, placed };
        const bad = eventError(EVENTS, 'row', f, `trace row ${i + 1}`);
        if (bad) throw new Error(bad);
        return f;
      });
    },
  },
};
