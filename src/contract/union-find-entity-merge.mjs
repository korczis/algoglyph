// The union-find-entity-merge entries of the contract registries (ADR 0032): the independent judge
// of algorithms/union-find-entity-merge/algorithm.rhai. The clusters are plain labels, rewritten
// record by record at each merge, with no parent links; the record pairs are counted one by one. It
// never calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's parameters (meta().params). */
export const MAX_RECORDS = 200;
export const MAX_PAIRS = 4000;
/** The rules engine compares numbers this close as equal, and the contract says so. */
export const TOLERANCE = 2 ** -52;

const less = (x, y) => y - x > TOLERANCE;

/** The whole answer: the pairs from the most similar down, each with what becomes of it. */
export function resolve({ entities, pairs, similarity, threshold }) {
  const n = entities.length;
  const label = entities.map((_, v) => v);
  const order = pairs.map((_, i) => i).sort((i, j) => (less(similarity[j], similarity[i]) ? -1 : less(similarity[i], similarity[j]) ? 1 : i - j));
  let clusters = n;
  const steps = order.map((i) => {
    const [first, second] = pairs[i];
    let outcome = 'below';
    if (!less(similarity[i], threshold)) {
      outcome = label[first] === label[second] ? 'same cluster' : 'merged';
      if (outcome === 'merged') {
        const [keep, gone] = [Math.min(label[first], label[second]), Math.max(label[first], label[second])];
        label.forEach((l, v) => { if (l === gone) label[v] = keep; });
        clusters--;
      }
    }
    return { pair: i, first, second, outcome, clusters };
  });
  const count = { together: 0, alike: 0, both: 0 };
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const same = label[a] === label[b], truly = entities[a] === entities[b];
      count.together += Number(same); count.alike += Number(truly); count.both += Number(same && truly);
    }
  }
  return {
    label, steps, resolved: clusters, ...count,
    merges: steps.filter((s) => s.outcome === 'merged').map((s) => s.pair),
    matches: steps.filter((s) => s.outcome !== 'below').length,
    precision: count.together ? count.both / count.together : 1,
    recall: count.alike ? count.both / count.alike : 1,
  };
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { take: { pair: 'integer', first: 'integer', second: 'integer', outcome: ['merged', 'same cluster', 'below'], clusters: 'integer' } };

const isShare = (x) => typeof x === 'number' && x >= 0 && x <= 1;

export const VALIDATORS = {
  'records-with-scored-pairs': {
    title: '1 to 200 records with their entities, up to 4,000 pairs of two different records, a similarity from 0 to 1 for each, and a threshold from 0 to 1',
    check(input) {
      const { entities, pairs, similarity, threshold } = input ?? {};
      if (!Array.isArray(entities) || entities.length < 1 || entities.length > MAX_RECORDS || !entities.every(Number.isInteger)) return `entities must be 1 to ${MAX_RECORDS} integers`;
      if (!Array.isArray(pairs) || pairs.length > MAX_PAIRS) return `pairs must be a list of at most ${MAX_PAIRS}`;
      const isRecord = (v) => Number.isInteger(v) && v >= 0 && v < entities.length;
      const i = pairs.findIndex((p) => !Array.isArray(p) || p.length !== 2 || !p.every(isRecord) || p[0] === p[1]);
      if (i >= 0) return `pair ${i} must be two different records from 0 to ${entities.length - 1}`;
      if (!Array.isArray(similarity) || similarity.length !== pairs.length || !similarity.every(isShare)) return 'similarity must hold one number from 0 to 1 for each pair';
      return isShare(threshold) ? null : 'threshold must be a number from 0 to 1';
    },
  },
};

export const PROPERTIES = {
  'clusters-are-the-pieces': {
    title: 'two records share a cluster exactly when a chain of matches joins them, and a cluster is named by one of its records',
    check(input, out) {
      const { label, resolved } = resolve(input);
      if (out.resolved !== resolved) return `resolved is ${out.resolved}, the matches leave ${resolved} clusters`;
      if (!Array.isArray(out.comp) || out.comp.length !== label.length) return `comp holds ${out.comp?.length ?? 'no'} records, not ${label.length}`;
      const v = out.comp.findIndex((c) => !(c in label));
      if (v >= 0) return `record ${v} is in a cluster named ${out.comp[v]}, which is no record`;
      for (let a = 0; a < label.length; a++) {
        if (label[out.comp[a]] !== label[a]) return `record ${a} is in the cluster of ${out.comp[a]}, which it is not joined to`;
        if (out.comp[a] !== out.comp[label[a]]) return `records ${label[a]} and ${a} are joined but carry two names`;
      }
      return null;
    },
  },
  'merges-most-similar-first': {
    title: 'the merges are the matches that joined two clusters, taken from the most similar down',
    check(input, out) {
      const { merges } = resolve(input);
      return JSON.stringify(out.merges) === JSON.stringify(merges) ? null : `merges are ${JSON.stringify(out.merges)}, not ${JSON.stringify(merges)}`;
    },
  },
  'matches-and-scores-counted': {
    title: 'the matches, the record pairs behind precision and recall, and both scores are those of a count pair by pair',
    check(input, out) {
      const want = { ...resolve(input), scans: input.pairs.length };
      for (const k of ['matches', 'scans', 'together', 'alike', 'both', 'precision', 'recall']) if (out[k] !== want[k]) return `${k} is ${out[k]}, not ${want[k]}`;
      return null;
    },
  },
  'merge-trace-replays': {
    title: 'every pair is told once, from the most similar down, with what became of it and the clusters left',
    check(input, out) {
      const { steps } = resolve(input);
      if (!Array.isArray(out.steps) || out.steps.length !== steps.length) return `the trace has ${out.steps?.length ?? 'no'} rows, not ${steps.length}`;
      for (const [i, w] of steps.entries()) for (const [k, v] of Object.entries(w)) if (out.steps[i]?.[k] !== v) return `row ${i + 1} has ${k} ${out.steps[i]?.[k]}, the replay ${v}`;
      return null;
    },
  },
};

/** What a reference case states; `records` and `matched` restate its input for Lean. */
export function expected(input) {
  const { resolved, merges, together, alike, both } = resolve(input);
  return { records: input.entities.length, matched: input.pairs.filter((_, i) => !less(input.similarity[i], input.threshold)), resolved, merges, together, alike, both };
}

export const ORACLES = {
  'entity-merge-reference': {
    title: 'clusters as plain labels rewritten at each merge, and the record pairs counted one by one, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle's own answer, else why not. */
    caseError(c) {
      const refused = VALIDATORS['records-with-scored-pairs'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input);
      for (const [k, v] of Object.entries(want)) if (JSON.stringify(c.expect?.[k]) !== JSON.stringify(v)) return `expects ${k} ${JSON.stringify(c.expect?.[k])}, not ${JSON.stringify(v)}`;
      return null;
    },
    matchesCase(c, out) {
      for (const k of ['resolved', 'merges', 'together', 'alike', 'both']) if (JSON.stringify(out[k]) !== JSON.stringify(c.expect[k])) return `${k} is ${JSON.stringify(out[k])}, expected ${JSON.stringify(c.expect[k])}`;
      return null;
    },
    contradict: (c) => ({ ...c, expect: { ...c.expect, resolved: c.expect.resolved + 1 } }),
  },
};

export const ADAPTERS = {
  'candidate-pairs': {
    title: 'one candidate pair per frame: its two records, what became of it, and the clusters left',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'take', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { pair: s.pair, first: s.first, second: s.second, outcome: s.outcome, clusters: s.clusters };
      });
    },
  },
};
