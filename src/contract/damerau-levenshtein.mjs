// The damerau-levenshtein entries of the contract registries (ADR 0032): the independent judge of
// algorithms/damerau-levenshtein/algorithm.rhai. Every distance is a shortest way through the grid of
// prefixes, pushed forward from the empty pair along every edit there is: each cell offers its value
// to all the cells one edit leads to, and a swap is offered between every crosswise pair, near or
// far. Nothing looks back for a last place, which is the trick the script rests on, and the
// package's check() is never called.
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's strings, in characters (code points). */
export const MAX_LENGTH = 64;
export const VARIANTS = ['unrestricted', 'restricted'];
export const OPS = ['keep', 'replace', 'delete', 'insert', 'swap'];

/** The distance of every pair of prefixes: row i, column j for the first i and the first j characters. */
export function distances(a, b, variant) {
  const x = [...a], y = [...b], m = x.length, n = y.length;
  const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(Infinity));
  d[0][0] = 0;
  const offer = (i, j, v) => { if (v < d[i][j]) d[i][j] = v; };
  // every edit leads to a later row or column, so a cell is final when it is reached
  for (let i = 0; i <= m; i++) {
    for (let j = 0; j <= n; j++) {
      const v = d[i][j];
      if (i < m) offer(i + 1, j, v + 1);
      if (j < n) offer(i, j + 1, v + 1);
      if (i === m || j === n) continue;
      offer(i + 1, j + 1, v + (x[i] === y[j] ? 0 : 1));
      const far = variant === 'unrestricted' ? Infinity : 1;
      for (let p = 1; p <= far && i + p < m; p++) {
        if (x[i + p] !== y[j]) continue;
        for (let q = 1; q <= far && j + q < n; q++) if (y[j + q] === x[i]) offer(i + p + 1, j + q + 1, v + p + q - 1);
      }
    }
  }
  return d;
}

let last = { key: '', table: null };
/** The properties of one judgement ask for the same table; it is computed once. */
function tableFor({ a, b, variant }) {
  const key = JSON.stringify([a, b, variant]);
  if (last.key !== key) last = { key, table: distances(a, b, variant) };
  return last.table;
}
const corner = (t) => t.at(-1).at(-1);

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = {
  edit: { op: OPS, from: 'string', to: 'string', row: 'integer', column: 'integer', cost: 'integer', distance: 'integer' },
};

/** What an edit from `from` to `to` costs, or null when it is not the edit it says. */
export function costOf({ op, from, to }, variant) {
  const u = [...from], v = [...to];
  if (op === 'keep') return u.length === 1 && from === to ? 0 : null;
  if (op === 'replace') return u.length === 1 && v.length === 1 && from !== to ? 1 : null;
  if (op === 'delete') return u.length === 1 && v.length === 0 ? 1 : null;
  if (op === 'insert') return u.length === 0 && v.length === 1 ? 1 : null;
  if (u.length < 2 || v.length < 2 || u[0] !== v.at(-1) || v[0] !== u.at(-1)) return null;
  const between = u.length + v.length - 4;
  return variant === 'restricted' && between ? null : 1 + between;
}

export const VALIDATORS = {
  'edit-strings-at-most-64': {
    title: 'a and b are strings of at most 64 characters each, and variant is unrestricted or restricted',
    check(input) {
      for (const k of ['a', 'b']) {
        const s = input?.[k];
        if (typeof s !== 'string') return `${k} must be a string`;
        if ([...s].length > MAX_LENGTH) return `${k} has ${[...s].length} characters, at most ${MAX_LENGTH} are allowed`;
      }
      return VARIANTS.includes(input.variant) ? null : `variant must be ${VARIANTS.join(' or ')}`;
    },
  },
};

export const PROPERTIES = {
  'distance-by-shortest-way': {
    title: 'the distance is the length of a shortest way through every edit there is, found forwards',
    check(input, out) {
      const want = corner(tableFor(input));
      return out.distance === want ? null : `the distance is ${out.distance}, a shortest way takes ${want}`;
    },
  },
  'script-makes-the-second': {
    title: 'the edits, each the one it says and allowed by the variant, spell the first string on one side and the second on the other, and cost the distance',
    check(input, out) {
      if (!Array.isArray(out.steps)) return 'there are no steps';
      let a = '', b = '', cost = 0, swaps = 0;
      for (const [i, s] of out.steps.entries()) {
        const at = `edit ${i + 1}`;
        const bad = eventError(EVENTS, 'edit', s, at);
        if (bad) return bad;
        const c = costOf(s, input.variant);
        if (c === null) return `${at} is no ${s.op} from ${JSON.stringify(s.from)} to ${JSON.stringify(s.to)}`;
        if (s.cost !== c) return `${at} costs ${c}, not ${s.cost}`;
        a += s.from; b += s.to; cost += c; swaps += s.op === 'swap';
        if (s.row !== [...a].length || s.column !== [...b].length || s.distance !== cost) return `${at} ends in row ${s.row}, column ${s.column} at ${s.distance}; the edits so far lead to row ${[...a].length}, column ${[...b].length} at ${cost}`;
      }
      if (a !== input.a || b !== input.b) return `the edits lead from ${JSON.stringify(a)} to ${JSON.stringify(b)}`;
      if (cost !== out.distance) return `the edits cost ${cost}, the distance is ${out.distance}`;
      return swaps === out.swaps ? null : `${out.swaps} swaps are claimed, the edits hold ${swaps}`;
    },
  },
  'table-of-every-prefix': {
    title: 'every cell of the table is the distance of its two prefixes, and the cells are counted',
    check(input, out) {
      const want = tableFor(input);
      if (!Array.isArray(out.table) || out.table.length !== want.length) return `the table has ${out.table?.length ?? 'no'} rows, not ${want.length}`;
      for (const [i, row] of want.entries()) {
        if (out.table[i]?.length !== row.length) return `row ${i} has ${out.table[i]?.length ?? 'no'} cells, not ${row.length}`;
        const j = row.findIndex((v, k) => out.table[i][k] !== v);
        if (j >= 0) return `row ${i}, column ${j} holds ${out.table[i][j]}, those prefixes are ${row[j]} apart`;
      }
      const cells = (want.length - 1) * (want[0].length - 1);
      return out.cells === cells ? null : `${out.cells} cells are claimed, ${cells} were filled`;
    },
  },
};

export const ORACLES = {
  'edits-shortest-way': {
    title: 'a shortest way over the pairs of prefixes, pushed forward along every edit and every crosswise pair, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the shortest way, else why not. */
    caseError(c) {
      const refused = VALIDATORS['edit-strings-at-most-64'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = corner(distances(c.input.a, c.input.b, c.input.variant));
      return c.expect?.distance === want ? null : `expects ${c.expect?.distance}, a shortest way takes ${want}`;
    },
    matchesCase(c, out) {
      return out.distance === c.expect.distance ? null : `distance ${out.distance}, expected ${c.expect.distance}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, distance: c.expect.distance + 1 } }; },
  },
};

export const ADAPTERS = {
  'string-edits': {
    title: 'one edit per frame: what it does, what it takes from the first string and gives to the second, and the distance so far',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'edit', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, edit: s.op, from: s.from || '(nothing)', to: s.to || '(nothing)', cell: `${s.row}, ${s.column}`, cost: s.cost, distance: s.distance };
      });
    },
  },
};
