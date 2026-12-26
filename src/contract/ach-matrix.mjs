// The ach-matrix entries of the contract registries (ADR 0032): the independent judge of
// algorithms/ach-matrix/algorithm.rhai. Scores are integers in half units, summed column by column,
// and the ranking is a sort of the columns, where the package's check() counts pairs. It never calls
// that check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's matrix (meta().params and its refusals). */
const MOST = { items: 100, hypotheses: 12, weight: 100 };

const text = (v) => JSON.stringify(v);
const same = (a, b) => text(a) === text(b);

/** What stands against each hypothesis over the first `items` rows, in half units. */
export const scoresOf = ({ weights, cells }, items = cells.length) => cells[0].map((_, h) =>
  cells.slice(0, items).reduce((a, row, e) => a + Math.max(0, -row[h]) * Math.round(2 * weights[e]), 0));

/** The columns from the least contradicted, equal ones as they stand. */
export const rankingOf = (scores) => scores.map((_, h) => h).sort((g, h) => scores[g] - scores[h] || g - h);

const spread = (row) => Math.max(...row) - Math.min(...row);

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { item: { item: 'integer', diagnosticity: 'integer', leader: 'integer', lead: 'number' } };

/** null for a valid request, else what is wrong with it. */
function requestError(input) {
  const { weights, cells } = input ?? {};
  if (!Array.isArray(cells) || !cells.length || cells.length > MOST.items || !cells.every(Array.isArray)) return `cells must hold 1 to ${MOST.items} rows`;
  const k = cells[0].length;
  if (k < 2 || k > MOST.hypotheses || !cells.every((r) => r.length === k && r.every((v) => Number.isInteger(v) && Math.abs(v) <= 2))) return `every row must rate the same 2 to ${MOST.hypotheses} hypotheses from −2 to 2`;
  if (!Array.isArray(weights) || weights.length !== cells.length || !weights.every((w) => Number.isInteger(2 * w) && w >= 0.5 && w <= MOST.weight)) return `weights must hold one number per row, 0.5 to ${MOST.weight} in steps of 0.5`;
  return null;
}

export const VALIDATORS = {
  'rated-and-weighted-evidence': {
    title: '1 to 100 items of evidence that rate the same 2 to 12 hypotheses from −2 to 2, each with a weight in steps of 0.5',
    check: (input) => requestError(input),
  },
};

export const PROPERTIES = {
  'scores-rebuilt-by-column': {
    title: 'the score of a hypothesis is the weight of what is rated I against it and twice the weight of what is rated II',
    check(input, out) {
      const want = scoresOf(input).map((s) => s / 2);
      if (out.items !== input.cells.length || out.hypotheses !== want.length) return `${out.items} items and ${out.hypotheses} hypotheses are told of a matrix of ${input.cells.length} by ${want.length}`;
      return same(out.inconsistency, want) ? null : `inconsistency is ${text(out.inconsistency)}, the columns give ${text(want)}`;
    },
  },
  'ranked-by-least-against': {
    title: 'the ranking goes from the least contradicted, equal scores share a place, and the lead is the gap to the runner-up',
    check(input, out) {
      const s = scoresOf(input), ranking = rankingOf(s);
      const place = s.map((x) => 1 + s.filter((y) => y < x).length);
      const want = { ranking, place, least_contradicted: s.flatMap((_, h) => (place[h] === 1 ? [h] : [])), lead: (s[ranking[1]] - s[ranking[0]]) / 2 };
      const off = Object.keys(want).find((k) => !same(out[k], want[k]));
      return off ? `${off} is ${text(out[off])}, not ${text(want[off])}` : null;
    },
  },
  'evidence-spread-measured': {
    title: 'the diagnosticity of an item is the spread of its ratings, and the items with none are counted',
    check(input, out) {
      const want = input.cells.map(spread), alike = want.filter((d) => d === 0).length;
      if (!same(out.diagnosticity, want)) return `diagnosticity is ${text(out.diagnosticity)}, not ${text(want)}`;
      return out.rated_alike === alike ? null : `rated_alike is ${out.rated_alike}, not ${alike}`;
    },
  },
  'running-trace-replays': {
    title: 'the running scores are those of every prefix of the evidence, and each row names their leader and its lead',
    check(input, out) {
      const prefixes = [...input.cells, null].map((_, r) => scoresOf(input, r));
      const running = prefixes.map((s) => s.map((x) => x / 2));
      if (!same(out.running, running)) return `running is ${text(out.running)}, the prefixes give ${text(running)}`;
      if (out.steps?.length !== input.cells.length) return `the trace has ${out.steps?.length ?? 'no'} rows for ${input.cells.length} items`;
      for (const [e, row] of input.cells.entries()) {
        const s = prefixes[e + 1], [first, second] = rankingOf(s);
        const want = { item: e, diagnosticity: spread(row), leader: first, lead: (s[second] - s[first]) / 2 };
        for (const [k, v] of Object.entries(want)) if (out.steps[e][k] !== v) return `row ${e + 1} has ${k} ${out.steps[e][k]}, the replay ${v}`;
      }
      return null;
    },
  },
};

export const expected = (input) => {
  const half_scores = scoresOf(input);
  return { hypotheses: half_scores.length, half_weights: input.weights.map((x) => 2 * x), half_scores, ranking: rankingOf(half_scores) };
};

export const ORACLES = {
  'ach-matrix-reference': {
    title: 'integer sums by column and a sort of the columns, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input);
      const off = Object.keys(want).find((k) => !same(c.expect?.[k], want[k]));
      return off ? `expects ${off} ${text(c.expect?.[off])}, the columns give ${text(want[off])}` : null;
    },
    matchesCase(c, out) {
      const got = [out.inconsistency.map((x) => 2 * x), out.ranking], want = [c.expect.half_scores, c.expect.ranking];
      return same(got, want) ? null : `the scores in half units and the ranking are ${text(got)}, expected ${text(want)}`;
    },
    contradict: (c) => ({ ...c, expect: { ...c.expect, half_scores: c.expect.half_scores.map((x) => x + 1) } }),
  },
};

export const ADAPTERS = {
  'evidence-weighed': {
    title: 'one item of evidence per frame: how far its ratings lie apart, who leads after it, and by how much',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'item', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, item: s.item, diagnosticity: s.diagnosticity, leader: s.leader, lead: s.lead };
      });
    },
  },
};
