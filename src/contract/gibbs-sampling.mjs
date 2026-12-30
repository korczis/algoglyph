// The gibbs-sampling entries of the contract registries (ADR 0032): the independent judge of
// algorithms/gibbs-sampling/algorithm.rhai. It draws nothing: it asks of the cell a draw led to how much of its line
// lies beyond it, counted from the far end, and whether the number leaves just that much over.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** Where a cell lies in its line, as shares of the line: what it has itself and what lies beyond it. */
export function placeInLine(line, at) {
  let beyond = 0;
  for (let i = line.length - 1; i > at; i--) beyond += line[i];
  const sum = line.reduceRight((s, w) => s + w, 0);
  return { own: line[at] / sum, beyond: beyond / sum };
}

/** The line a turn draws from: the row the walk stands in for a column, the column for a row. */
export const lineOf = (table, across, row, col) => (across ? table[row] : table.map((r) => r[col]));

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { draw: { turn: ['column', 'row'], row: 'integer', col: 'integer', share: 'number' } };

const list = (v, least, most, ok) => Array.isArray(v) && v.length >= least && v.length <= most && v.every(ok);
const weight = (w) => w === 0 || (Number.isFinite(w) && w >= 1e-6 && w <= 1e6);

export const VALIDATORS = {
  'table-of-weights': {
    title: 'table holds 1 to 64 rows of the same 1 to 64 columns, every weight 0 or from 1e-6 to 1e6',
    check: (input) => (list(input?.table, 1, 64, (r) => list(r, 1, 64, weight) && r.length === input.table[0].length) ? null : 'table must hold 1 to 64 rows of the same 1 to 64 columns, every weight 0 or from 1e-6 to 1e6'),
  },
  'begins-on-a-weight': {
    title: 'row and col name a cell of the table whose weight is above 0',
    check: (input) => (Number.isInteger(input?.row) && Number.isInteger(input.col) && input.table?.[input.row]?.[input.col] > 0 ? null : 'row and col must name a cell of the table whose weight is above 0'),
  },
  'one-number-a-draw': {
    title: 'uniforms holds at most 1024 numbers from 0 to just under 1',
    check: (input) => (list(input?.uniforms, 0, 1024, (u) => Number.isFinite(u) && u >= 0 && u < 1) ? null : 'uniforms must be at most 1024 numbers from 0 to below 1'),
  },
};

export const PROPERTIES = {
  'coordinates-in-turn': {
    title: 'the draws change the column and the row in turn, and each leaves the other as it was',
    check(input, out) {
      const S = out.steps, t = input.table;
      if (!Array.isArray(S) || S.length !== input.uniforms.length) return `${S?.length} draws for ${input.uniforms.length} numbers`;
      let { row, col } = input;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'draw', S[k], `step ${k}`);
        if (bad) return bad;
        const s = S[k], turn = k % 2 ? 'row' : 'column';
        if (s.turn !== turn) return `draw ${k} is for the ${s.turn}, it is the turn of the ${turn}`;
        if (turn === 'column' ? s.row !== row : s.col !== col) return `draw ${k} for the ${turn} goes from ${row}, ${col} to ${s.row}, ${s.col}`;
        if (!(t[s.row]?.[s.col] > 0)) return `draw ${k} leads to ${s.row}, ${s.col}, where there is no weight`;
        ({ row, col } = s);
      }
      return null;
    },
  },
  'drawn-from-its-line': {
    title: 'each number falls on the cell drawn, and share is what the cell has of its line',
    check(input, out) {
      for (const [k, s] of (out.steps ?? []).entries()) {
        const across = k % 2 === 0, { own, beyond } = placeInLine(lineOf(input.table, across, s.row, s.col), across ? s.col : s.row), over = 1 - input.uniforms[k];
        if (!(over >= beyond - 1e-9 && over <= beyond + own + 1e-9)) return `draw ${k} leaves ${over} of the line over, beyond the cell lie ${beyond} and in it ${own}`;
        if (!(Math.abs(s.share - own) <= 1e-9)) return `draw ${k} is said to have the share ${s.share}, the cell has ${own} of its line`;
      }
      return null;
    },
  },
  'visits-count-the-draws': {
    title: 'visits counts for every cell the draws that ended there',
    check(input, out) {
      const want = input.table.map((r) => r.map(() => 0));
      for (const s of out.steps ?? []) want[s.row][s.col]++;
      return JSON.stringify(out.visits) === JSON.stringify(want) ? null : `the visits are said to be ${JSON.stringify(out.visits)}, the draws made ${JSON.stringify(want)}`;
    },
  },
};

export const ORACLES = {
  'counted-from-the-far-end': {
    title: 'what every number leaves over of its line, counted from the far end, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (JSON.stringify(e.table) !== JSON.stringify(i.table) || e.row !== i.row || e.col !== i.col || `${e.picks?.map((k) => k / e.grid)}` !== `${i.uniforms}`) return 'expect states another table or other numbers';
      if ([e.rows, e.cols, e.nums, e.dens].some((v) => v?.length !== i.uniforms.length)) return `expects ${e.rows?.length} cells for ${i.uniforms.length} numbers`;
      let { row, col } = i;
      for (let k = 0; k < i.uniforms.length; k++) {
        const across = k % 2 === 0, line = lineOf(i.table, across, row, col), at = across ? e.cols[k] : e.rows[k], { own, beyond } = placeInLine(line, at), over = 1 - i.uniforms[k];
        // a number on a border belongs to the cell after it: what is left over reaches into the cell and is not all of what lies beyond
        if ((across ? e.rows[k] !== row : e.cols[k] !== col) || !(over > beyond + 1e-12 && over <= beyond + own + 1e-12) || !(Math.abs(e.nums[k] / e.dens[k] - own) <= 1e-9)) return `draw ${k} does not lead to ${e.rows[k]}, ${e.cols[k]} with ${e.nums[k]} over ${e.dens[k]}`;
        [row, col] = [e.rows[k], e.cols[k]];
      }
      return null;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.rows.length && out.steps.every((s, n) => s.row === e.rows[n] && s.col === e.cols[n] && Math.abs(s.share - e.nums[n] / e.dens[n]) <= 1e-9) ? null : `drawn were ${out.steps.map((s) => `${s.row}-${s.col}`)}, expected ${e.rows.map((r, n) => `${r}-${e.cols[n]}`)}`;
    },
    contradict(c) { const e = c.expect; return { ...c, expect: { ...e, rows: [...e.rows, 0], cols: [...e.cols, 0], nums: [...e.nums, 1], dens: [...e.dens, 1] } }; },
  },
};

export const ADAPTERS = {
  'draws-over-the-table': {
    title: 'one draw per frame: whose turn it was, the cell it led to and its share of the line',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'draw', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { turn: s.turn, row: s.row, col: s.col, share: s.share };
      });
    },
  },
};
