// Shared helpers of the elementary sorts' registry modules (ADR 0032): the key validator, the
// reference sort, inversion counts by a Fenwick tree over key ranks (never pair by pair, as the
// packages' own check() counts them), the typed-row replay and the case checks. A file whose name
// starts with an underscore is a helper, never discovered as a registry module.
import { eventError } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The validator of a package that sorts at most `max` integer keys. */
export const keysValidator = (max) => ({
  title: `keys is a list of at most ${max} integers`,
  check(input) {
    const a = input?.keys;
    if (!Array.isArray(a)) return 'keys must be a list';
    if (a.length > max) return `keys has ${a.length} items, at most ${max}`;
    return a.every(isInt) ? null : 'every key must be an integer';
  },
});

/** The keys in ascending order, by the platform's sort. */
export const reference = (keys) => [...keys].sort((x, y) => x - y);

/**
 * For each position i, how many earlier keys are strictly larger: the inversion table, counted by
 * a Fenwick tree over the keys' ranks in one left-to-right sweep.
 */
export function largerBefore(keys) {
  const ranks = [...new Set(keys)].sort((x, y) => x - y);
  const rank = new Map(ranks.map((k, i) => [k, i + 1]));
  const tree = new Array(ranks.length + 1).fill(0);
  const out = [];
  keys.forEach((k, seen) => {
    let atMost = 0;
    for (let r = rank.get(k); r > 0; r -= r & -r) atMost += tree[r];
    out.push(seen - atMost);
    for (let r = rank.get(k); r <= ranks.length; r += r & -r) tree[r] += 1;
  });
  return out;
}

/** The inversions of `keys`: the sum of its inversion table. */
export const inversions = (keys) => largerBefore(keys).reduce((s, c) => s + c, 0);

/** The shared sorting properties every sort is judged by (quicksort's module). */
export const SORTED = {
  'sorted-is-ascending': SORTING['sorted-is-ascending'],
  'sorted-is-permutation': SORTING['sorted-is-permutation'],
  'agrees-with-reference-sort': SORTING['agrees-with-reference-sort'],
};

/**
 * Compare the rows a package emitted with the rows predicted for its input: the count, each row's
 * declared type, then every field. `fields` lists the compared fields in the order a reader checks
 * them. Returns null when they agree, else the first difference.
 */
export function rowsError(events, kind, rows, want, fields) {
  if (!Array.isArray(rows)) return 'the output has no steps';
  if (rows.length !== want.length) return `${rows.length} rows, the input needs ${want.length}`;
  for (let i = 0; i < rows.length; i++) {
    const bad = eventError(events, kind, rows[i], `row ${i + 1}`);
    if (bad) return bad;
    for (const f of fields) if (rows[i][f] !== want[i][f]) return `row ${i + 1}: ${f} ${JSON.stringify(rows[i][f])}, the replay gives ${JSON.stringify(want[i][f])}`;
  }
  return null;
}

/** The totals the rows sum to: null when `out[total]` is the sum of `rows[field]`, else why not. */
export function sumError(rows, out, pairs) {
  for (const [field, total] of pairs) {
    const s = rows.reduce((acc, r) => acc + r[field], 0);
    if (s !== out[total]) return `rows sum to ${s} ${field}, the total ${total} says ${out[total]}`;
  }
  return null;
}

/** A property that compares one reported count with a prediction for the input. */
export const countProperty = (title, field, predict, word = field) => ({
  title,
  check(input, out) {
    const want = predict(input.keys)[field];
    return JSON.stringify(out[field]) === JSON.stringify(want) ? null : `${JSON.stringify(out[field])} ${word}, the prediction is ${JSON.stringify(want)}`;
  },
});

/**
 * An oracle's case checks: a case's keys are valid, its sorted list is the reference sort and
 * every count it states is the prediction; a run matches a case when its sorted list and stated
 * counts are equal.
 */
export function caseChecks(max, predict, counts) {
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  return {
    caseError(c) {
      const keys = c?.input?.keys;
      if (!Array.isArray(keys) || !keys.every(isInt) || keys.length > max) return 'the case has no valid keys';
      const ref = reference(keys);
      if (!same(c.expect?.sorted, ref)) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(ref)}`;
      const p = predict(keys);
      for (const k of counts) if (c.expect[k] !== undefined && !same(c.expect[k], p[k])) return `expects ${JSON.stringify(c.expect[k])} ${k}, the prediction is ${JSON.stringify(p[k])}`;
      return null;
    },
    matchesCase(c, out) {
      if (!same(out.sorted, c.expect.sorted)) return `sorted ${JSON.stringify(out.sorted)}, expected ${JSON.stringify(c.expect.sorted)}`;
      for (const k of counts) if (c.expect[k] !== undefined && !same(out[k], c.expect[k])) return `${JSON.stringify(out[k])} ${k}, expected ${JSON.stringify(c.expect[k])}`;
      return null;
    },
    // the same planted contradiction as quicksort's: a key appended to the expected sorted list
    contradict: QUICKSORT['quicksort-reference'].contradict,
  };
}

/** A trace adapter over typed rows of one event kind: each row checked, then copied field by field. */
export function rowsAdapter(title, events, kind) {
  const fields = Object.keys(events[kind]);
  return {
    title,
    events,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(events, kind, s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return Object.fromEntries(fields.map((f) => [f, s[f]]));
      });
    },
  };
}
