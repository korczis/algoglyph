// The longest-common-subsequence entries of the contract registries (ADR 0032): the independent
// judge of algorithms/longest-common-subsequence/algorithm.rhai. The length is held to a two-row
// dynamic programme written here apart from the script (and, on short strings, to a brute force
// over the subsets of the shorter string in the tests); the witness must be a subsequence of both
// strings as long as the length; every cell of the table is replayed from its three neighbours;
// the traceback is replayed step by step against the documented rule (diagonal on a match, else
// towards the larger neighbour, up on a tie); and the cell counts are recounted from the strings.
// Characters are Unicode code points, as the script's to_chars(). Discovered by
// src/contract/modules.generated.mjs.

export const MAX_CHARS = 64;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The characters of a string as the script reads them: Unicode code points. */
export const chars = (s) => [...s];

/** The length of a longest common subsequence of `a` and `b`, by a two-row dynamic programme. */
export function lcsLength(a, b) {
  const x = chars(a);
  const y = chars(b);
  let prev = new Array(y.length + 1).fill(0);
  for (const cx of x) {
    const row = [0];
    for (let j = 1; j <= y.length; j++) row.push(cx === y[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]));
    prev = row;
  }
  return prev[y.length];
}

/** True when `w` is a subsequence of `s` (both lists of characters), by a greedy scan. */
export function isSubsequence(w, s) {
  let k = 0;
  for (const c of s) if (k < w.length && c === w[k]) k++;
  return k === w.length;
}

/** The pairs (i, j) of positions where the two strings hold the same character. */
export const matchingCells = (a, b) => {
  const y = chars(b);
  return chars(a).reduce((s, c) => s + y.filter((d) => d === c).length, 0);
};

/** A traceback step as a frame, or why it is not one. */
function cellError(s, at) {
  if (!Array.isArray(s) || s.length !== 2) return `${at}: ${JSON.stringify(s)} is not a cell [row, column]`;
  if (!isInt(s[0]) || !isInt(s[1])) return `${at}: ${JSON.stringify(s)} does not hold two integers`;
  return null;
}

export const VALIDATORS = {
  'lcs-strings-at-most-64': {
    title: 'a and b are strings of at most 64 characters each',
    check(input) {
      for (const k of ['a', 'b']) {
        const s = input?.[k];
        if (typeof s !== 'string') return `${k} must be a string`;
        if (chars(s).length > MAX_CHARS) return `${k} has ${chars(s).length} characters, at most ${MAX_CHARS}`;
      }
      return null;
    },
  },
};

export const PROPERTIES = {
  'lcs-length-matches-reference': {
    title: 'the length equals that of a two-row dynamic programme written apart from the package',
    check(input, out) {
      const want = lcsLength(input.a, input.b);
      return out.length === want ? null : `length ${out.length}, the reference programme finds ${want}`;
    },
  },
  'lcs-witness-is-common': {
    title: 'the witness is a subsequence of both strings and as long as the reported length',
    check(input, out) {
      if (typeof out.lcs !== 'string') return 'the output has no witness string';
      const w = chars(out.lcs);
      if (w.length !== out.length) return `the witness has ${w.length} characters, the length says ${out.length}`;
      if (!isSubsequence(w, chars(input.a))) return `${JSON.stringify(out.lcs)} is not a subsequence of a`;
      if (!isSubsequence(w, chars(input.b))) return `${JSON.stringify(out.lcs)} is not a subsequence of b`;
      return null;
    },
  },
  'lcs-table-replays': {
    title: 'the table has a row per prefix of a and a column per prefix of b, its edges are zero, every cell follows from its three neighbours, and its corner is the length',
    check(input, out) {
      const x = chars(input.a);
      const y = chars(input.b);
      const t = out.table;
      if (!Array.isArray(t) || t.length !== x.length + 1) return `the table has ${t?.length} rows, a needs ${x.length + 1}`;
      for (let i = 0; i <= x.length; i++) {
        if (!Array.isArray(t[i]) || t[i].length !== y.length + 1) return `row ${i} has ${t[i]?.length} cells, b needs ${y.length + 1}`;
        for (let j = 0; j <= y.length; j++) {
          const want = i === 0 || j === 0 ? 0 : x[i - 1] === y[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
          if (t[i][j] !== want) return `cell [${i}, ${j}] holds ${t[i][j]}, its neighbours give ${want}`;
        }
      }
      return t[x.length][y.length] === out.length ? null : `the corner holds ${t[x.length][y.length]}, the length says ${out.length}`;
    },
  },
  'lcs-path-replays': {
    title: 'the traceback starts in the corner, steps diagonally on a match and otherwise towards the larger neighbour (up on a tie), stops on an edge, and its diagonal steps spell the witness backwards',
    check(input, out) {
      const x = chars(input.a);
      const y = chars(input.b);
      const t = out.table;
      const p = out.path;
      if (!Array.isArray(p) || !p.length) return 'the output has no path';
      for (let k = 0; k < p.length; k++) {
        const bad = cellError(p[k], `step ${k + 1}`);
        if (bad) return bad;
      }
      if (p[0][0] !== x.length || p[0][1] !== y.length) return `the path starts at [${p[0]}], the corner is [${x.length}, ${y.length}]`;
      const spelled = [];
      let [i, j] = p[0];
      for (let k = 1; k < p.length; k++) {
        if (i === 0 || j === 0) return `step ${k + 1}: the path goes on past the edge at [${i}, ${j}]`;
        let next;
        if (x[i - 1] === y[j - 1]) { spelled.push(x[i - 1]); next = [i - 1, j - 1]; }
        else if (t[i - 1][j] >= t[i][j - 1]) next = [i - 1, j];
        else next = [i, j - 1];
        if (p[k][0] !== next[0] || p[k][1] !== next[1]) return `step ${k + 1}: [${p[k]}], the traceback rule goes from [${i}, ${j}] to [${next}]`;
        [i, j] = next;
      }
      if (i !== 0 && j !== 0) return `the path stops at [${i}, ${j}], before an edge`;
      const w = spelled.reverse().join('');
      return w === out.lcs ? null : `the diagonal steps spell ${JSON.stringify(w)}, the witness is ${JSON.stringify(out.lcs)}`;
    },
  },
  'lcs-cells-counted': {
    title: 'the cells are m·n and the matching cells are the pairs of equal characters, recounted from the strings',
    check(input, out) {
      const cells = chars(input.a).length * chars(input.b).length;
      if (out.cells !== cells) return `${out.cells} cells, the strings give ${cells}`;
      const m = matchingCells(input.a, input.b);
      return out.matching_cells === m ? null : `${out.matching_cells} matching cells, the strings have ${m} pairs of equal characters`;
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

const validInput = (input) => VALIDATORS['lcs-strings-at-most-64'].check(input) === null;

export const ORACLES = {
  'lcs-reference': {
    title: 'a two-row dynamic programme, a subsequence scan, the table and the traceback replayed and the cells recounted, written apart from the package',
    judge,
    caseError(c) {
      if (!validInput(c?.input)) return 'the case has no valid strings';
      const want = lcsLength(c.input.a, c.input.b);
      if (c.expect?.length !== want) return `expects length ${c.expect?.length}, the reference programme finds ${want}`;
      if (c.expect.lcs !== undefined) {
        const w = chars(c.expect.lcs);
        if (w.length !== want || !isSubsequence(w, chars(c.input.a)) || !isSubsequence(w, chars(c.input.b))) return `expects witness ${JSON.stringify(c.expect.lcs)}, not a common subsequence of length ${want}`;
      }
      if (c.expect.matching_cells !== undefined && c.expect.matching_cells !== matchingCells(c.input.a, c.input.b)) return `expects ${c.expect.matching_cells} matching cells, the strings have ${matchingCells(c.input.a, c.input.b)}`;
      return null;
    },
    matchesCase(c, out) {
      for (const k of ['length', 'lcs', 'matching_cells']) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${k} ${JSON.stringify(out[k])}, expected ${JSON.stringify(c.expect[k])}`;
      return null;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, length: c.expect.length + 1 } }; },
  },
};

export const ADAPTERS = {
  'lcs-traceback': {
    title: 'one traceback step per frame: the cell [row, column] the walk back from the corner reaches',
    events: { cell: { row: 'integer', column: 'integer' } },
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = cellError(s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, row: s[0], column: s[1] };
      });
    },
  },
};
