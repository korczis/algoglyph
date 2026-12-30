// The alias-method entries of the contract registries (ADR 0032): the independent judge of
// algorithms/alias-method/algorithm.rhai. It builds no table. It asks of the one it is given what every
// number from 0 to 1 would draw, as lengths on the line, and holds these against the weights.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** How much of the line from 0 to 1 draws each entry. */
export function shares({ keep, alias }) {
  const got = keep.map(() => 0);
  keep.forEach((k, i) => { got[i] += k / keep.length; got[alias[i]] += (1 - k) / keep.length; });
  return got;
}

/** The entry that the number `u` draws: the line cut at every column and at every keep. */
export function drawOf({ keep, alias }, u) {
  const n = keep.length;
  for (let i = n - 1; i >= 0; i--) if (u * n >= i) return u * n - i < keep[i] ? i : alias[i];
  return -1;
}

const wanted = (weights) => { const sum = weights.reduce((s, w) => s + w, 0); return weights.map((w) => w / sum); };
const isTable = (out, n) => out.keep?.length === n && out.alias?.length === n && out.keep.every((k) => k >= 0 && k <= 1) && out.alias.every((a) => Number.isInteger(a) && a >= 0 && a < n);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { column: { column: 'integer', keep: 'number', alias: 'integer', left: 'number' } };

export const VALIDATORS = {
  'weights-of-a-die': {
    title: 'weights holds 1 to 1024 numbers from 0 to 1e9 and not all of them are 0',
    check: (input) => (Array.isArray(input?.weights) && input.weights.length <= 1024 && input.weights.every((w) => Number.isFinite(w) && w >= 0 && w <= 1e9) && input.weights.some((w) => w > 0) ? null : 'weights must be 1 to 1024 numbers from 0 to 1e9, not all 0'),
  },
  'uniforms-below-one': {
    title: 'uniforms holds at most 4096 numbers from 0 to just under 1',
    check: (input) => (Array.isArray(input?.uniforms) && input.uniforms.length <= 4096 && input.uniforms.every((u) => Number.isFinite(u) && u >= 0 && u < 1) ? null : 'uniforms must be at most 4096 numbers from 0 to below 1'),
  },
};

export const PROPERTIES = {
  'shares-of-the-weights': {
    title: 'the table draws every entry from as much of the line as its weight is of all weights',
    check(input, out) {
      const n = input.weights.length;
      if (!isTable(out, n)) return `keep and alias are not a table of ${n} columns`;
      const got = shares(out), want = wanted(input.weights), bad = want.findIndex((p, j) => !(Math.abs(got[j] - p) <= 1e-9) || (p === 0 && got[j] !== 0));
      return bad < 0 ? null : `entry ${bad} is drawn from ${got[bad]} of the line, its weight is ${want[bad]} of all`;
    },
  },
  'every-column-once': {
    title: 'the steps fill every column once, as the table has it, and the entry that pays is not overdrawn',
    check(input, out) {
      const n = input.weights.length, S = out.steps, seen = new Set(), owns = wanted(input.weights).map((p) => p * n);
      if (!Array.isArray(S) || S.length !== n) return `${S?.length} steps for ${n} columns`;
      for (let k = 0; k < n; k++) {
        const bad = eventError(EVENTS, 'column', S[k], `step ${k}`);
        if (bad) return bad;
        if (seen.has(S[k].column) || S[k].keep !== out.keep?.[S[k].column] || S[k].alias !== out.alias?.[S[k].column]) return `step ${k} fills column ${S[k].column} again or not as the table has it`;
        const pays = S[k].alias !== S[k].column;
        if (pays) owns[S[k].alias] -= 1 - S[k].keep;
        if (!(Math.abs(S[k].left - (pays ? owns[S[k].alias] : 0)) <= 1e-9 * n)) return `step ${k}: entry ${S[k].alias} is said to have ${S[k].left} left, it has ${pays ? owns[S[k].alias] : 0}`;
        if (S[k].left < -1e-9) return `step ${k}: entry ${S[k].alias} is overdrawn to ${S[k].left}`;
        seen.add(S[k].column);
      }
      return null;
    },
  },
  'draws-by-the-table': {
    title: 'every draw is the entry its number falls on',
    check(input, out) {
      if (!isTable(out, input.weights.length) || out.drawn?.length !== input.uniforms.length) return `${out.drawn?.length} draws for ${input.uniforms.length} numbers, or no table`;
      const k = input.uniforms.findIndex((u, i) => drawOf(out, u) !== out.drawn[i]);
      return k < 0 ? null : `the number ${input.uniforms[k]} falls on ${drawOf(out, input.uniforms[k])}, ${out.drawn[k]} was drawn`;
    },
  },
};

export const ORACLES = {
  'lengths-on-the-line': {
    title: 'what every number from 0 to 1 would draw, as lengths, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, w = c.input.weights, T = w.reduce((s, v) => s + v, 0);
      if (`${e.weights}` !== `${w}`) return 'expect states other weights';
      return PROPERTIES['shares-of-the-weights'].check(c.input, { keep: e.keeps?.map((k) => k / T), alias: e.others });
    },
    matchesCase(c, out) {
      const T = c.expect.weights.reduce((s, v) => s + v, 0), want = shares({ keep: c.expect.keeps.map((k) => k / T), alias: c.expect.others }), got = shares(out);
      return got.length === want.length && want.every((v, j) => Math.abs(v - got[j]) <= 1e-9) ? null : `shares ${got}, expected ${want}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, keeps: c.expect.keeps.map(() => 0), others: c.expect.others.map(() => 0) } }; },
  },
};

export const ADAPTERS = {
  'filled-columns': {
    title: 'one column per frame: whose it is, how much its entry keeps, who has the rest and what that one has left',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'column', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { column: s.column, keep: s.keep, alias: s.alias, left: s.left };
      });
    },
  },
};
